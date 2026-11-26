/**
 * Código del widget de notas para Scriptable (iPhone).
 *
 * No se ejecuta en la app: lo sirve `app/widget/route.ts` como texto, con un
 * `CONFIG` delante, y el cargador que cada móvil tiene en Scriptable lo
 * descarga y lo ejecuta. Así, para cambiar el widget basta con desplegar:
 * los iPhone recogen la versión nueva solos.
 *
 * Es JavaScript de Scriptable (ListWidget, Request, FileManager…), no de
 * navegador. Va sin plantillas de texto (`` ` ``) para poder vivir dentro de
 * String.raw sin escapar nada.
 *
 * La estética copia la de la app: cuero negro con viñeta, latón envejecido,
 * la nota sobre papel crema y la letra con serifa en cursiva. Scriptable no
 * puede cargar Libre Caslon, así que se usa Georgia, que viene en iOS.
 */
export const WIDGET_SOURCE = String.raw`
var COLORS = {
  leatherTop: new Color('#241d18'),
  leather: new Color('#141313'),
  leatherEdge: new Color('#0a0908'),
  paper: new Color('#e8dfcc'),
  paperEdge: new Color('#7a623e', 0.45),
  ink: new Color('#2b2622'),
  inkSoft: new Color('#2b2622', 0.55),
  brass: new Color('#c9a66b'),
  brassSoft: new Color('#c9a66b', 0.55),
  brassLine: new Color('#7a623e', 0.8),
};

var FONTS = {
  title: function (size) { return new Font('Georgia-Italic', size); },
  body: function (size) { return new Font('Georgia-Italic', size); },
  sign: function (size) { return new Font('Georgia-BoldItalic', size); },
  caps: new Font('Georgia-Bold', 8),
  small: new Font('Georgia-Italic', 10),
};

// En "Parameter" va el nombre de la persona cuyas notas se quieren ver, tal
// como firma en la app: en el móvil de Pedro, "Nicole", y al revés. Se quitan
// los comodines de PostgREST para que el nombre se compare tal cual.
var from = (args.widgetParameter || '').trim().replace(/[*%_,()]/g, '');
var family = config.widgetFamily || 'medium';
var DAY = 24 * 60 * 60 * 1000;

var fm = FileManager.local();
var cachePath = fm.joinPath(fm.documentsDirectory(), 'arbol-ultima-nota.json');
var logoPath = fm.joinPath(fm.documentsDirectory(), 'arbol-logo.png');

async function fetchNote() {
  var url = CONFIG.supabaseUrl +
    '/rest/v1/notes?select=id,body,author,created_at' +
    '&deleted_at=is.null&order=created_at.desc&limit=1';
  // ilike sin comodines: igualdad sin distinguir mayúsculas ("nicole" = "Nicole").
  if (from) url += '&author=ilike.' + encodeURIComponent(from);

  var req = new Request(url);
  req.headers = { apikey: CONFIG.anonKey, Authorization: 'Bearer ' + CONFIG.anonKey };
  req.timeoutInterval = 10;
  var rows = await req.loadJSON();
  if (!Array.isArray(rows)) throw new Error('Respuesta inesperada de Supabase');
  return rows[0] || null;
}

/** El logo del álbum, el mismo de la cabecera. Con copia para ir sin red. */
async function loadLogo() {
  try {
    var req = new Request(CONFIG.logoUrl);
    req.timeoutInterval = 8;
    var img = await req.loadImage();
    fm.writeImage(logoPath, img);
    return img;
  } catch (e) {
    return fm.fileExists(logoPath) ? fm.readImage(logoPath) : null;
  }
}

// Sin red se enseña la última que se vio, en vez de un widget vacío.
var note = null;
var offline = false;
try {
  note = await fetchNote();
  fm.writeString(cachePath, JSON.stringify({ note: note }));
} catch (e) {
  offline = true;
  if (fm.fileExists(cachePath)) {
    try { note = JSON.parse(fm.readString(cachePath)).note; } catch (_) {}
  }
}

var isNew = note ? Date.now() - new Date(note.created_at).getTime() < DAY : false;

var w = new ListWidget();
w.url = CONFIG.appUrl + '/notas';
// iOS decide cuándo refresca de verdad; esto es sólo lo que se le pide.
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

if (family.indexOf('accessory') === 0) {
  buildLockScreen();
} else {
  await buildHomeScreen();
}

if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentMedium();
}
Script.complete();

// ── Pantalla de inicio: la nota sobre papel, encima del cuero ────────────
async function buildHomeScreen() {
  var sizes = {
    small: { body: 13, sign: 11, lines: 4, title: 12, logo: 18, pad: 12 },
    medium: { body: 15, sign: 13, lines: 3, title: 14, logo: 20, pad: 14 },
    large: { body: 20, sign: 15, lines: 10, title: 16, logo: 24, pad: 16 },
    extraLarge: { body: 20, sign: 15, lines: 10, title: 16, logo: 24, pad: 16 },
  };
  var size = sizes[family] || sizes.medium;
  var small = family === 'small';

  // Cuero: más claro arriba y oscuro en los bordes, como la viñeta de la app.
  var bg = new LinearGradient();
  bg.colors = [COLORS.leatherTop, COLORS.leather, COLORS.leatherEdge];
  bg.locations = [0, 0.55, 1];
  w.backgroundGradient = bg;
  w.setPadding(size.pad, size.pad, size.pad, size.pad);

  // Cabecera: el logo en su marco redondo y el título en latón, como la barra de la app.
  var header = w.addStack();
  header.centerAlignContent();

  var logo = await loadLogo();
  if (logo) {
    var frame = header.addStack();
    frame.size = new Size(size.logo, size.logo);
    frame.cornerRadius = size.logo / 2;
    frame.borderColor = COLORS.brassSoft;
    frame.borderWidth = 1;
    frame.setPadding(1, 1, 1, 1);
    var logoImg = frame.addImage(logo);
    logoImg.imageSize = new Size(size.logo - 2, size.logo - 2);
    logoImg.cornerRadius = (size.logo - 2) / 2;
    header.addSpacer(6);
  }

  var title = header.addText(small ? 'Notas' : 'Nuestro Árbol');
  title.font = FONTS.title(size.title);
  title.textColor = COLORS.brass;
  title.lineLimit = 1;
  header.addSpacer();

  if (offline) {
    var off = header.addText('sin conexión');
    off.font = FONTS.small;
    off.textColor = COLORS.brassSoft;
  } else if (isNew) {
    // El sello de latón de la app: mismo degradado que .metallic-hardware.
    var badge = header.addStack();
    var metal = new LinearGradient();
    metal.colors = [new Color('#e6c27a'), new Color('#d4af37'), new Color('#8a6327')];
    metal.locations = [0, 0.5, 1];
    metal.startPoint = new Point(0, 0);
    metal.endPoint = new Point(1, 1);
    badge.backgroundGradient = metal;
    badge.cornerRadius = 2;
    badge.setPadding(2, 6, 2, 6);
    var badgeText = badge.addText('NUEVA');
    badgeText.font = FONTS.caps;
    badgeText.textColor = COLORS.ink;
  }

  // Filete de latón bajo la cabecera.
  w.addSpacer(small ? 6 : 8);
  var rule = w.addStack();
  rule.size = new Size(0, 1);
  rule.backgroundColor = COLORS.brassLine;
  rule.addSpacer();
  w.addSpacer(small ? 8 : 10);

  // La nota, en papel crema con canto de latón.
  var paper = w.addStack();
  paper.layoutVertically();
  paper.backgroundColor = COLORS.paper;
  paper.cornerRadius = 2;
  paper.borderColor = COLORS.paperEdge;
  paper.borderWidth = 1;
  paper.setPadding(small ? 8 : 10, small ? 10 : 14, small ? 8 : 10, small ? 10 : 14);

  if (!note) {
    addRow(paper, from ? from + ' todavía no te ha dejado notas.' : 'Todavía no hay notas.',
      FONTS.body(size.body), COLORS.ink, 3);
    paper.addSpacer();
    addRow(paper, from ? 'Toca para escribirle tú' : 'Toca para escribir la primera', FONTS.small, COLORS.inkSoft, 1);
    return;
  }

  if (!from) {
    // Sin nombre sale la última de cualquiera, también las propias: se avisa.
    addRow(paper, 'Escribe en Parameter el nombre de quien quieres leer', FONTS.small, COLORS.inkSoft, 2);
    paper.addSpacer(4);
  }

  addRow(paper, note.body, FONTS.body(size.body), COLORS.ink, size.lines);
  paper.addSpacer();

  var footer = paper.addStack();
  footer.bottomAlignContent();
  if (!small) {
    // Relativa y la actualiza iOS sola ("hace 5 min"), sin gastar refrescos.
    var when = footer.addDate(new Date(note.created_at));
    when.applyRelativeStyle();
    when.font = FONTS.small;
    when.textColor = COLORS.inkSoft;
  }
  footer.addSpacer();
  var sign = footer.addText('— ' + note.author);
  sign.font = FONTS.sign(size.sign);
  sign.textColor = COLORS.ink;
  sign.lineLimit = 1;
}

/** Texto a todo el ancho del papel (un stack sólo mide lo que su contenido). */
function addRow(parent, text, font, color, lines) {
  var row = parent.addStack();
  var t = row.addText(text);
  t.font = font;
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.8;
  row.addSpacer();
  return t;
}

// ── Pantalla de bloqueo: iOS los pinta monocromos ────────────────────────
function buildLockScreen() {
  if (family === 'accessoryInline') {
    w.addText(note ? '💌 ' + note.author + ': ' + note.body : '💌 ' + (from ? 'Sin notas de ' + from : 'Sin notas todavía'));
    return;
  }

  if (family === 'accessoryCircular') {
    w.addSpacer();
    var row = w.addStack();
    row.addSpacer();
    var heart = row.addImage(SFSymbol.named(isNew ? 'heart.fill' : 'heart').image);
    heart.imageSize = new Size(22, 22);
    heart.tintColor = Color.white();
    row.addSpacer();
    w.addSpacer();
    return;
  }

  // accessoryRectangular: alineado a la izquierda, como los widgets del sistema.
  w.setPadding(0, 0, 0, 0);
  var head = addRow(w, note ? 'NOTA DE ' + note.author.toUpperCase() : 'NOTAS', Font.boldSystemFont(11), Color.white(), 1);
  head.minimumScaleFactor = 1;
  var empty = from ? from + ' todavía no te ha dejado notas.' : 'Todavía no hay notas.';
  addRow(w, note ? note.body : empty, new Font('Georgia-Italic', 15), Color.white(), 2);
}
`;
