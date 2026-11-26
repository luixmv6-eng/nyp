import Link from 'next/link';
import TreeView from '@/components/TreeView';
import OnThisDay from '@/components/OnThisDay';
import OfflineThumbs from '@/components/OfflineThumbs';
import Icon from '@/components/Icon';
import { listPhotos } from '@/lib/photos';
import { thumbPathFor } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'El Árbol · Nuestro Árbol' };

export default async function ArbolPage() {
  const photos = await listPhotos();

  return (
    <main className="relative">
      {/* Efemérides: sale sola si hay algo de un día como hoy. Se le pasa lo
          mínimo para que el payload del servidor no lleve las fotos dos veces. */}
      <OnThisDay
        photos={photos.map(({ id, thumbUrl, image_url, photo_date, caption }) => ({
          id,
          thumbUrl,
          image_url,
          photo_date,
          caption,
        }))}
      />

      <TreeView photos={photos} />

      {/* Botón flotante de latón envejecido */}
      <Link
        href="/subir"
        aria-label="Añadir un recuerdo"
        className="aged-bronze-fab bottom-fab group fixed right-6 z-40 flex h-14 w-14 items-center justify-center rounded-circle transition-transform hover:scale-105 active:scale-95"
      >
        <Icon
          name="add"
          weight={600}
          className="engraved-icon text-3xl text-inverse-on-surface transition-transform duration-300 group-hover:rotate-90"
        />
      </Link>

      {/* Ésta es la única pantalla que ve el álbum entero: aquí se limpian las
          copias offline de las fotos que ya no están. */}
      <OfflineThumbs keys={photos.map((photo) => thumbPathFor(photo.image_url))} />
    </main>
  );
}
