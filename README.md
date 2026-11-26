# Nuestro Árbol

Un álbum de fotos para dos personas. PWA instalable, con estética de álbum de
cuero antiguo: tapa de cuero negro texturizado, herrajes de latón envejecido,
fotos impresas sobre papel crema y tipografía Libre Caslon Text.

El diseño viene del proyecto de Google Stitch **“Nuestro Árbol Vintage Album”**
(`projects/17520147251409572297`): la paleta, la escala tipográfica y las
texturas están portadas 1:1 a `tailwind.config.ts` y `app/globals.css`.

**La app no pide usuario ni contraseña.** Se abre y ya está.

---

## 1. Crear el proyecto de Supabase

1. Entra en <https://supabase.com/dashboard> y pulsa **New project**.
   - **Name**: `nuestro-arbol`
   - **Database Password**: genera una y guárdala (es la de la base de datos,
     no la de la app).
   - **Region**: la más cercana a vosotros dos.
2. Espera a que termine de aprovisionar (1–2 minutos).

## 2. Crear las tablas, los buckets y las políticas

1. En el menú lateral: **SQL Editor → New query**.
2. Copia todo `supabase/schema.sql` de este repo, pégalo y pulsa **Run**.

No hay nada que editar en el archivo. Crea de una sola vez:

| Qué | Detalle |
|---|---|
| `photos` | `id, image_url, caption, photo_date, uploaded_by, deleted_at, created_at` |
| `notes` | Notas de cariño: `id, body, author, deleted_at, created_at` |
| `app_settings` | Guarda la versión del logo |
| Bucket `photos` | Privado. Las imágenes se sirven con URL firmada de 1 hora |
| Bucket `branding` | Público, sólo para el ícono de la app |
| Políticas RLS | Lectura, inserción y edición abiertas. **DELETE denegado** |
| Realtime | Activado sobre `photos` y `notes` |

Para comprobar que quedó bien:

```sql
select id, public from storage.buckets where id in ('photos','branding');
select tablename, policyname, cmd from pg_policies
  where schemaname = 'public' order by tablename;
```

## 3. Variables de entorno

```bash
cp .env.example .env.local
```

```env
# Supabase → Project Settings → API
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Ojo, los dos valores están en páginas **distintas** del panel:

| Variable | Dónde |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → **Data API** → *Project URL* |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → **API Keys** → *anon public* |

La URL acaba en `.supabase.co`; si lo que pegas empieza por `sb_publishable_`
es una clave, no la dirección. La `service_role` no se usa nunca aquí.

> Si arrancas la app sin este archivo no verás un error: sale la pantalla
> `/setup` diciéndote exactamente qué variable falta.

## 4. Comprobar la conexión

```bash
npm run check
```

Comprueba, sin escribir nada en tu base de datos, que las claves son válidas,
que existen las dos tablas y los dos buckets, y que el borrado está denegado.
Si algo falla te dice qué sección de `schema.sql` revisar.

## 5. Arrancar

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>. Se abre la tapa del álbum y entras directo.

---

## Qué significa “sin contraseña”, en concreto

Merece la pena tenerlo claro, porque no es sólo que no haya pantalla de login:

- Las políticas de la base de datos aceptan al rol **anónimo**. Tienen que
  hacerlo: no hay sesión que comprobar.
- La clave `anon` de Supabase viaja dentro del JavaScript que descarga el
  navegador. **Quien tenga la URL de la app tiene esa clave**, y con ella puede
  hablar directamente con la API de Supabase sin pasar por la web: listar todas
  las fotos, descargarlas o insertar las suyas.
- La protección real es que nadie conozca la URL. Ten en cuenta que la URL viaja
  al historial del navegador (que suele sincronizarse en la nube), a las vistas
  previas de WhatsApp o Telegram si la compartes por ahí, y se queda para siempre
  con cualquiera a quien se la enseñes.

Por eso el proyecto hace tres cosas para que un descuido no sea catastrófico:

1. **El rol anónimo no tiene permiso de DELETE**, ni en las tablas ni en los
   archivos del bucket. Nadie puede vaciar el álbum, ni desde la app ni desde la
   API.
2. **Borrar es lógico.** El botón de eliminar rellena `deleted_at`; la fila y la
   imagen se quedan en Supabase.
3. **La URL no se filtra sola**: las páginas van con `noindex, nofollow` (los
   buscadores no las listan) y con `referrer: no-referrer` (la dirección no viaja
   en la cabecera `Referer` a Google Fonts ni a ningún tercero).

### Me equivoqué de foto al subirla

El botón de la papelera (en el detalle de la foto) la quita del álbum para los
dos, al instante. No hace falta nada más para el uso normal.

Lo que hace por dentro es marcar `deleted_at`: la fila y la imagen se quedan
guardadas en Supabase. Por eso se puede deshacer, y por eso nadie con la clave
`anon` puede vaciar el álbum de verdad.

**Recuperar una que borraste sin querer:**

```sql
-- Ver las borradas
select id, caption, photo_date, deleted_at from public.photos
  where deleted_at is not null;

-- Devolver una al álbum
update public.photos set deleted_at = null where id = 'EL-ID';
```

**Borrarla de verdad** (subiste algo que no quieres que siga existiendo).
Son dos pasos, porque la imagen y su ficha están en sitios distintos:

1. Copia la ruta del archivo:

   ```sql
   select id, image_url from public.photos where id = 'EL-ID';
   ```

   Sale algo como `album/3f2a....jpg`.

2. Panel de Supabase → **Storage** → bucket `photos` → carpeta `album` →
   busca ese archivo y bórralo con el menú de los tres puntos.

3. Vuelve al **SQL Editor** y borra la ficha:

   ```sql
   delete from public.photos where id = 'EL-ID';
   ```

   Esto funciona desde el SQL Editor aunque la app no pueda borrar: ahí actúas
   como dueño de la base de datos, no con la clave `anon`.

### Si algún día quieres cerrarlo

Lo más simple, sin cuentas ni correos, es un código compartido: una pantalla que
pide un PIN, lo guarda en el dispositivo y no lo vuelve a pedir. Habría que
cambiar las políticas de `schema.sql` y añadir esa pantalla; el resto de la app
(árbol, galería, subida, logo) no se toca.

---

## Estructura

```
app/
  layout.tsx              Fuentes, metadatos, íconos dinámicos, theme-color
  page.tsx                Pantalla de carga (la tapa del álbum se abre)
  manifest.ts             manifest.webmanifest generado con el logo actual
  offline/                Fallback del service worker
  setup/                  Aviso de configuración pendiente (en vez de un 500)
  (app)/
    layout.tsx            Header + cajón + nav inferior + Realtime
    arbol/                Árbol de recuerdos (pantalla principal)
    galeria/              Cuadrícula por años
    notas/                Notas de cariño (escribir y leer)
    subir/                Formulario de subida
    ajustes/              Logo de la app y ficha del álbum
  foto/[id]/              Detalle a pantalla completa (editar / eliminar)
  widget/                 Código del widget de Scriptable (iPhone)

components/               UI (AppShell, Polaroid, TreeView, SplashCover…)
  OnThisDay.tsx           Tira de efemérides sobre la copa del árbol
  OfflineThumbs.tsx       Limpieza de la caché offline de miniaturas
  NotesBoard.tsx          Tablón de notas: firma, escribir, nuevas, quitar
  WhatsNewTour.tsx        Tour de novedades de cada versión
lib/
  supabase/client.ts      Cliente de navegador
  supabase/server.ts      Cliente de servidor
  photos.ts               Lectura + firma de URLs + vecinos de una foto
  notes.ts                Lectura de notas (servidor)
  notesLocal.ts           Firma y notas leídas de este móvil (localStorage)
  thumbCache.ts           Copia local de las miniaturas (IndexedDB)
  imaging.ts              Redimensionado y recorte en el navegador
  logo.ts                 Rutas y versión del logo
  env.ts                  Comprobación de variables de entorno
  utils.ts                Fechas en español, rotaciones estables
middleware.ts             Sólo redirige a /setup si falta configuración
public/sw.js              Service worker
supabase/schema.sql       Todo el backend en un archivo
scripts/generate-icons.mjs
```

## Comprobaciones

```bash
npm run check        # conexión con Supabase (tablas, buckets, permisos)
npm run responsive   # abre la app en 7 dispositivos y busca recortes
```

`npm run responsive` necesita la app corriendo (`npm run build && npm start`) y
usa un Chromium real. Comprueba en cada pantalla y cada tamaño que no haya
scroll horizontal, que nada se salga del viewport ni quede recortado por un
contenedor, que la barra inferior esté pegada a la ventana y que el título no
caiga bajo la isla dinámica. Deja una captura de cada combinación en
`scripts/screenshots/`.

## La apertura del álbum

La portada no es una página: es una capa que vive en el layout raíz. Eso es lo
que hace que la transición no dé un salto — la navegación ocurre por debajo de
la tapa cerrada, así que cuando ésta se abre el álbum ya está montado detrás y
sólo hay que acercarse a él.

Tres piezas coordinadas por el atributo `data-intro` del `<html>`:

1. Un script en línea en el `<head>` lo marca como `playing` **antes de pintar
   nada**, y un telón de cuero (`body::before`) tapa la pantalla desde el primer
   fotograma. Sin eso se vería el álbum durante el segundo que tarda React en
   hidratarse.
2. `AlbumIntro` dibuja la tapa y la gira sobre su lomo.
3. Al pasar a `done`, la tapa se aleja y se disuelve mientras `.app-canvas`
   crece de `scale(0.92)` a su tamaño real. Los dos movimientos se solapan.

⚠️ `.app-canvas` **no puede llevar `will-change: transform`**. Un `transform`,
un `filter` o un `will-change` activos convierten al elemento en el marco de
referencia de sus descendientes `position: fixed`, y la barra inferior, el botón
flotante y los modales dejan de anclarse a la pantalla. Por eso el `transform` y
el `filter` sólo existen mientras dura la apertura.

## Cómo se cargan rápido las fotos

Tres detalles que no son obvios leyendo el código:

1. **Cada foto se guarda dos veces.** Al subirla, el navegador genera la grande
   (máx. 2000 px) y una miniatura de 640 px que va al lado con el sufijo
   `_thumb`. El árbol y la galería usan la miniatura; la grande sólo se baja al
   abrir el detalle.
2. **Las URLs firmadas se cachean.** Supabase genera una firma distinta cada vez
   que se le pide, así que sin caché el navegador volvería a descargar todas las
   fotos en cada navegación. `lib/photos.ts` las cachea 4 horas (la firma dura
   6) para que la URL sea estable y el navegador reutilice lo ya descargado.
3. **Las fotos anteriores a esto no tienen miniatura.** No pasa nada: si el
   `_thumb` no existe, se usa la grande. Si quieres que también vayan ligeras,
   vuelve a subirlas.

## Pasar de un recuerdo a otro

En el detalle no hace falta volver atrás para ver la siguiente foto: se
arrastra la foto de lado, se pulsan las flechas de los bordes, o se usan las
flechas del teclado. Arriba, en el centro, va la posición dentro del álbum
(`3 / 47`).

El orden es el del álbum — el mismo de la galería, de la más reciente a la más
antigua. Los vecinos los calcula `getPhotoWithNeighbours` a partir de la lista
completa, y no con dos consultas `lt`/`gt`: el orden lleva dos criterios
(`photo_date` y luego `created_at`) y replicarlo en SQL es fácil de romper.
Además, así las URLs salen del mismo lote firmado que ya usan el árbol y la
galería, y la miniatura del vecino suele estar ya en la caché del navegador.

Dos detalles que no se ven pero sostienen esto:

- El detalle se monta con `key={photo.id}`. Al saltar de foto la ruta es la
  misma, así que React reutilizaría el componente y se quedaría abierto el
  formulario de edición de la foto anterior.
- Las fotos van con `draggable={false}`. Si no, el navegador de escritorio
  arranca su propio arrastre de imagen y se come el gesto.

Mientras se edita o se confirma un borrado, las flechas y el gesto se retiran.

## Un día como hoy

Si hay recuerdos de un mismo día de años anteriores, aparece una tira sobre la
copa del árbol: la foto y "Hace un año". Sale sola; si no hay nada de hoy, no
se pinta nada.

Se calcula **en el navegador**, no en el servidor, y es a propósito: "hoy"
depende de la zona horaria, y el servidor de Vercel va en UTC. Calculado allí,
a partir de cierta hora de la tarde la tira enseñaría las fotos del día
siguiente.

El 29 de febrero se recoge el 1 de marzo de los años normales. Si no, esos
recuerdos sólo saldrían una vez cada cuatro años.

## Notas de cariño (versión 1.2)

La pestaña **Notas** es un tablón para dejaros mensajes: lo que escribe uno lo
lee el otro, al instante, por Realtime.

- **Firma.** No hay cuentas, así que la primera vez cada móvil pide un nombre.
  Se guarda en `localStorage` y firma las notas de ese dispositivo. Se puede
  cambiar desde el propio tablón.
- **Nuevas.** Cada móvil recuerda hasta qué nota ha leído (el `created_at` de
  la última vista, no la hora del reloj). Las de la otra persona posteriores a
  eso salen con la etiqueta *Nueva* y la pestaña lleva un sello de latón con el
  número.
- **Quitar.** Sólo aparece la papelera en las notas firmadas con tu nombre. Es
  borrado lógico, como las fotos: marca `deleted_at` y la nota sigue en Supabase.

**Si actualizas desde la 1.1** hay que volver a ejecutar `supabase/schema.sql`
entero en el SQL Editor (la sección 6 crea la tabla `notes`). Se puede repetir
sin romper nada. Hasta entonces la página de Notas lo avisa y el resto de la
app funciona igual. `npm run check` también lo comprueba.

## El tour de novedades

Al abrir la app tras actualizar sale un tour de cuatro pasos que explica lo
nuevo. Espera a que termine la apertura del álbum y, si toca, al aviso del
logo. Sale una vez por móvil; desde **Ajustes → Ver las novedades** se puede
volver a ver.

Para el tour de una versión futura basta con cambiar `TOUR_ID` y los pasos en
`components/WhatsNewTour.tsx`.

## Widget de notas para iPhone

La última nota que te dejaron, en la pantalla de inicio o de bloqueo, con
[Scriptable](https://scriptable.app) (gratis). Una PWA no puede tener widgets
en iOS; Scriptable sí.

- `app/widget/route.ts` sirve en `/widget` el código del widget
  (`lib/widgetSource.ts`) con la configuración de Supabase delante.
- En cada iPhone se pega **una vez** un cargador que descarga `/widget` y lo
  ejecuta. Guarda una copia para funcionar sin conexión. Si cambias el widget,
  basta con desplegar: los móviles lo recogen solos.
- El cargador, con la dirección de la app ya puesta y un botón de copiar, está
  en **Ajustes → Widget para iPhone**. Cópialo desde la app desplegada, no
  desde localhost.
- En el widget, en *Parameter*, va el nombre de la persona cuyas notas
  quieres ver, tal como firma en Notas (sin distinguir mayúsculas): en el
  móvil de uno, el nombre del otro. Ajustes enseña las firmas que ya existen.
- iOS decide cuándo refrescarlo (cada pocos minutos), no es instantáneo.

## El álbum sin conexión

El service worker no puede cachear las fotos: cada URL de Supabase va firmada
y caduca, así que lo que guardara hoy sería una dirección muerta mañana. Lo
que se guarda es otra cosa — el **contenido** de cada miniatura en IndexedDB,
con la ruta dentro del bucket (`album/abc_thumb.jpg`) como clave, que ésa sí
es estable.

Cada miniatura que se pinta deja su copia. Cuando la URL firmada falla —no hay
red, o la firma ya caducó— `PhotoImage` saca el blob de ahí y la foto aparece
igual. Sólo miniaturas: pesan unos 60 KB y son las que llenan el árbol y la
galería. La foto grande del detalle se sigue bajando siempre.

Hay un tope de 400 copias. El árbol, que es la única pantalla que ve el álbum
entero, aprovecha para tirar las de las fotos borradas y, si aún sobran, las
más antiguas. Lo hace en un hueco libre del navegador, para no competir con la
carga de las fotos.

⚠️ `PhotoImage` **no puede fiarse sólo de `onLoad` y `onError`**. El HTML llega
del servidor, así que el navegador empieza a bajar la foto mucho antes de que
React hidrate; si acaba —bien o mal— en ese hueco, los eventos ya pasaron y
React no los ve, porque los eventos de imagen no burbujean. Por eso, después de
cada render, se mira el `<img>` de verdad (`complete` y `naturalWidth`) y se
pone al día. Sin eso, una foto que cargue rapidísimo se queda invisible para
siempre y una que falle nunca llega a buscar su copia local.

Si el navegador no deja escribir (modo privado, cuota llena), no pasa nada: la
app funciona igual, sólo que sin copia offline.

## El logo de la app

En **Ajustes del Libro** eliges una imagen del dispositivo. El navegador la
recorta en cuadrado y genera tres PNG (180, 192 y 512 px) que se suben al bucket
`branding`. A partir de ahí se usa como:

- etiqueta de la tapa en la pantalla de carga,
- logo de la cabecera,
- favicon, `apple-touch-icon` e íconos del `manifest.webmanifest`.

Si ya tenías la PWA instalada, el ícono del escritorio se actualiza al
reinstalarla desde el navegador (así funcionan las PWA en iOS y Android).

El logo por defecto es la etiqueta “Nyp” del diseño de Stitch, en
`public/icons/logo.png`. Si lo cambias en el repo, regenera los tamaños con
`npm run icons`.

## Instalar en el móvil

- **Android / Chrome**: menú ⋮ → *Añadir a pantalla de inicio*.
- **iOS / Safari**: Compartir → *Añadir a pantalla de inicio*.

Hace falta HTTPS, así que en el móvil se instala desde el despliegue real, no
desde `localhost`.

## Desplegar en Vercel

```bash
npm run build
```

Importa el repo en Vercel y añade las dos variables de entorno. La URL que te
genere (`algo.vercel.app`) es la llave del álbum: guárdala como guardarías una
contraseña.
