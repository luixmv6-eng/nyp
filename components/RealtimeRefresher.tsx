'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * Cuando uno de los dos sube, edita o borra una foto, o deja una nota, el otro
 * lo ve al momento: escuchamos los cambios de `photos` y `notes` por Realtime y
 * refrescamos los Server Components (que son quienes firman las URLs de las
 * imágenes y cuentan las notas sin leer).
 *
 * Como red de seguridad, también refrescamos al volver a la app, por si el
 * websocket se cayó mientras el móvil estaba en segundo plano.
 */
export default function RealtimeRefresher() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel('photos-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photos' },
        () => router.refresh()
      )
      .subscribe();

    // Las notas van en su propio canal: si alguien aún no ha creado la tabla
    // (actualizando desde la 1.1), el fallo no se lleva por delante el de fotos.
    const notesChannel = supabase
      .channel('notes-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notes' },
        () => router.refresh()
      )
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(notesChannel);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [router]);

  return null;
}
