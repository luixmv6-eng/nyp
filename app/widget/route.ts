import { WIDGET_SOURCE } from '@/lib/widgetSource';
import { getLogoVersion, logoPublicUrl } from '@/lib/logo';

export const dynamic = 'force-dynamic';

/**
 * El código del widget de Scriptable, listo para ejecutar.
 *
 * Lleva delante la configuración de Supabase de este despliegue. La clave
 * anon no es nueva exposición: ya viaja dentro del JavaScript de la web.
 * La primera línea es la marca con la que el cargador comprueba que lo que
 * le ha llegado es el widget y no, por ejemplo, una página de error.
 */
export async function GET(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const appUrl = new URL(request.url).origin;

  // El mismo logo de la cabecera de la app; sin logo subido, el de serie.
  const logo = logoPublicUrl(192, await getLogoVersion());
  const logoUrl = logo.startsWith('/') ? appUrl + logo : logo;

  const body =
    supabaseUrl && anonKey
      ? `// ARBOL_WIDGET · ${appUrl}/widget\nvar CONFIG = ${JSON.stringify({ supabaseUrl, anonKey, appUrl, logoUrl })};\n${WIDGET_SOURCE}`
      : `// ARBOL_WIDGET\nthrow new Error('La app no tiene configurado Supabase.');\n`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      // Cinco minutos: un cambio del widget llega pronto a los móviles.
      'Cache-Control': 'public, max-age=300',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
