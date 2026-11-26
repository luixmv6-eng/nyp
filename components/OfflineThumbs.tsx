'use client';

import { useEffect } from 'react';
import { pruneThumbs } from '@/lib/thumbCache';

/**
 * Mantenimiento de la caché offline de miniaturas.
 *
 * Guardar copias lo hace cada `PhotoImage` cuando pinta la suya; lo que falta
 * es tirar las que sobran. Esto se monta en el árbol, que es la única pantalla
 * que ve el álbum entero: lo que no esté en su lista es una foto borrada, y su
 * copia local se va con ella.
 *
 * Va en un hueco libre del navegador para no competir con la carga de las
 * fotos, que es lo que el usuario está esperando.
 */
export default function OfflineThumbs({ keys }: { keys: string[] }) {
  // La lista se serializa porque un array nuevo en cada render dispararía el
  // efecto en cada navegación, aunque el álbum no haya cambiado.
  const signature = keys.join('\n');

  useEffect(() => {
    if (!signature) return;

    const run = () => void pruneThumbs(signature.split('\n'));

    // Safari no tiene requestIdleCallback; allí basta con esperar un poco.
    // (El `typeof` va sobre la propiedad, no un `in`: TypeScript da por hecho
    // que Window siempre la tiene y estrecharía la rama de respaldo a `never`.)
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(run, { timeout: 10_000 });
      return () => window.cancelIdleCallback(handle);
    }

    const handle = window.setTimeout(run, 3_000);
    return () => window.clearTimeout(handle);
  }, [signature]);

  return null;
}
