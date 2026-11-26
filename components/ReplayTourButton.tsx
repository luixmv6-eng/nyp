'use client';

import Icon from '@/components/Icon';
import { OPEN_TOUR_EVENT } from '@/components/WhatsNewTour';

/** Vuelve a abrir el tour de novedades, que vive en el layout de la app. */
export default function ReplayTourButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_TOUR_EVENT))}
      className="mt-5 flex w-full items-center justify-center gap-2 border border-outline-variant/30 py-3 font-label-caps text-label-caps uppercase tracking-wider text-tarnished-brass transition-opacity hover:opacity-80 active:scale-95"
    >
      <Icon name="auto_awesome" weight={300} className="text-lg" />
      Ver las novedades
    </button>
  );
}
