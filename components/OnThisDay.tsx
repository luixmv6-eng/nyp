'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { stableRotation, thumbPathFor, todayLocalISO } from '@/lib/utils';
import PhotoImage from '@/components/PhotoImage';

/** Lo justo para pintar la tira: no hace falta arrastrar la foto entera. */
export type OnThisDayPhoto = {
  id: string;
  thumbUrl: string;
  image_url: string;
  photo_date: string;
  caption: string | null;
};

/** Cuántas caben sin que la tira le robe el sitio al árbol. */
const MAX_SHOWN = 4;

/**
 * Efemérides: los recuerdos de un día como hoy, de años anteriores.
 *
 * Se calcula en el navegador a propósito. "Hoy" depende de la zona horaria, y
 * el servidor de Vercel va en UTC: calculado allí, a partir de cierta hora de
 * la tarde la tira enseñaría las fotos del día siguiente. Como además aparece
 * después del montaje, tampoco hay riesgo de desajuste de hidratación.
 */
export default function OnThisDay({ photos }: { photos: OnThisDayPhoto[] }) {
  const [matches, setMatches] = useState<{ photo: OnThisDayPhoto; years: number }[]>([]);

  useEffect(() => {
    const today = todayLocalISO();
    const thisYear = Number(today.slice(0, 4));
    const monthDay = today.slice(5); // MM-DD

    // El 29 de febrero sólo existe uno de cada cuatro años. Sin esto, esos
    // recuerdos no saldrían nunca; se recogen el 1 de marzo de los años
    // normales, que es el día que ocupa su sitio.
    const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const alsoMatch = monthDay === '03-01' && !isLeap(thisYear) ? '02-29' : null;

    const found = photos
      .filter((photo) => {
        const md = photo.photo_date.slice(5);
        return md === monthDay || md === alsoMatch;
      })
      .map((photo) => ({ photo, years: thisYear - Number(photo.photo_date.slice(0, 4)) }))
      // Las de este mismo año no son un recuerdo, son hoy.
      .filter((entry) => entry.years > 0)
      .sort((a, b) => a.years - b.years)
      .slice(0, MAX_SHOWN);

    setMatches(found);
  }, [photos]);

  if (matches.length === 0) return null;

  return (
    <motion.section
      className="mx-auto w-full max-w-2xl px-4 pt-8"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Un día como hoy"
    >
      <header className="text-center">
        <h2 className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-tarnished-brass">
          Un día como hoy
        </h2>
        <div className="mx-auto mt-3 h-px w-24 bg-tarnished-brass opacity-60" />
      </header>

      {/* Se envuelve en vez de hacer scroll lateral: la app no debe tener
          desbordamiento horizontal en ningún tamaño. */}
      <div className="mt-7 flex flex-wrap items-start justify-center gap-4 sm:gap-6">
        {matches.map(({ photo, years }) => (
          <Link
            key={photo.id}
            href={`/foto/${photo.id}`}
            className="block w-[7.5rem] shrink-0 transition-transform duration-300 hover:z-20 hover:scale-105 active:scale-95 sm:w-32"
          >
            <div
              className="polaroid-frame flex flex-col items-center p-2 pb-6"
              style={{ transform: `rotate(${stableRotation(photo.id + 'hoy', 3)}deg)` }}
            >
              <div className="polaroid-img-container aspect-square w-full">
                <PhotoImage
                  src={photo.thumbUrl}
                  alt={photo.caption ?? 'Recuerdo de un día como hoy'}
                  cacheKey={thumbPathFor(photo.image_url)}
                  className="h-full w-full object-cover"
                  style={{ filter: 'sepia(0.5) contrast(1.2) brightness(0.9)' }}
                />
              </div>
              <span className="mt-3 text-center font-label-italic text-label-italic italic text-dried-ink opacity-90">
                {years === 1 ? 'Hace un año' : `Hace ${years} años`}
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* Remate: la tira se funde con la copa del árbol que viene debajo. */}
      <div className="mx-auto mt-8 h-px w-40 bg-gradient-to-r from-transparent via-tarnished-brass/40 to-transparent" />
    </motion.section>
  );
}
