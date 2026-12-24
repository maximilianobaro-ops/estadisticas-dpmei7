/**
 * Panel DPMEI 7 · Biblioteca: modelos para los dictámenes y fallos o doctrina para citar.
 * Los textos están en una planilla privada (propiedad de script bibliotecaId), nunca en este repositorio.
 * Con "Ver todo" se busca, se copia y se propone. Con "Ver y editar", además se aprueba, se corrige y se archiva.
 * En el texto de un modelo, [[F001]] es el lugar donde va el párrafo de ese fallo y {fojas}, un dato para completar.
 */
var SECCION_BIB = 'Biblioteca', ESTADOS_BIB = ['Propuesto', 'Aprobado', 'Archivado'];
var HOJAS_BIB = {
  modelos: { hoja: 'Modelos', letra: 'M', nombre: 'Modelo', falta: 'el modelo',
    cols: ['ID', 'Título', 'Rama', 'Categoría', 'Atajo', 'Texto', 'Nota al pie', 'Estado', 'Propuso', 'Propuesto el', 'Aprobó', 'Aprobado el'],
    edita: ['Título', 'Rama', 'Categoría', 'Atajo', 'Texto', 'Nota al pie'], pide: ['Título', 'Categoría', 'Texto'] },
  fallos: { hoja: 'Fallos', letra: 'F', nombre: 'Fallo o doctrina', falta: 'la ficha',
    cols: ['ID', 'Tipo', 'Título', 'Tribunal o autor', 'Fecha', 'Cita', 'Temas', 'Qué dice', 'Párrafo para citar', 'Enlace', 'Verificó', 'Verificado el', 'Estado', 'Propuso', 'Propuesto el', 'Aprobó', 'Aprobado el', 'Archivo'],
    edita: ['Tipo', 'Título', 'Tribunal o autor', 'Fecha', 'Cita', 'Temas', 'Qué dice', 'Párrafo para citar', 'Enlace'], pide: ['Tipo', 'Título', 'Párrafo para citar'] }
};
var FECHAS_BIB = ['Propuesto el', 'Aprobado el', 'Verificado el'], TOPES_BIB = { 'Texto': 30000, 'Párrafo para citar': 15000, 'Nota al pie': 3000, 'Qué dice': 1500, 'Enlace': 1000 };

ACCIONES.biblioteca = function (ctx) { exigir_(ctx, SECCION_BIB, 'Ver todo'); return verBiblioteca_(ctx); };
ACCIONES.bibliotecaGuardar = function (ctx, b) { return cambiarBiblioteca_(ctx, b, guardarBiblioteca_); };
ACCIONES.bibliotecaEstado = function (ctx, b) { return cambiarBiblioteca_(ctx, b, estadoBiblioteca_); };
ACCIONES.bibliotecaVerificar = function (ctx, b) { return cambiarBiblioteca_(ctx, b, verificarBiblioteca_); };
ACCIONES.bibliotecaArchivo = function (ctx, b) { b.hoja = 'fallos'; return cambiarBiblioteca_(ctx, b, archivoBiblioteca_); };
ACCIONES.bibliotecaAbrir = abrirArchivoBib_;

function bibId_() {
  var id = PropertiesService.getScriptProperties().getProperty('bibliotecaId');
  if (!id) throw aviso_('Todavía no está conectada la planilla de la Biblioteca.');
  return id;
}
function revisaBib_(ctx) { return ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_BIB && s.nivel === 'Ver y editar'; }); }
function quienBib_(ctx) { return ctx.persona.Alias || ctx.persona.Nombres; }
function columnaBib_(i) { return String.fromCharCode(65 + i); }

function leerBiblioteca_() {
  var claves = Object.keys(HOJAS_BIB);
  var r = Sheets.Spreadsheets.Values.batchGet(bibId_(), { ranges: claves.map(function (k) { return "'" + HOJAS_BIB[k].hoja + "'!A1:" + columnaBib_(HOJAS_BIB[k].cols.length - 1); }), valueRenderOption: 'UNFORMATTED_VALUE' }).valueRanges, d = {};
  claves.forEach(function (k, n) {
    var h = HOJAS_BIB[k], v = r[n].values || [], cab = (v[0] || []).map(texto_);
    h.cols.forEach(function (c, i) { if (cab[i] !== c) throw new Error('La hoja ' + h.hoja + ' tiene cambiada la columna "' + c + '".'); });
    d[k] = v.slice(1).map(function (f, i) {
      var o = { fila: i + 2 };
      h.cols.forEach(function (c, j) { o[c] = FECHAS_BIB.indexOf(c) >= 0 ? (f[j] ? iso_(f[j]) : '') : c === 'Fecha' && typeof f[j] === 'number' && f[j] > 3000 ? iso_(f[j]).split('-').reverse().join('/') : texto_(f[j]).replace(/\r/g, ''); });
      return o;
    }).filter(function (o) { return o.ID; });
  });
  return d;
}
/** Lo aprobado lo ven todos. Lo propuesto, quien lo propuso y quienes revisan. Lo archivado, solo quienes revisan. */
function verBiblioteca_(ctx) {
  var d = leerBiblioteca_(), revisa = revisaBib_(ctx), yo = quienBib_(ctx), r = { revisa: revisa, yo: yo };
  Object.keys(d).forEach(function (k) {
    r[k] = d[k].filter(function (o) { return laVeBib_(o, revisa, yo); }).map(function (o) { delete o.fila; if (o.Archivo) o.Archivo = nombreArchivoBib_(o); return o; });
  });
  return r;
}
function laVeBib_(o, revisa, yo) { return revisa || o.Estado === 'Aprobado' || o.Estado === 'Propuesto' && o.Propuso === yo; }
/** Cuántas propuestas esperan revisión, para la alerta del menú. */
function pendientesBib_(ctx) {
  if (!revisaBib_(ctx) || !PropertiesService.getScriptProperties().getProperty('bibliotecaId')) return 0;
  return Object.keys(HOJAS_BIB).reduce(function (n, k) {
    var h = HOJAS_BIB[k], l = columnaBib_(h.cols.indexOf('Estado'));
    return n + (Sheets.Spreadsheets.Values.get(bibId_(), "'" + h.hoja + "'!" + l + '2:' + l).values || []).filter(function (f) { return texto_(f[0]) === 'Propuesto'; }).length;
  }, 0);
}

function cambiarBiblioteca_(ctx, b, fn) {
  exigir_(ctx, SECCION_BIB, 'Ver todo');
  var h = Object.prototype.hasOwnProperty.call(HOJAS_BIB, b.hoja) && HOJAS_BIB[b.hoja]; if (!h) throw aviso_('Pedido desconocido.');
  return conCandado_(function () {
    var c = identificar_(ctx.correo); exigir_(c, SECCION_BIB, 'Ver todo');
    var d = leerBiblioteca_(), o = b.id ? d[b.hoja].filter(function (x) { return x.ID === b.id; })[0] : null;
    if (b.id && !o) throw aviso_('Ya no está ' + h.falta + '. Actualizá la página.', { conflicto: true });
    var id = fn(c, b, h, d, o), r = verBiblioteca_(c); r.id = id;
    return r;
  });
}
function filaBib_(h, o) { return h.cols.map(function (c) { return FECHAS_BIB.indexOf(c) >= 0 ? (o[c] ? Date.parse(o[c] + 'T00:00:00Z') / 86400000 + 25569 : '') : o[c] || ''; }); }
function hoyBib_() { return Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd'); }
function escribirBib_(h, o) { Sheets.Spreadsheets.Values.update({ values: [filaBib_(h, o)] }, bibId_(), "'" + h.hoja + "'!A" + o.fila, { valueInputOption: 'RAW' }); }
function seLlamaBib_(h, o) { return h.nombre + ' ' + o.ID + ' · ' + o['Título'].slice(0, 80); }

/** b: { hoja, id (vacío = nuevo), antes, datos }. Quien no revisa solo puede proponer y corregir lo suyo mientras no se aprobó. */
function guardarBiblioteca_(ctx, b, h, d, o) {
  var revisa = revisaBib_(ctx), yo = quienBib_(ctx), x = {}, antes = b.antes || {}, nuevo = !o;
  if (o && !revisa && !(o.Estado === 'Propuesto' && o.Propuso === yo)) throw aviso_('Solo un Secretario o la Defensora puede cambiar lo que ya está aprobado.');
  h.edita.forEach(function (c) {
    x[c] = texto_((b.datos || {})[c]).replace(/\r/g, '');
    if (x[c].length > (TOPES_BIB[c] || 300)) throw aviso_('Es demasiado largo: ' + c + '.');
    if (o && antes[c] !== undefined && texto_(antes[c]) !== o[c]) throw aviso_('Otra persona lo cambió mientras lo editabas. Se actualizó: revisalo y volvé a guardar.', { conflicto: true });
  });
  h.pide.forEach(function (c) { if (!x[c]) throw aviso_('Falta completar: ' + c + '.'); });
  if (b.hoja === 'modelos') {
    (x.Texto.match(/\[\[F\d+\]\]/g) || []).forEach(function (t) { if (!d.fallos.some(function (f) { return '[[' + f.ID + ']]' === t; })) throw aviso_('El texto nombra una cita que no existe: ' + t + '.'); });
    if (x.Atajo && d.modelos.some(function (y) { return y !== o && y.Estado !== 'Archivado' && y.Atajo.toLowerCase() === x.Atajo.toLowerCase(); })) throw aviso_('Ya hay otro modelo con el atajo ' + x.Atajo + '.');
  } else {
    if (['Jurisprudencia', 'Doctrina'].indexOf(x.Tipo) < 0) throw aviso_('Elegí si es jurisprudencia o doctrina.');
    if (x.Enlace && !/^https?:\/\/\S+$/i.test(x.Enlace)) throw aviso_('El enlace tiene que empezar con https://');
  }
  if (nuevo) {
    var pr = PropertiesService.getScriptProperties(), clave = 'ultimo' + h.hoja;
    var n = d[b.hoja].reduce(function (m, y) { return Math.max(m, parseInt(y.ID.slice(1), 10) || 0); }, +pr.getProperty(clave) || 0) + 1;
    pr.setProperty(clave, String(n));
    o = { ID: h.letra + ('00' + n).slice(-Math.max(3, String(n).length)), Estado: revisa ? 'Aprobado' : 'Propuesto', Propuso: yo, 'Propuesto el': hoyBib_() };
    if (revisa) { o['Aprobó'] = yo; o['Aprobado el'] = hoyBib_(); }
  }
  var cambio = h.edita.filter(function (c) { return x[c] !== (o[c] || ''); });
  if (!cambio.length) return o.ID;
  // La verificación vale para lo que se leyó: si cambia la cita o el párrafo, hay que volver a verificar.
  if (b.hoja === 'fallos' && o['Verificó'] && ['Título', 'Tribunal o autor', 'Fecha', 'Cita', 'Párrafo para citar'].some(function (c) { return cambio.indexOf(c) >= 0; })) { o['Verificó'] = ''; o['Verificado el'] = ''; }
  var previo = cambio.map(function (c) { return c + ': ' + (o[c] || ''); }).join('\n');
  h.edita.forEach(function (c) { o[c] = x[c]; });
  if (nuevo) Sheets.Spreadsheets.Values.append({ values: [filaBib_(h, o)] }, bibId_(), "'" + h.hoja + "'!A1:" + columnaBib_(h.cols.length - 1) + '1', { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' });
  else escribirBib_(h, o);
  registrar_(ctx, [[nuevo ? (revisa ? 'Biblioteca: agregó' : 'Biblioteca: propuso') : 'Biblioteca: editó', seLlamaBib_(h, o), nuevo ? '' : previo.slice(0, 20000), nuevo ? '' : cambio.join(', ')]]);
  return o.ID;
}
/** b: { hoja, id, estado }. Quien propuso puede retirar su propuesta. */
function estadoBiblioteca_(ctx, b, h, d, o) {
  if (!o || ESTADOS_BIB.indexOf(b.estado) < 0) throw aviso_('Pedido desconocido.');
  var yo = quienBib_(ctx), previo = o.Estado, retira = b.estado === 'Archivado' && previo === 'Propuesto' && o.Propuso === yo;
  if (!revisaBib_(ctx) && !retira) throw aviso_('Solo un Secretario o la Defensora puede aprobar o archivar.');
  if (b.antes && b.antes !== previo) throw aviso_('Otra persona ya lo cambió: está ' + previo.toLowerCase() + '.', { conflicto: true });
  if (previo === b.estado) return o.ID;
  o.Estado = b.estado;
  if (b.estado === 'Aprobado') { o['Aprobó'] = yo; o['Aprobado el'] = hoyBib_(); }
  escribirBib_(h, o);
  registrar_(ctx, [['Biblioteca: ' + { Aprobado: 'aprobó', Archivado: retira ? 'retiró' : 'archivó', Propuesto: 'volvió a propuesto' }[b.estado], seLlamaBib_(h, o), previo, b.estado]]);
  return o.ID;
}
/** b: { hoja: 'fallos', id, si }. Deja asentado quién controló la cita contra el original. */
function verificarBiblioteca_(ctx, b, h, d, o) {
  if (!o || b.hoja !== 'fallos') throw aviso_('Pedido desconocido.');
  if (!revisaBib_(ctx)) throw aviso_('Solo un Secretario o la Defensora puede dar por verificada una cita.');
  var previo = o['Verificó'];
  o['Verificó'] = b.si ? quienBib_(ctx) : ''; o['Verificado el'] = b.si ? hoyBib_() : '';
  escribirBib_(h, o);
  registrar_(ctx, [['Biblioteca: ' + (b.si ? 'verificó' : 'quitó la verificación'), seLlamaBib_(h, o), previo, o['Verificó']]]);
  return o.ID;
}

/* ----- El fallo completo: un PDF o Word en la carpeta "Fallos completos", al lado de la planilla. En la hoja queda "id|nombre". ----- */
var TIPOS_BIB = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', odt: 'application/vnd.oasis.opendocument.text' };
function tipoBib_(nombre) { return TIPOS_BIB[((nombre.match(/\.(\w+)$/) || [])[1] || '').toLowerCase()]; }
function nombreArchivoBib_(o) { return o.Archivo.split('|').slice(1).join('|'); }
function carpetaFallos_() {
  var padre = DriveApp.getFileById(bibId_()).getParents().next(), it = padre.getFoldersByName('Fallos completos');
  return it.hasNext() ? it.next() : padre.createFolder('Fallos completos');
}
/** b: { id, nombre, datos (base64) }, o { id, quitar: true }. Al cambiarlo o quitarlo, el archivo anterior va a la papelera de Drive. */
function archivoBiblioteca_(ctx, b, h, d, o) {
  if (!o) throw aviso_('Pedido desconocido.');
  if (!revisaBib_(ctx) && !(o.Estado === 'Propuesto' && o.Propuso === quienBib_(ctx))) throw aviso_('Solo un Secretario o la Defensora puede cambiar lo que ya está aprobado.');
  var previo = o.Archivo, nombre = texto_(b.nombre).replace(/[\n|\/\\]/g, ' ').slice(-150);
  if (b.quitar) { if (!previo) return o.ID; o.Archivo = ''; }
  else {
    var tipo = tipoBib_(nombre), bytes;
    if (!tipo) throw aviso_('Solo se guardan archivos PDF o Word.');
    try { bytes = Utilities.base64Decode(texto_(b.datos)); } catch (e) { throw aviso_('El archivo llegó dañado. Probá de nuevo.'); }
    if (!bytes.length) throw aviso_('El archivo llegó vacío.');
    o.Archivo = carpetaFallos_().createFile(Utilities.newBlob(bytes, tipo, o.ID + ' · ' + nombre)).getId() + '|' + nombre;
  }
  escribirBib_(h, o);
  if (previo) try { DriveApp.getFileById(previo.split('|')[0]).setTrashed(true); } catch (e) { console.warn('No se pudo enviar a la papelera el archivo anterior de ' + o.ID + ': ' + e.message); }
  registrar_(ctx, [['Biblioteca: ' + (b.quitar ? 'quitó el texto completo' : 'adjuntó el texto completo'), seLlamaBib_(h, o), previo.split('|').slice(1).join('|'), b.quitar ? '' : nombre]]);
  return o.ID;
}
/** b: { id }. El archivo viaja por el panel: así lo abre cualquiera con permiso, sin compartir la carpeta de Drive. */
function abrirArchivoBib_(ctx, b) {
  exigir_(ctx, SECCION_BIB, 'Ver todo');
  var o = leerBiblioteca_().fallos.filter(function (x) { return x.ID === b.id && laVeBib_(x, revisaBib_(ctx), quienBib_(ctx)); })[0];
  if (!o || !o.Archivo) throw aviso_('Esa ficha no tiene un archivo guardado.');
  var nombre = nombreArchivoBib_(o), blob;
  try { var f = DriveApp.getFileById(o.Archivo.split('|')[0]); if (f.isTrashed()) throw new Error('en la papelera'); blob = f.getBlob(); } catch (e) { throw aviso_('No se encontró el archivo en Drive.'); }
  return { nombre: nombre, tipo: tipoBib_(nombre) || 'application/octet-stream', datos: Utilities.base64Encode(blob.getBytes()) };
}
