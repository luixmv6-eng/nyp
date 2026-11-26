'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import Icon, { type IconName } from '@/components/Icon';
import { DISMISS_KEY as LOGO_PROMPT_KEY, LOGO_PROMPT_CLOSED_EVENT } from '@/components/LogoFirstRun';

/**
 * Tour de novedades. Sale una sola vez por versión, al abrir la app tras
 * actualizar, y se puede volver a ver desde Ajustes.
 *
 * La clave va atada a TOUR_ID y no a APP_VERSION a propósito: si mañana se
 * sube la versión por un arreglo sin novedades, no debe repetirse este tour.
 * Para el de la próxima versión basta con cambiar TOUR_ID y los pasos.
 */
const TOUR_ID = '1.2';
const SEEN_KEY = `arbol:tour-${TOUR_ID}`;

/** Lo lanza el botón de Ajustes para volver a enseñarlo. */
export const OPEN_TOUR_EVENT = 'arbol:open-tour';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'auto_awesome',
    title: 'Novedades del álbum',
    text: `La versión ${TOUR_ID} trae una página nueva al libro. Te la enseñamos en un momento.`,
  },
  {
    icon: 'favorite',
    title: 'Notas de cariño',
    text: 'En la barra de abajo hay una pestaña nueva, Notas. Es un rincón para dejaros mensajes: lo que escribe uno, lo lee el otro.',
  },
  {
    icon: 'edit_note',
    title: 'Escribe y firma',
    text: 'La primera vez te pide tu nombre, que firma tus notas. Se guarda en este móvil y se puede cambiar cuando quieras. Las tuyas las puedes quitar con la papelera.',
  },
  {
    icon: 'notifications',
    title: 'Avisos de notas nuevas',
    text: 'Cuando te dejen una nota, la pestaña Notas lleva un sello de latón con el número de nuevas, y la nota aparece marcada. Llegan al instante, sin recargar.',
  },
];

export default function WhatsNewTour({ waitForLogoPrompt }: { waitForLogoPrompt: boolean }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  const show = useCallback(() => {
    setStep(0);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* modo privado: volverá a salir, no es grave */
    }
    setOpen(false);
  }, []);

  // Desde Ajustes se puede volver a abrir, aunque ya se haya visto.
  useEffect(() => {
    window.addEventListener(OPEN_TOUR_EVENT, show);
    return () => window.removeEventListener(OPEN_TOUR_EVENT, show);
  }, [show]);

  // La primera vez: después de la portada y del aviso del logo, nunca encima.
  useEffect(() => {
    let seen = false;
    let logoPending = waitForLogoPrompt;
    try {
      seen = localStorage.getItem(SEEN_KEY) === '1';
      logoPending = waitForLogoPrompt && localStorage.getItem(LOGO_PROMPT_KEY) !== '1';
    } catch {
      /* sin localStorage se enseña igual */
    }
    if (seen) return;

    let timer: ReturnType<typeof setTimeout> | undefined;

    if (logoPending) {
      const afterLogo = () => {
        timer = setTimeout(show, 600);
      };
      window.addEventListener(LOGO_PROMPT_CLOSED_EVENT, afterLogo, { once: true });
      return () => {
        window.removeEventListener(LOGO_PROMPT_CLOSED_EVENT, afterLogo);
        clearTimeout(timer);
      };
    }

    // La apertura del álbum dura unos 3 s; el tour espera a que termine.
    const introPlaying = document.documentElement.getAttribute('data-intro') === 'playing';
    timer = setTimeout(show, introPlaying ? 3400 : 1200);
    return () => clearTimeout(timer);
  }, [waitForLogoPrompt, show]);

  // Teclado: Escape cierra, las flechas pasan de paso.
  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
      else if (event.key === 'ArrowRight') setStep((s) => Math.min(s + 1, STEPS.length - 1));
      else if (event.key === 'ArrowLeft') setStep((s) => Math.max(s - 1, 0));
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, close]);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
          {/* Centrado con flex: Framer Motion escribe transform en línea
              y pisaría un -translate-y-1/2 de Tailwind. */}
          <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-6">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="tour-title"
              className="pointer-events-auto my-auto w-full max-w-sm"
              initial={{ opacity: 0, scale: 0.94, rotate: -1 }}
              animate={{ opacity: 1, scale: 1, rotate: -1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            >
              <div className="paper-texture relative p-8 text-center shadow-[2px_4px_24px_rgba(0,0,0,0.9)]">
                {/* Sin esquinero arriba a la derecha: ahí va la X de cerrar. */}
                <span className="gold-bracket bracket-tl" />
                <span className="gold-bracket bracket-bl" />
                <span className="gold-bracket bracket-br" />

                <button
                  type="button"
                  onClick={close}
                  aria-label="Cerrar las novedades"
                  className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center text-dried-ink opacity-40 transition-opacity hover:opacity-80"
                >
                  <Icon name="close" weight={300} className="text-xl" />
                </button>

                <p className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-dried-ink opacity-50">
                  Versión {TOUR_ID} · {step + 1} de {STEPS.length}
                </p>

                {/* min-h para que la tarjeta no cambie de alto entre pasos */}
                <div className="relative mt-6 min-h-[15rem]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={step}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <span className="metallic-hardware mx-auto flex h-16 w-16 items-center justify-center rounded-circle">
                        <Icon name={current.icon} fill={1} weight={400} className="text-3xl text-dried-ink" />
                      </span>
                      <h3
                        id="tour-title"
                        className="mt-6 font-headline-sm text-headline-sm text-dried-ink"
                      >
                        {current.title}
                      </h3>
                      <p className="mt-4 font-body-md text-body-md italic text-dried-ink opacity-75">
                        {current.text}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Puntos de latón: dónde estamos */}
                <div className="mt-4 flex items-center justify-center gap-3" aria-hidden="true">
                  {STEPS.map((_, index) => (
                    <span
                      key={index}
                      className={`h-2 w-2 rounded-circle transition-opacity duration-300 ${
                        index === step ? 'metallic-hardware opacity-100' : 'bg-dried-ink opacity-20'
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-8 flex gap-3">
                  {step > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => s - 1)}
                      className="flex-1 border border-dried-ink/30 py-3 font-label-caps text-label-caps uppercase tracking-wider text-dried-ink transition-opacity hover:opacity-70 active:scale-95"
                    >
                      Atrás
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={close}
                      className="flex-1 border border-dried-ink/30 py-3 font-label-caps text-label-caps uppercase tracking-wider text-dried-ink transition-opacity hover:opacity-70 active:scale-95"
                    >
                      Ahora no
                    </button>
                  )}

                  {isLast ? (
                    <Link
                      href="/notas"
                      onClick={close}
                      className="bronze-button flex flex-1 items-center justify-center rounded-sm py-3 font-label-caps text-label-caps uppercase tracking-wider text-aged-parchment active:scale-95"
                    >
                      Ir a las notas
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStep((s) => s + 1)}
                      className="bronze-button flex-1 rounded-sm py-3 font-label-caps text-label-caps uppercase tracking-wider text-aged-parchment active:scale-95"
                    >
                      Siguiente
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
