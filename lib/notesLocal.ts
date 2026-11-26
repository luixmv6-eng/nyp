'use client';

import { useEffect, useState } from 'react';

/**
 * Lo que cada móvil recuerda de las notas, en localStorage:
 *   · con qué nombre firma (no hay cuentas, así que lo elige cada dispositivo)
 *   · hasta qué nota ha leído, para marcar las nuevas de la otra persona
 *
 * "Hasta dónde ha leído" se guarda como el `created_at` de la nota más
 * reciente vista, no como la hora del móvil: así un reloj adelantado o
 * atrasado no se come avisos.
 */

const AUTHOR_KEY = 'arbol:notas-autor';
const SEEN_KEY = 'arbol:notas-vistas';

/** Se lanza al cambiar la firma o al leer notas, para que el aviso se ponga al día. */
export const NOTES_EVENT = 'arbol:notas';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* modo privado: se pierde al cerrar, nada más */
  }
  window.dispatchEvent(new Event(NOTES_EVENT));
}

export function getAuthor(): string | null {
  return read(AUTHOR_KEY)?.trim() || null;
}

export function setAuthor(name: string) {
  write(AUTHOR_KEY, name.trim());
}

export function getLastSeen(): string | null {
  return read(SEEN_KEY);
}

/** Marca como leídas todas las notas hasta `createdAt`. Nunca retrocede. */
export function markSeenUntil(createdAt: string) {
  const previous = getLastSeen();
  if (previous && Date.parse(previous) >= Date.parse(createdAt)) return;
  write(SEEN_KEY, createdAt);
}

/** ¿Es una nota de la otra persona que este móvil todavía no ha visto? */
export function isUnread(
  note: { author: string; created_at: string },
  me: string | null,
  lastSeen: string | null
): boolean {
  if (me && note.author === me) return false;
  if (!lastSeen) return true;
  return Date.parse(note.created_at) > Date.parse(lastSeen);
}

/**
 * Cuántas notas sin leer hay. Empieza en 0 y se calcula tras el montaje:
 * localStorage no existe en el servidor y así no hay desajuste al hidratar.
 */
export function useUnreadCount(stamps: { author: string; created_at: string }[]): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => {
      const me = getAuthor();
      const lastSeen = getLastSeen();
      setCount(stamps.filter((note) => isUnread(note, me, lastSeen)).length);
    };

    update();
    window.addEventListener(NOTES_EVENT, update);
    // Otra pestaña del mismo navegador leyó las notas.
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(NOTES_EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, [stamps]);

  return count;
}
