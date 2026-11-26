'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cacheThumbOnce, getThumb } from '@/lib/thumbCache';

/**
 * Imagen de un recuerdo.
 *
 * Se usa <img> y no next/image a propósito: las URLs de Supabase van firmadas
 * y caducan, así que pasarlas por el optimizador de Next sólo añadiría una
 * copia intermedia que se queda obsoleta.
 *
 * Lo que aporta sobre un <img> pelado:
 *  · aparece con un fundido en vez de dar un salto seco,
 *  · mientras carga se ve el papel, no un hueco en blanco,
 *  · si el archivo falla, lo dice en vez de dejar el icono roto del navegador,
 *  · con `cacheKey`, guarda una copia local y la usa cuando no hay red.
 */
export default function PhotoImage({
  src,
  alt,
  className = '',
  style,
  priority = false,
  cacheKey,
}: {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  priority?: boolean;
  /**
   * Ruta de la miniatura dentro del bucket (`album/abc_thumb.jpg`). Al pasarla
   * se guarda una copia en IndexedDB y se usa como respaldo cuando la URL
   * firmada ya no sirve. Sólo para miniaturas: la foto grande no se cachea.
   */
  cacheKey?: string;
}) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  // Lo que se está pintando: la URL firmada o, si falla, la copia local.
  const [current, setCurrent] = useState(src);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const objectUrl = useRef<string | null>(null);
  const triedCache = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** Pinta un blob local y suelta el anterior. */
  const adopt = useCallback((blob: Blob) => {
    const previous = objectUrl.current;
    const url = URL.createObjectURL(blob);
    objectUrl.current = url;
    setCurrent(url);
    setState('loading');
    // Se revoca en el siguiente tick, no antes: si el <img> aún estaba
    // decodificando la anterior, revocarla en el acto la rompe.
    if (previous) setTimeout(() => URL.revokeObjectURL(previous), 0);
  }, []);

  // Cambia la foto (navegar al recuerdo siguiente) → se empieza de cero.
  useEffect(() => {
    let cancelled = false;

    triedCache.current = false;
    setCurrent(src);
    setState('loading');

    // Sin conexión la URL firmada no va a resolver. En vez de esperar a que
    // falle y dar el bandazo, se va directo a la copia local.
    if (cacheKey && typeof navigator !== 'undefined' && navigator.onLine === false) {
      triedCache.current = true;
      void getThumb(cacheKey).then((blob) => {
        if (!cancelled && alive.current && blob) adopt(blob);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [src, cacheKey, adopt]);

  // Al desmontar, soltar la copia local que quedara viva.
  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    []
  );

  const handleLoad = useCallback(() => {
    setState('ready');
    // Sólo se guarda lo que vino de Supabase; lo que ya salió de la caché no
    // hay que volver a guardarlo.
    if (cacheKey && current === src) void cacheThumbOnce(cacheKey, src);
  }, [cacheKey, current, src]);

  const handleError = useCallback(async () => {
    // La firma caducó, o no hay red: queda la copia local.
    if (cacheKey && !triedCache.current) {
      triedCache.current = true;
      const blob = await getThumb(cacheKey);
      if (!alive.current) return;
      if (blob) {
        adopt(blob);
        return;
      }
    }
    if (alive.current) setState('error');
  }, [cacheKey, adopt]);

  /**
   * El HTML llega del servidor, así que el navegador empieza a bajar la foto
   * mucho antes de que React hidrate. Si acaba —bien o mal— en ese hueco,
   * `onLoad`/`onError` ya han pasado y React no los ve: los eventos de
   * imagen no burbujean, y cuando engancha sus escuchas el tren ya salió.
   *
   * Sin esto, una foto que cargue rapidísimo se quedaría invisible para
   * siempre, y una que falle no llegaría nunca a buscar su copia local.
   * Después de cada render se mira el <img> de verdad y se pone al día.
   */
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    // Aún no ha pintado lo que creemos que está pintando: se espera.
    if (img.getAttribute('src') !== current) return;

    if (img.naturalWidth > 0) {
      if (state !== 'ready') handleLoad();
    } else {
      void handleError();
    }
  });

  if (state === 'error') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-dried-ink/80 px-3 text-center">
        <span className="font-label-caps text-label-caps uppercase tracking-wider text-outline/60">
          No se pudo cargar
        </span>
      </div>
    );
  }

  return (
    <>
      {state === 'loading' && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-dried-ink/60 to-surface-container-lowest"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={current}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        // fetchPriority alto sólo en lo que se ve de entrada; el resto no
        // compite por el ancho de banda con lo que está en pantalla.
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        // Sin esto, el navegador de escritorio inicia su propio arrastre de
        // imagen al pulsar sobre la foto y se come el gesto de pasar de
        // recuerdo en el detalle.
        draggable={false}
        onLoad={handleLoad}
        onError={handleError}
        className={`${className} transition-opacity duration-500 ${
          state === 'ready' ? 'opacity-100' : 'opacity-0'
        }`}
        style={style}
      />
    </>
  );
}
