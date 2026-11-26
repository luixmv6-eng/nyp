import 'server-only';
import { anonClient } from '@/lib/supabase/anon';
import type { Note } from '@/lib/types';

/** Lo mínimo para saber si hay notas sin leer: va en el layout de toda la app. */
export type NoteStamp = Pick<Note, 'id' | 'author' | 'created_at'>;

/**
 * Todas las notas, de la más reciente a la más antigua.
 *
 * `missing` distingue "no hay notas" de "la tabla no existe todavía": quien
 * actualiza desde la 1.1 tiene que volver a ejecutar schema.sql, y la página
 * se lo dice en vez de enseñar un tablón vacío.
 */
export async function listNotes(): Promise<{ notes: Note[]; missing: boolean }> {
  const supabase = anonClient();
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error || !data) return { notes: [], missing: Boolean(error) };
  return { notes: data as unknown as Note[], missing: false };
}

/**
 * Las últimas notas, sólo autor y fecha, para el aviso de la pestaña.
 * Si la tabla aún no existe devuelve vacío: el aviso simplemente no sale.
 */
export async function listNoteStamps(limit = 50): Promise<NoteStamp[]> {
  const supabase = anonClient();
  const { data, error } = await supabase
    .from('notes')
    .select('id, author, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data as unknown as NoteStamp[];
}
