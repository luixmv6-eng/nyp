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
 */
export const WIDGET_SOURCE = String.raw`
var COLORS = {
  leather: new Color('#14110f'),
  leatherLight: new Color('#2a211b'),
  paper: new Color('#e8dfcc'),
  ink: new Color('#2b2622'),
  inkSoft: new Color('#2b2622', 0.55),
  brass: new Color('#e1c297'),
  brassSoft: new Color('#e1c297', 0.55),
};

var FONTS = {
  label: new Font('Georgia-Bold', 10),
  body: function (size) { return new Font('Georgia-Italic', size); },
  sign: function (size) { return new Font('Georgia-BoldItalic', size); },
  small: new Font('Georgia-Italic', 10),
};

// El nombre de quien tiene el widget, escrito en "Parameter". Con él se
// enseña la última nota de la OTRA persona, no la propia.
var me = (args.widgetParameter || '').trim();
var family = config.widgetFamily || 'medium';
var DAY = 24 * 60 * 60 * 1000;

var fm = FileManager.local();
var cachePath = fm.joinPath(fm.documentsDirectory(), 'arbol-ultima-nota.json');

async function fetchNote() {
  var url = CONFIG.supabaseUrl +
    '/rest/v1/notes?select=id,body,author,created_at' +
    '&deleted_at=is.null&order=created_at.desc&limit=1';
  if (me) url += '&author=neq.' + encodeURIComponent(me);

  var req = new Request(url);
  req.headers = { apikey: CONFIG.anonKey, Authorization: 'Bearer ' + CONFIG.anonKey };
  req.timeoutInterval = 10;
  var rows = await req.loadJSON();
  if (!Array.isArray(rows)) throw new Error('Respuesta inesperada de Supabase');
  return rows[0] || null;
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
  buildHomeScreen();
}

if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentMedium();
}
Script.complete();

// ── Pantalla de inicio: la nota sobre papel, encima del cuero ────────────
function buildHomeScreen() {
  var sizes = {
    small: { body: 13, sign: 11, lines: 5 },
    medium: { body: 15, sign: 12, lines: 4 },
    large: { body: 19, sign: 14, lines: 12 },
    extraLarge: { body: 19, sign: 14, lines: 12 },
  };
  var size = sizes[family] || sizes.medium;

  var bg = new LinearGradient();
  bg.colors = [COLORS.leatherLight, COLORS.leather];
  bg.locations = [0, 1];
  w.backgroundGradient = bg;
  w.setPadding(12, 12, 12, 12);

  var header = w.addStack();
  header.centerAlignContent();
  var title = header.addText(family === 'small' ? 'NOTAS' : 'NUESTRO ÁRBOL · NOTAS');
  title.font = FONTS.label;
  title.textColor = COLORS.brass;
  header.addSpacer();

  if (offline) {
    var off = header.addText('sin conexión');
    off.font = FONTS.small;
    off.textColor = COLORS.brassSoft;
  } else if (isNew) {
    var badge = header.addStack();
    badge.backgroundColor = COLORS.brass;
    badge.cornerRadius = 4;
    badge.setPadding(1, 5, 1, 5);
    var badgeText = badge.addText('NUEVA');
    badgeText.font = Font.boldSystemFont(8);
    badgeText.textColor = COLORS.leather;
  }

  w.addSpacer(8);

  var paper = w.addStack();
  paper.layoutVertically();
  paper.backgroundColor = COLORS.paper;
  paper.cornerRadius = 4;
  paper.setPadding(10, 12, 10, 12);

  if (!note) {
    addRow(paper, 'Todavía no hay notas.', FONTS.body(size.body), COLORS.ink, 3);
    paper.addSpacer();
    addRow(paper, 'Toca para escribir la primera', FONTS.small, COLORS.inkSoft, 1);
    return;
  }

  addRow(paper, note.body, FONTS.body(size.body), COLORS.ink, size.lines);
  paper.addSpacer();

  var footer = paper.addStack();
  footer.bottomAlignContent();
  if (family !== 'small') {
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
    w.addText(note ? '💌 ' + note.author + ': ' + note.body : '💌 Sin notas todavía');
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

  // accessoryRectangular
  var head = w.addText(note ? 'NOTA DE ' + note.author.toUpperCase() : 'NOTAS');
  head.font = Font.boldSystemFont(10);
  head.lineLimit = 1;
  var body = w.addText(note ? note.body : 'Todavía no hay notas.');
  body.font = Font.italicSystemFont(13);
  body.lineLimit = 2;
}
`;
