'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { getAuthor, getLastSeen, isUnread, markSeenUntil, setAuthor } from '@/lib/notesLocal';
import { formatNoteStamp, stableRotation } from '@/lib/utils';
import type { Note } from '@/lib/types';
import Icon from '@/components/Icon';

const MAX_BODY = 500;
const MAX_NAME = 40;

/**
 * El tablón de notas: arriba se escribe, debajo se leen.
 *
 * No hay cuentas, así que cada móvil firma con el nombre que elija la primera
 * vez (se guarda en localStorage). Con esa firma se sabe qué notas son de la
 * otra persona y cuáles de ésas no se han visto todavía en este móvil.
 */
export default function NotesBoard({ notes }: { notes: Note[] }) {
  const router = useRouter();

  // Todo lo que sale de localStorage espera al montaje: en el servidor no existe.
  const [mounted, setMounted] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const [changingName, setChangingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  // Las nuevas de esta visita. Se acumulan: aunque al entrar ya queden
  // marcadas como leídas, la etiqueta se mantiene hasta salir de la página.
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  useEffect(() => {
    const author = getAuthor();
    setMe(author);
    setNameDraft(author ?? '');
    setMounted(true);
  }, []);

  // Cada vez que llega la lista (al entrar o por Realtime) se apuntan las
  // nuevas y se da todo por leído.
  useEffect(() => {
    const author = getAuthor();
    const lastSeen = getLastSeen();
    const unread = notes.filter((note) => isUnread(note, author, lastSeen)).map((n) => n.id);
    if (unread.length > 0) setFresh((prev) => new Set([...prev, ...unread]));
    if (notes[0]) markSeenUntil(notes[0].created_at);
  }, [notes]);

  function saveName(event: React.FormEvent) {
    event.preventDefault();
    const name = nameDraft.trim();
    if (!name) return;
    setAuthor(name);
    setMe(name);
    setChangingName(false);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || !me) return;

    setBusy(true);
    setError(null);

    const supabase = createClient();
    const { error: insertError } = await supabase
      .from('notes')
      .insert({ body: text, author: me });

    setBusy(false);
    if (insertError) {
      setError(
        /row-level security|violates|does not exist/i.test(insertError.message)
          ? 'La base de datos rechazó la nota. ¿Volviste a ejecutar supabase/schema.sql?'
          : 'No se pudo dejar la nota. Prueba otra vez.'
      );
      return;
    }

    setBody('');
    router.refresh();
  }

  /** Borrado lógico, igual que las fotos: la nota queda en Supabase. */
  async function handleDelete(id: string) {
    setBusy(true);
    setError(null);

    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from('notes')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);

    setBusy(false);
    setConfirmId(null);
    if (deleteError) {
      setError('No se pudo quitar la nota.');
      return;
    }
    router.refresh();
  }

  const askName = mounted && (!me || changingName);

  return (
    <div className="flex w-full max-w-sm flex-col items-center">
      {/* ── Escribir ─────────────────────────────────────────────────── */}
      <div className="paper-texture relative w-full p-8 shadow-[2px_4px_16px_rgba(0,0,0,0.8)]">
        <span className="gold-bracket bracket-tl" />
        <span className="gold-bracket bracket-br" />

        {askName ? (
          <form onSubmit={saveName} className="flex flex-col gap-8">
            <div>
              <h3 className="font-headline-sm text-headline-sm text-dried-ink">¿Quién escribe?</h3>
              <p className="mt-2 font-body-sm text-body-sm italic text-dried-ink opacity-70">
                Tu nombre firma las notas, para que la otra persona sepa que son tuyas.
                Se queda guardado en este móvil.
              </p>
            </div>
            <div className="relative">
              <label
                htmlFor="note-author"
                className="absolute -top-6 left-0 font-label-caps text-label-caps uppercase tracking-wider text-on-tertiary-container"
              >
                Firma
              </label>
              <input
                id="note-author"
                type="text"
                required
                maxLength={MAX_NAME}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Tu nombre"
                autoComplete="given-name"
                className="ink-line w-full bg-transparent py-2 font-body-md text-body-md"
              />
            </div>
            <div className="flex flex-col gap-3">
              <button
                type="submit"
                disabled={!nameDraft.trim()}
                className="bronze-button flex w-full items-center justify-center gap-2 rounded-sm py-3 font-headline-sm text-headline-sm text-aged-parchment active:scale-95"
              >
                <Icon name="check" weight={300} />
                Firmar así
              </button>
              {me && (
                <button
                  type="button"
                  onClick={() => {
                    setChangingName(false);
                    setNameDraft(me);
                  }}
                  className="font-label-caps text-label-caps uppercase tracking-wider text-dried-ink opacity-50 underline-offset-4 hover:underline hover:opacity-80"
                >
                  Dejarlo como estaba
                </button>
              )}
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            <div className="relative mt-4">
              <label
                htmlFor="note-body"
                className="absolute -top-6 left-0 font-label-caps text-label-caps uppercase tracking-wider text-on-tertiary-container"
              >
                Una nota
              </label>
              <textarea
                id="note-body"
                rows={4}
                maxLength={MAX_BODY}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={busy || !mounted}
                placeholder="Escribe algo bonito…"
                className="ink-line w-full resize-none bg-transparent py-2 font-body-md text-body-md leading-loose"
              />
              <span className="mt-1 block text-right font-label-caps text-label-caps text-dried-ink opacity-40">
                {body.length}/{MAX_BODY}
              </span>
            </div>

            {me && (
              <p className="-mt-2 flex items-baseline justify-between gap-3 font-body-sm text-body-sm italic text-dried-ink opacity-70">
                <span className="min-w-0 truncate">Firmada por {me}</span>
                <button
                  type="button"
                  onClick={() => setChangingName(true)}
                  className="shrink-0 font-label-caps text-label-caps uppercase not-italic tracking-wider opacity-70 underline-offset-4 hover:underline"
                >
                  Cambiar
                </button>
              </p>
            )}

            {error && (
              <p className="font-body-sm text-body-sm italic text-error-container" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !body.trim() || !me}
              className="bronze-button flex w-full items-center justify-center gap-2 rounded-sm py-3 font-headline-sm text-headline-sm text-aged-parchment active:scale-95"
            >
              <Icon name="favorite" weight={300} />
              {busy ? 'Guardando…' : 'Dejar la nota'}
            </button>
          </form>
        )}
      </div>

      {/* ── Leer ─────────────────────────────────────────────────────── */}
      {notes.length === 0 ? (
        <div className="mt-14 flex flex-col items-center text-center">
          <Icon name="mail" weight={200} className="text-5xl text-outline opacity-30" />
          <p className="mt-4 max-w-xs font-body-md text-body-md italic text-tertiary opacity-80">
            Todavía no hay notas. La primera puede ser la tuya.
          </p>
        </div>
      ) : (
        <ol className="mt-12 flex w-full flex-col gap-10">
          <AnimatePresence initial={false}>
            {notes.map((note) => {
              const isNew = fresh.has(note.id);
              const mine = mounted && me !== null && note.author === me;

              return (
                <motion.li
                  key={note.id}
                  layout
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <article
                    className="paper-texture relative px-7 pb-6 pt-8 shadow-[2px_4px_16px_rgba(0,0,0,0.8)]"
                    style={{ transform: `rotate(${stableRotation(note.id, 1.5)}deg)` }}
                  >
                    {isNew && (
                      <span className="metallic-hardware absolute -top-3 right-5 rounded-sm px-3 py-1 font-label-caps text-label-caps uppercase tracking-wider text-dried-ink">
                        Nueva
                      </span>
                    )}

                    <p className="whitespace-pre-line break-words font-body-lg text-body-lg italic text-dried-ink">
                      {note.body}
                    </p>

                    <footer className="mt-6 flex items-end justify-between gap-3 border-t border-dried-ink/15 pt-3">
                      {/* La hora sale en la zona del móvil: se pinta tras el montaje. */}
                      <time
                        dateTime={note.created_at}
                        className="min-w-0 font-body-sm text-body-sm italic text-dried-ink opacity-50"
                      >
                        {mounted ? formatNoteStamp(note.created_at) : ''}
                      </time>
                      <span className="shrink-0 truncate font-headline-sm text-headline-sm italic text-dried-ink opacity-85">
                        — {note.author}
                      </span>
                    </footer>

                    {mine && (
                      <div className="mt-3 flex justify-end gap-4">
                        {confirmId === note.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmId(null)}
                              disabled={busy}
                              className="font-label-caps text-label-caps uppercase tracking-wider text-dried-ink opacity-60 hover:opacity-100"
                            >
                              Conservar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(note.id)}
                              disabled={busy}
                              className="font-label-caps text-label-caps uppercase tracking-wider text-error-container hover:opacity-80"
                            >
                              {busy ? 'Quitando…' : 'Quitar'}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmId(note.id)}
                            aria-label="Quitar esta nota"
                            className="flex items-center text-dried-ink opacity-40 transition-opacity hover:opacity-80"
                          >
                            <Icon name="delete" weight={200} className="text-xl" />
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </div>
  );
}
