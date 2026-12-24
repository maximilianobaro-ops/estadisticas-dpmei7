/**
 * Panel DPMEI 7 · Dictamen. Botón "Dictamen" de Despacho: arma el Word con el encabezado y el cierre ya completados.
 * Solo lee la planilla de Ingresos y Egresos. La plantilla (con membrete y firma) está en Drive, nunca en el repositorio:
 * la hoja "Dictamen" del Padrón dice cuál es (fila "Plantilla") y cómo se encabeza en cada juzgado.
 */

ACCIONES.dictamen = function (ctx, b) { exigir_(ctx, 'Despacho', 'Lo propio'); return crearDictamen_(ctx, b); };

var TIPO_WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
var MESES_DIC = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Cómo se anota el juzgado en la planilla: "83" es civil; "T73", del trabajo; "C58", comercial; "CC3", civil y comercial federal. */
var FUEROS_DIC = [[/^(\d+)$/, 'CIV', 'JUZGADO CIVIL '], [/^t\s*(\d+)$/i, 'CNT', 'JUZGADO DEL TRABAJO '], [/^c(?:om)?\s*(\d+)$/i, 'COM', 'JUZGADO COMERCIAL '], [/^cc[f]?\s*(\d+)$/i, 'CCF', 'JUZGADO CIVIL Y COMERCIAL FEDERAL ']];

/** b: { fila, clave }. De lo que despacha cada uno o, si ve todo Despacho, de cualquiera; las iniciales son de quien lo crea. Devuelve { nombre, tipo, datos (base64), avisos }. */
function crearDictamen_(ctx, b) {
  var id = ingresosId_(), f = buscarFila_(id, Math.floor(+b.fila) || 0, String(b.clave || '')).f;
  if (!dictaminable_(ctx, f)) throw aviso_(sinEnviar_(f) ? 'Ese expediente no está a tu nombre.' : 'Ese expediente ya se pasó a la firma.', { conflicto: true });
  var hoja = Sheets.Spreadsheets.Values.get(padronId_(), "'Dictamen'!A2:B").values || [], avisos = [];
  function dato(k) { return texto_((hoja.filter(function (x) { return texto_(x[0]).toUpperCase() === k.toUpperCase(); })[0] || [])[1]); }
  var car = caratulaEntera_(id, f[2], limpiarCaratula_(f[3])), d = datosDictamen_(f[1], f[2], car, new Date());
  if (cortada_(car)) avisos.push('la carátula está cortada en la planilla: completala en el Word');
  var trato = dato(texto_(f[1])).replace(/:$/, '');
  if (!trato) { trato = 'Señor/a Juez/a'; avisos.push('revisá el encabezado "Señor/a Juez/a"'); }
  if (!ctx.persona.Iniciales) avisos.push('no tenés cargadas tus iniciales');
  var plantilla = dato('Plantilla'), blob;
  try { var a = DriveApp.getFileById(plantilla); if (a.isTrashed()) throw new Error('en la papelera'); blob = a.getBlob(); }
  catch (e) { console.error('Plantilla de dictamen: ' + e.message); throw aviso_('No se encontró la plantilla del dictamen en Drive.'); }
  var valores = { AUTOS: d.autos, EXPTE: d.expte, JUZGADO: d.juzgado, TRATAMIENTO: trato, FECHA: d.fecha, INICIALES: ctx.persona.Iniciales || '' };
  return { nombre: d.nombre, tipo: TIPO_WORD, datos: Utilities.base64Encode(completarWord_(blob, valores).getBytes()), avisos: avisos };
}
/** Reemplaza {{AUTOS}} y los demás en el texto del Word. Todo lo demás (membrete, firma, márgenes) queda como en la plantilla. */
function completarWord_(blob, valores) {
  var hecho = false, partes = Utilities.unzip(blob.setContentType('application/zip')).map(function (p) {
    if (p.getName() !== 'word/document.xml') return p;
    var x = p.getDataAsString('UTF-8');
    Object.keys(valores).forEach(function (k) {
      if (x.indexOf('{{' + k + '}}') < 0) throw aviso_('A la plantilla del dictamen le falta {{' + k + '}}, o quedó escrito con dos formatos distintos.');
      x = x.split('{{' + k + '}}').join(xml_(valores[k]));
    });
    hecho = true;
    return Utilities.newBlob(x, 'application/xml', 'word/document.xml');
  });
  if (!hecho) throw aviso_('La plantilla del dictamen no es un Word válido.');
  return Utilities.zip(partes, 'dictamen.docx').setContentType(TIPO_WORD);
}
function xml_(t) { return texto_(t).replace(/[\u0000-\u001f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function limpiarCaratula_(c) { return texto_(c).replace(/\s+/g, ' ').replace(/^urgente\s*[:.\-]*\s*/i, ''); }
/** El PJN corta las carátulas largas y las termina en puntos suspensivos; a veces alguien agregó una letra después. */
function cortada_(c) { return /(\.\.\.|…)\s*\w?$/.test(c); }
function claveNro_(n) { var m = texto_(n).replace(/\s+/g, '').match(/^0*(\d+)\/(\d+)(.*)$/); return m ? m[1] + '/' + (m[2].length === 2 ? (+m[2] > 50 ? '19' : '20') + m[2] : m[2]) + m[3].toUpperCase() : ''; }
/** Si está cortada, busca otro ingreso del mismo expediente donde figure entera. */
function caratulaEntera_(id, nro, car) {
  if (!cortada_(car)) return car;
  var clave = claveNro_(nro), inicio = car.replace(/(\.\.\.|…)\s*\w?$/, '').toUpperCase().replace(/[^A-ZÑÁÉÍÓÚÜ0-9]/g, '');
  if (!clave || !inicio) return car;
  var l = leerIngresos_(id, 'D2:E').filter(function (x) { return claveNro_(x[0]) === clave; }).map(function (x) { return limpiarCaratula_(x[1]); })
    .filter(function (c) { return !cortada_(c) && c.toUpperCase().replace(/[^A-ZÑÁÉÍÓÚÜ0-9]/g, '').indexOf(inicio) === 0; });
  return l.length ? l[l.length - 1] : car;
}
/** Los textos del encabezado y el nombre del archivo, con la forma que usa la oficina: "CIV 012345_2026 - 24.12.2026 - PEREZ C GOMEZ S ALIMENTOS.docx". */
function datosDictamen_(juz, nro, car, ahora) {
  juz = texto_(juz);
  var h = Utilities.formatDate(ahora, 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd').split('-'), fuero = '', juzgado = 'JUZGADO ' + juz.toUpperCase();
  FUEROS_DIC.some(function (x) { var m = juz.match(x[0]); if (m) { fuero = x[1] + ' '; juzgado = x[2] + (+m[1]); } return !!m; });
  var n = texto_(nro).replace(/\s*\/\s*/g, '/').match(/^(\d+)(\/.*)$/), numero = n ? ('000000' + (+n[1])).slice(-Math.max(6, String(+n[1]).length)) + n[2] : texto_(nro);
  var autos = car.replace(/\s*\.$/, '').toUpperCase();
  return {
    autos: autos, expte: fuero + numero, juzgado: juzgado, fecha: (+h[2]) + ' de ' + MESES_DIC[h[1] - 1] + ' de ' + h[0],
    nombre: archivo_(fuero + numero) + ' - ' + h[2] + '.' + h[1] + '.' + h[0] + ' - ' + archivo_(corta_(autos)).slice(0, 110).trim() + '.docx'
  };
}
/** "PEREZ, ANA Y OTRO C/ GOMEZ, LUIS S/ALIMENTOS" queda "PEREZ C GOMEZ S ALIMENTOS". Los incidentes ("ACTOR: …") van completos. */
function corta_(a) {
  if (/ACTOR:|FALLIDO:/.test(a)) return a;
  var m = a.match(/^(.*?)(?:\s+C[\/.]\s*(.*?))?(?:\s+S\/\s*(.*))?$/);
  function ap(t) { return t.split(',')[0].replace(/\s+Y OTR[OA]S?$/, '').trim(); }
  return [ap(m[1]), m[2] && 'C ' + ap(m[2]), m[3] && 'S ' + m[3].trim()].filter(String).filter(Boolean).join(' ');
}
function archivo_(t) { return t.replace(/\//g, '_').replace(/[\\:*?"<>|“”\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/\.+$/, '').trim(); }
