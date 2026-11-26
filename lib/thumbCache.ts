'use client';

/**
 * Caché de miniaturas para ver el álbum sin conexión.
 *
 * El service worker no puede cachear las fotos: cada URL de Supabase va
 * firmada y caduca, así que lo que guardara hoy sería una dirección muerta
 * mañana. Aquí se guarda otra cosa — el *contenido* de la miniatura, con la
 * ruta dentro del bucket (`album/abc_thumb.jpg`) como clave, que ésa sí es
 * estable. Cuando la URL firmada falla (o no hay red), `PhotoImage` saca el
 * blob de aquí y lo pinta igual.
 *
 * Sólo miniaturas: pesan ~60 KB y son las que llenan el árbol y la galería.
 * La foto grande se sigue bajando siempre de Supabase.
 */

const DB_NAME = 'arbol-thumbs';
const DB_VERSION = 1;
const STORE = 'thumbs';

/** Tope de miniaturas guardadas. Unos 400 × 60 KB ≈ 24 MB. */
const MAX_ENTRIES = 400;

type Entry = {
  /** Ruta dentro del bucket, p. ej. `album/abc_thumb.jpg`. */
  key: string;
  blob: Blob;
  savedAt: number;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Sin IndexedDB'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'key' });
        // Para poder tirar las más viejas cuando se llena.
        store.createIndex('savedAt', 'savedAt');
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la caché'));
    // Safari en modo privado puede quedarse aquí colgado sin error.
    request.onblocked = () => reject(new Error('Caché bloqueada'));
  }).catch((err) => {
    // Si falla una vez, se reintenta en la siguiente llamada.
    dbPromise = null;
    throw err;
  });

  return dbPromise;
}

function tx(db: IDBDatabase, mode: IDBTransactionMode) {
  return db.transaction(STORE, mode).objectStore(STORE);
}

/**
 * Nada de esto es crítico: si el navegador no deja escribir (modo privado,
 * cuota llena, permisos), la app funciona exactamente igual, sólo que sin
 * copia offline. Por eso todo va envuelto en un fallo silencioso.
 */
function quiet<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch(() => null);
}

/** La miniatura guardada, o `null` si no está. */
export function getThumb(key: string): Promise<Blob | null> {
  return quiet(
    openDb().then(
      (db) =>
        new Promise<Blob | null>((resolve, reject) => {
          const request = tx(db, 'readonly').get(key);
          request.onsuccess = () => resolve((request.result as Entry | undefined)?.blob ?? null);
          request.onerror = () => reject(request.error);
        })
    )
  ).then((blob) => blob ?? null);
}

/** Guarda (o refresca) una miniatura. */
export function putThumb(key: string, blob: Blob): Promise<unknown> {
  return quiet(
    openDb().then(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const entry: Entry = { key, blob, savedAt: Date.now() };
          const request = tx(db, 'readwrite').put(entry);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        })
    )
  );
}

/** Descarga la miniatura y la guarda. Sólo si no la teníamos ya. */
export async function cacheThumbOnce(key: string, url: string): Promise<void> {
  const existing = await getThumb(key);
  if (existing) return;

  try {
    // La imagen acaba de pintarse, así que esto sale de la caché HTTP del
    // navegador (se subió con cacheControl de un año): no es una segunda
    // descarga real.
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) return;
    const blob = await response.blob();
    if (blob.size > 0) await putThumb(key, blob);
  } catch {
    /* sin red o sin cuota: no pasa nada */
  }
}

/**
 * Tira lo que ya no hace falta: las miniaturas de fotos borradas (no están en
 * `validKeys`) y, si aún sobran, las más antiguas hasta bajar del tope.
 *
 * `validKeys` vacío se ignora a propósito: significa que la lista de fotos no
 * llegó, no que el álbum esté vacío, y no queremos vaciar la caché por un
 * fallo de red.
 */
export async function pruneThumbs(validKeys: string[]): Promise<void> {
  if (validKeys.length === 0) return;

  const db = await quiet(openDb());
  if (!db) return;

  const valid = new Set(validKeys);

  await quiet(
    new Promise<void>((resolve, reject) => {
      const store = tx(db, 'readwrite');
      const survivors: { key: string; savedAt: number }[] = [];

      // Se recorre por savedAt ascendente: los supervivientes quedan ya
      // ordenados de más viejo a más nuevo, sin tener que ordenarlos después.
      const cursorRequest = store.index('savedAt').openCursor();

      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;

        if (cursor) {
          const entry = cursor.value as Entry;
          if (valid.has(entry.key)) {
            survivors.push({ key: entry.key, savedAt: entry.savedAt });
          } else {
            cursor.delete();
          }
          cursor.continue();
          return;
        }

        // Fin del recorrido: si aún sobran, caen las más antiguas.
        const excess = survivors.length - MAX_ENTRIES;
        for (let i = 0; i < excess; i++) store.delete(survivors[i].key);
        resolve();
      };

      cursorRequest.onerror = () => reject(cursorRequest.error);
    })
  );
}
