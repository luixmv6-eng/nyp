'use client';

import { useEffect, useState } from 'react';
import { getAuthor } from '@/lib/notesLocal';
import Icon from '@/components/Icon';

/**
 * El cargador que se pega una vez en Scriptable. No lleva el widget dentro:
 * lo descarga de /widget cada vez, así que los cambios llegan al desplegar.
 * Guarda una copia para seguir funcionando sin conexión.
 */
function loaderFor(appUrl: string) {
  return `// Nuestro Árbol · widget de notas
// En el widget, en "Parameter", escribe el nombre de quien quieres leer.
const APP = '${appUrl}';
const fm = FileManager.local();
const copia = fm.joinPath(fm.documentsDirectory(), 'arbol-widget.js');
let code = null;
try {
  const req = new Request(APP + '/widget');
  req.timeoutInterval = 10;
  code = await req.loadString();
  if (!code.includes('ARBOL_WIDGET')) throw new Error('respuesta inesperada');
  fm.writeString(copia, code);
} catch (e) {
  if (fm.fileExists(copia)) code = fm.readString(copia);
}
if (!code) throw new Error('No se pudo cargar el widget. ¿Hay conexión?');
await eval('(async () => {\\n' + code + '\\n})()');
`;
}

/**
 * Instrucciones del widget de iPhone, con la dirección de esta app ya puesta.
 * `authors` son las firmas que ya hay en Notas: lo que va en Parameter es una
 * de ellas, la de la otra persona.
 */
export default function WidgetSetup({ authors }: { authors: string[] }) {
  // La dirección y la firma salen del navegador: se esperan al montaje.
  const [appUrl, setAppUrl] = useState<string | null>(null);
  const [author, setAuthorName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAppUrl(window.location.origin);
    setAuthorName(getAuthor());
  }, []);

  const loader = appUrl ? loaderFor(appUrl) : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(loader);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* sin permiso de portapapeles: el texto se puede seleccionar a mano */
    }
  }

  const steps = [
    'Instala Scriptable desde la App Store (es gratis).',
    'Ábrela, pulsa + para crear un script y pega el código de abajo. Ponle de nombre "Nuestro Árbol".',
    'En la pantalla de inicio, mantén pulsado, toca + y añade el widget de Scriptable del tamaño que quieras.',
    'Mantén pulsado el widget → Editar widget. En Script elige "Nuestro Árbol" y en Parameter escribe el nombre de la otra persona, tal como firma en Notas.',
  ];

  // Las firmas de los demás: lo que tiene sentido poner en Parameter.
  const others = authors.filter((name) => !author || name.toLowerCase() !== author.toLowerCase());

  return (
    <div className="paper-texture mt-10 w-full max-w-sm p-8 shadow-[2px_4px_16px_rgba(0,0,0,0.8)]">
      <h3 className="font-headline-sm text-headline-sm text-dried-ink">Widget para iPhone</h3>
      <p className="mt-2 font-body-sm text-body-sm italic text-dried-ink opacity-70">
        La última nota que te dejaron, en la pantalla de inicio o de bloqueo. Al
        tocarlo se abren las notas.
      </p>

      <ol className="mt-6 space-y-4">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-3 font-body-sm text-body-sm text-dried-ink">
            <span className="metallic-hardware flex h-6 w-6 shrink-0 items-center justify-center rounded-circle font-label-caps text-[11px] font-bold">
              {index + 1}
            </span>
            <span className="opacity-85">{step}</span>
          </li>
        ))}
      </ol>

      <p className="mt-6 font-body-sm text-body-sm italic text-dried-ink opacity-80">
        El widget enseña las notas firmadas con el nombre que pongas en Parameter
        (da igual mayúsculas o minúsculas). Tú pones el de la otra persona, y ella el tuyo.
        {author && (
          <>
            {' '}En este móvil firmas como <strong className="not-italic">{author}</strong>:
            ése es el que va en su widget.
          </>
        )}
      </p>
      {others.length > 0 && (
        <p className="mt-3 font-body-sm text-body-sm italic text-dried-ink opacity-80">
          Firmas que ya hay en Notas:{' '}
          {others.map((name, index) => (
            <span key={name}>
              {index > 0 && ', '}
              <strong className="not-italic">{name}</strong>
            </span>
          ))}
        </p>
      )}

      <pre className="mt-6 max-h-56 overflow-auto bg-dried-ink/10 p-3 font-body-sm text-[11px] leading-relaxed text-dried-ink">
        <code>{loader}</code>
      </pre>

      <button
        type="button"
        onClick={copy}
        disabled={!appUrl}
        className="bronze-button mt-4 flex w-full items-center justify-center gap-2 rounded-sm py-3 font-headline-sm text-headline-sm text-aged-parchment active:scale-95"
      >
        <Icon name={copied ? 'check' : 'content_copy'} weight={300} />
        {copied ? 'Copiado' : 'Copiar el código'}
      </button>

      <p className="mt-4 font-body-sm text-body-sm italic text-dried-ink opacity-55">
        Se pega una sola vez. Si el widget cambia, se actualiza solo. iOS lo refresca
        cada pocos minutos, no al instante.
      </p>
    </div>
  );
}
