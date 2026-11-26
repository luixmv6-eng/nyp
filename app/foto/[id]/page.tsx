import { notFound } from 'next/navigation';
import PhotoDetail from '@/components/PhotoDetail';
import { getPhotoWithNeighbours } from '@/lib/photos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Detalle del Recuerdo · Nuestro Árbol' };

export default async function FotoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const found = await getPhotoWithNeighbours(id);
  if (!found) notFound();

  return (
    <PhotoDetail
      // Al saltar al recuerdo de al lado la ruta es la misma, así que React
      // reutilizaría el componente y conservaría el estado del formulario de
      // edición. Con la clave se monta uno nuevo por foto.
      key={found.photo.id}
      photo={found.photo}
      prev={found.prev}
      next={found.next}
      position={found.position}
      total={found.total}
    />
  );
}
