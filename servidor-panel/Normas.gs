/**
 * Panel DPMEI 7 · Normas: trae de InfoLEG el texto de los artículos que se citan en la Biblioteca.
 * Cada norma se lee entera una vez, se separa en artículos y se guarda en la carpeta "Normativa InfoLEG", junto a la planilla.
 * Se vuelve a leer a los 30 días. Si InfoLEG no responde, sirve la última copia, con su fecha.
 * Claves: L26061 (ley), D415/2006 (decreto) y las de NORMAS_FIJAS.
 */
var INFOLEG = 'https://servicios.infoleg.gob.ar/infolegInternet/', DIAS_NORMA = 30, LARGO_CACHE = 95000;
var NORMAS_FIJAS = { L26994: 235975, CPCCN: 16547, CP: 16546, CN: 804, L23849: 249, L23054: 28152, L26378: 141317, L26061: 110778, L27149: 248189, L24417: 93554, L26485: 152155, L26657: 175977, 'D415/2006': 115526 };

/** b: { normas: { L26061: ['3', '40'] } }. Devuelve los renglones de cada artículo; null si la norma no lo tiene. */
ACCIONES.normas = function (ctx, b) {
  exigir_(ctx, SECCION_BIB, 'Ver todo');
  var r = {}, pedidas = b.normas || {}, claves = Object.keys(pedidas);
  if (claves.length > 60) throw aviso_('Son demasiadas normas juntas.');
  claves.forEach(function (k) {
    if (!/^(L\d{3,5}|D\d{1,6}\/(19|20)\d\d|CPCCN|CP|CN)$/.test(k)) throw aviso_('Pedido desconocido.');
    var arts = (Array.isArray(pedidas[k]) ? pedidas[k] : []).map(texto_).filter(function (a) { return /^\d{1,4}( (bis|ter|quater|quinquies))?$/.test(a); }).slice(0, 300);
    try { r[k] = articulosNorma_(k, arts); } catch (e) { console.warn('Norma ' + k + ': ' + e.message); r[k] = { error: true }; }
  });
  return { normas: r };
};

function articulosNorma_(k, arts) {
  var cache = CacheService.getScriptCache(), pre = 'norma:' + k + ':', c = cache.getAll(arts.concat(['']).map(function (a) { return pre + a; }));
  var cab = c[pre] && JSON.parse(c[pre]);
  if (cab && (cab.falta || arts.every(function (a) { return c[pre + a]; }))) { cab.arts = {}; if (!cab.falta) arts.forEach(function (a) { cab.arts[a] = JSON.parse(c[pre + a]); }); return cab; }
  var n = norma_(k); cab = n ? { leida: n.leida, enlace: n.enlace } : { falta: true };
  var guardar = {}; guardar[pre] = JSON.stringify(cab); cab.arts = {};
  if (n) arts.forEach(function (a) { cab.arts[a] = n.arts[a] || null; var t = JSON.stringify(cab.arts[a]); if (t.length < LARGO_CACHE / 3) guardar[pre + a] = t; });
  cache.putAll(guardar, 21600);
  return cab;
}

/** La norma completa: la copia guardada si es reciente; si no, la de InfoLEG. null si InfoLEG no la tiene. */
function norma_(k) {
  var carpeta = carpetaNormas_(), nombre = k.replace('/', '-') + '.json', it = carpeta.getFilesByName(nombre), archivo = it.hasNext() ? it.next() : null, copia = null;
  if (archivo) { try { copia = JSON.parse(archivo.getBlob().getDataAsString('UTF-8')); } catch (e) { copia = null; } }
  var hoy = hoyBib_();
  if (copia && Date.parse(hoy) - Date.parse(copia.leida) < DIAS_NORMA * 86400000) return copia;
  var n;
  try { n = bajarNorma_(k); } catch (e) { if (copia) return copia; throw e; }
  if (!n) return copia;
  n.leida = hoy;
  if (archivo) archivo.setContent(JSON.stringify(n)); else carpeta.createFile(nombre, JSON.stringify(n), 'application/json');
  return n;
}
function carpetaNormas_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('normasId');
  if (id) return DriveApp.getFolderById(id);
  var c = DriveApp.getFileById(bibId_()).getParents().next().createFolder('Normativa InfoLEG');
  pr.setProperty('normasId', c.getId());
  return c;
}

function bajarNorma_(k) {
  var id = NORMAS_FIJAS[k] || buscarNorma_(k); if (!id) return null;
  var desde = Math.floor(id / 5000) * 5000, base = INFOLEG + 'anexos/' + desde + '-' + (desde + 4999) + '/' + id + '/', archivos = ['texact.htm', 'norma.htm'];
  for (var i = 0; i < archivos.length; i++) {
    var h = leerInfoleg_(base + archivos[i]); if (!h) continue;
    var arts = separarArticulos_(renglonesHtml_(h));
    if (Object.keys(arts).length) return { enlace: base + archivos[i], arts: arts };
  }
  return null;
}
/** El texto de una página de InfoLEG; vacío si esa página no existe. Un error del sitio se avisa, para no confundirlo con "no está". */
function leerInfoleg_(url, datos) {
  var r = UrlFetchApp.fetch(url, datos ? { method: 'post', payload: datos, muteHttpExceptions: true } : { muteHttpExceptions: true }), c = r.getResponseCode();
  if (c === 404) return '';
  if (c !== 200) throw new Error('InfoLEG respondió ' + c + '.');
  var h = r.getContentText('windows-1252');
  return /No se pudo acceder al archivo solicitado/.test(h) ? '' : h;
}
function buscarNorma_(k) {
  var m = k.match(/^([LD])(\d+)(?:\/(\d+))?$/); if (!m) return 0;
  var h = leerInfoleg_(INFOLEG + 'buscarNormas.do', { tipoNorma: m[1] === 'L' ? '1' : '2', numero: m[2], anioSancion: m[3] || '', texto: '', dependencia: '', diaPubDesde: '', mesPubDesde: '0', anioPubDesde: '', diaPubHasta: '', mesPubHasta: '0', anioPubHasta: '' });
  var x = h.match(/verNorma\.do[^"']*?id=(\d+)/); return x ? +x[1] : 0;
}

var ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü', ordm: 'º', ordf: 'ª', deg: '°', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…', iexcl: '¡', iquest: '¿', middot: '·', sect: '§' };
function renglonesHtml_(h) {
  return h.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|title)\b[\s\S]*?<\/\1>/gi, '').replace(/\s+/g, ' ')
    .replace(/<br\s*\/?>|<\/?(p|div|tr|h\d|li|blockquote|table|ul|ol)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&(#x?[\da-f]+|\w+);/gi, function (t, e) { return e[0] === '#' ? String.fromCharCode(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENTIDADES[e] || t; })
    .split('\n').map(function (x) { return x.replace(/[\s\u00a0]+/g, ' ').trim(); }).filter(Boolean);
}
var EMPIEZA_ART = /^["“'‘]?\s*ART(?:[IÍ]CULO|\.)?\s*(\d+)\s*[°ºª]?\s*(bis|ter|qu[aá]ter|quinquies)?(?![\wáéíóú\/])/i;
/**
 * Separa los renglones en artículos. Una ley que aprueba un código o un tratado tiene dos numeraciones
 * (la de la ley y la de lo aprobado): vale la más larga. De un número repetido, vale el primero.
 */
function separarArticulos_(l) {
  var fin = -1, tramos = [{}], a = null, solo = /^(LIBRO|T[IÍ]TULO|CAP[IÍ]TULO|SECCI[OÓ]N|PAR[AÁ]GRAFO|ANEXO|PARTE|DISPOSICION(ES)? )/;
  l.forEach(function (x, i) { if (fin < 0 && i > l.length / 3 && /^\W*antecedentes normativos\W*$/i.test(x)) fin = i; });
  (fin < 0 ? l : l.slice(0, fin)).forEach(function (x) {
    var m = x.match(EMPIEZA_ART), t = tramos[tramos.length - 1];
    if (m) {
      var n = +m[1] + (m[2] ? ' ' + m[2].toLowerCase().replace('á', 'a') : '');
      if (n === '1' && Object.keys(t).length) { t = {}; tramos.push(t); }
      a = t[n] ? null : (t[n] = [x]);
    } else if (solo.test(x) || /^(Libro|T[ií]tulo|Cap[ií]tulo|Secci[oó]n) [IVXLC\d]+\b/.test(x)) a = null;
    else if (a) a.push(x);
  });
  var r = tramos.reduce(function (m, t) { return Object.keys(t).length > Object.keys(m).length ? t : m; });
  Object.keys(r).forEach(function (n) { // un subtítulo suelto al final es del artículo que sigue
    while (r[n].length > 1) { var u = r[n][r[n].length - 1]; if (/[a-záéíóúñ]/.test(u) || !/[A-ZÁÉÍÓÚÑ]{3}/.test(u)) break; r[n].pop(); }
  });
  return r;
}
