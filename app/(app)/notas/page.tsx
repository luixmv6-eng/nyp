import NotesBoard from '@/components/NotesBoard';
import { listNotes } from '@/lib/notes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notas de Cariño · Nuestro Árbol' };

export default async function NotasPage() {
  const { notes, missing } = await listNotes();

  return (
    <main className="flex flex-col items-center px-6 pb-16 pt-8">
      <h2 className="mb-2 text-center font-display-lg text-display-fluid text-secondary drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
        Notas de Cariño
      </h2>
      <p className="mb-8 max-w-xs text-center font-body-md text-body-md italic text-tertiary opacity-80">
        Lo que se escribe aquí lo lee la otra persona.
      </p>

      {missing ? (
        <div className="paper-texture w-full max-w-sm p-8 text-center shadow-[2px_4px_16px_rgba(0,0,0,0.8)]">
          <h3 className="font-headline-sm text-headline-sm text-dried-ink">
            Falta preparar el cajón de las notas
          </h3>
          <p className="mt-4 font-body-md text-body-md italic text-dried-ink opacity-75">
            Vuelve a ejecutar <code className="not-italic">supabase/schema.sql</code> en el
            SQL Editor de Supabase. Se puede repetir sin romper nada.
          </p>
        </div>
      ) : (
        <NotesBoard notes={notes} />
      )}
    </main>
  );
}
