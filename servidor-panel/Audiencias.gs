/**
 * Panel DPMEI 7 · Audiencias.
 * Ángela manda a la noche el mail "Audiencias del <día>". La página lo recibe de la extensión del webmail (o pegado a mano)
 * y acá se lee, se guarda en la planilla de audiencias y se propone quién va, según las reglas de la Defensoría.
 * Propiedades de script: "audienciasId", ID de esa planilla (hojas Audiencias, Correos y Visado); "audienciasDiaId", carpeta de Drive
 * de la Web de audiencias, donde se copia cada día; y "audienciasWeb", la dirección de esa web (opcional).
 */
var SECCION_AUD = 'Audiencias';
var COLS_AUD = ['ID', 'Fecha', 'Hora', 'Juzgado', 'Carátula', 'Expte.', 'Objeto', 'Modalidad', 'Despachante', 'ID asignado', 'Asignado', 'Ficha', 'Archivos', 'Conexión', 'Código', 'Teléfono', 'Observación', 'Va', 'A revisar', 'Estado', 'Correo', 'Original', 'Qué pasó', 'Resultado', 'Nueva audiencia', 'Cargó'];
var EDITA_AUD = ['Fecha', 'Hora', 'Juzgado', 'Carátula', 'Expte.', 'Objeto', 'Modalidad', 'Despachante', 'Ficha', 'Conexión', 'Código', 'Teléfono', 'Observación']; // lo que se corrige a mano y lo que trae el mail
var PASO_AUD = ['Se hizo', 'Pasó a otra fecha', 'No se hizo'], DE_AUD = 'aud:'; // DE_AUD + ID en Correo: la creó el resultado de esa audiencia
var MODALIDADES_AUD = ['Presencial', 'Virtual', 'Mixta', 'Entrevista'];
var NO_VAMOS = 'NO', TZ_AUD = 'America/Argentina/Buenos_Aires', DESDE_DEFENSORA = '09:30';
var PATRIMONIALES = [13, 17, 39, 44, 54, 58, 59, 60, 96, 97, 101, 107]; // si no alcanza la gente, primero se cubren las de familia

ACCIONES.audiencias = function (ctx, b) { exigir_(ctx, SECCION_AUD, 'Lo propio'); return verAudiencias_(ctx, b); };
ACCIONES.audienciasCorreo = function (ctx, b) { return editarAudiencias_(ctx, b, cargarCorreoAud_); };
ACCIONES.audienciasFicha = function (ctx, b) { return editarAudiencias_(ctx, b, subirFichaAud_); };
ACCIONES.audienciasAdjuntar = function (ctx, b) { return editarAudiencias_(ctx, b, adjuntarFichaAud_); };
ACCIONES.audienciasAsignar = function (ctx, b) { return editarAudiencias_(ctx, b, asignarAud_); };
ACCIONES.audienciasGuardar = function (ctx, b) { return editarAudiencias_(ctx, b, guardarAud_); };
ACCIONES.audienciasResultado = function (ctx, b) { return editarAudiencias_(ctx, b, resultadoAud_, 'Lo propio'); }; // qué puede tocar cada uno se controla adentro
ACCIONES.audienciasCopiar = function (ctx, b) { return editarAudiencias_(ctx, b, copiarDiaAud_); };

function editarAudiencias_(ctx, b, fn, nivel) {
  nivel = nivel || 'Ver y editar'; exigir_(ctx, SECCION_AUD, nivel);
  return conCandado_(function () {
    var c = identificar_(ctx.correo);
    exigir_(c, SECCION_AUD, nivel);
    var extra = fn(c, b) || {};
    if (b.breve) return extra; // al guardar muchas fichas seguidas no se relee todo cada vez: Google limita las lecturas por minuto
    var dentro = !extra.dia || (b.desde && b.desde <= extra.dia && (b.hasta || b.desde) >= extra.dia); // si el cambio cae en lo que se está mirando, se devuelve eso
    var r = verAudiencias_(c, dentro ? b : { desde: extra.dia });
    if (extra.dia) r.dia = extra.dia;
    return r;
  });
}

/* ----- Lectura del mail ----- */

function norm_(s) { return texto_(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function limpio_(s) { return texto_(s).replace(/[\s\u00a0]+/g, ' ').replace(/^[\s\-–,;]+|[\s\-–,;]+$/g, ''); }
function hora_(h, m) { return ('0' + h).slice(-2) + ':' + (m || '00'); }

/** Fecha de las audiencias, tomada del asunto o de la primera línea: "lunes 21 de diciembre de 2026". */
function fechaMail_(t) {
  var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var m = norm_(t).match(/(?:([a-z]+)\s+)?(\d{1,2})\s+de\s+([a-z]+?)\s*(?:de|del)?\s*(\d{4})/);
  if (!m) return null;
  var mes = MES.indexOf(m[3].replace('setiembre', 'septiembre').replace(/de$/, '')) + 1;
  if (!mes) return null;
  var iso = m[4] + '-' + ('0' + mes).slice(-2) + '-' + ('0' + m[2]).slice(-2), d = new Date(iso + 'T00:00:00Z');
  if (isNaN(d) || d.toISOString().slice(0, 10) !== iso) return null;
  var dia = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'][d.getUTCDay()];
  return { iso: iso, dia: dia, dice: /^(lun|mar|mie|jue|vie|sab|dom)/.test(m[1] || '') ? m[1] : '' };
}

/** Lee el mail completo. Devuelve { fecha, audiencias: [{campos}], avisos: [texto] } o lanza un aviso. */
function leerMailAud_(asunto, cuerpo) {
  var lineas = String(cuerpo || '').replace(/\r/g, '').split('\n').map(limpio_), inicio = 0;
  lineas.forEach(function (l, i) { if (/^Asunto:.*audiencias/i.test(l)) { inicio = i + 1; if (!fechaMail_(asunto)) asunto = l; } }); // reenviado
  lineas = lineas.slice(inicio);
  var f = fechaMail_(asunto) || fechaMail_(lineas.slice(0, 12).join(' '));
  if (!f) throw aviso_('No encontré la fecha de las audiencias en el mail. Tiene que decir, por ejemplo, "Audiencias del lunes 21 de diciembre de 2026".');
  var r = { fecha: f.iso, audiencias: [], avisos: [] }, b = null, bloques = [];
  if (f.dice && f.dice.slice(0, 3) !== f.dia.slice(0, 3)) r.avisos.push('El mail dice "' + f.dice + '", pero el ' + f.iso.split('-').reverse().join('/') + ' es ' + f.dia + '.');
  for (var i = 0; i < lineas.length; i++) {
    var l = lineas[i], h = l.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(?:hs?|horas)\b\.?\s*[-–]?\s*(.*)$/i);
    if (!l) continue;
    if (/^(bs|besos?|saludos|gracias|abrazo|ate|cordialmente)\b[\s.,!]*$/i.test(l) || /^\[?(logo|cid:)/i.test(l) || /^Ángela Fernández$/i.test(l)) break;
    if (h && +h[1] < 24) bloques.push(b = { hora: hora_(h[1], h[2]), lineas: [h[3]] });
    else if (b) b.lineas.push(l);
    else if (!/^(hola|buen[oa]s|les paso|estimad|doctora)/i.test(l)) r.avisos.push(l);
  }
  r.audiencias = bloques.map(function (x) { return leerBloque_(f.iso, x); });
  if (!r.audiencias.length && !r.avisos.length) throw aviso_('No encontré audiencias en el mail.');
  // El mismo caso con dos números parecidos suele ser un error de tipeo.
  r.audiencias.forEach(function (a) {
    var otra = r.audiencias.filter(function (y) { return y !== a && a['Expte.'] && y['Expte.'] && y['Expte.'] !== a['Expte.'] && norm_(y['Carátula']) === norm_(a['Carátula']); })[0];
    if (otra) a['A revisar'].push('El mismo caso figura también como ' + otra['Expte.']);
  });
  return r;
}

function leerBloque_(fecha, x) {
  // Se unen los renglones que el correo cortó: solo empiezan renglón los rótulos conocidos.
  var t = x.lineas.map(function (l, i) { return (i ? /^(Datos? de conexi|Direcci|HAY FICHA|FICHA|Tel\b|Tel\.|Observaci|Despachante|https?:)/i.test(l) ? '\n' : ' ' : '') + l; }).join('');
  var a = { Fecha: fecha, Hora: x.hora, 'A revisar': [] }, rev = a['A revisar'];
  EDITA_AUD.forEach(function (c) { if (!a[c]) a[c] = ''; });
  function sacar(re) { var m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; }

  var tel = sacar(/(?:^|\n)\s*Tel\.?\s*(?:Juzgado)?\s*[.:]?\s*([\d\s\/().-]+)/i);
  if (tel) a['Teléfono'] = limpio_(tel[1]).replace(/\s*-\s*/g, '-').replace(/\s*\/\s*/g, ' / ');
  var desp = sacar(/-?\s*Despachantes?\s*:\s*([^\n]*)/i);
  if (desp) a.Despachante = limpio_(desp[1]).replace(/\.$/, '').replace(/\s*\/\s*/g, ' / ');
  var fi = sacar(/(?:NO\s+)?HAY FICHA(?:\s*\(([^)\n]*)\))?|FICHA\s+PENDIENTE(?:\s*\(([^)\n]*)\))?|(?:FALTA|SIN)\s+(?:LA\s+)?FICHA/i), notas = [];
  if (fi) { a.Ficha = /^HAY/i.test(fi[0]) ? 'Hay' : 'Pendiente'; if (fi[1] || fi[2]) notas.push('Ficha: ' + limpio_(fi[1] || fi[2])); }

  // Conexión: enlace, Zoom (ID y código) o dirección.
  var meet = sacar(/https?:\/\/meet\.google\.com\/\s*([a-z]{3})\s*-\s*([a-z]{4})\s*-\s*([a-z]{3})\b/i), url = meet || sacar(/https:\/\/[^\s<>]+/i);
  if (url) a['Conexión'] = meet ? 'https://meet.google.com/' + [meet[1], meet[2], meet[3]].join('-').toLowerCase() : url[0].replace(/[.,;)]+$/, '');
  var zoom = sacar(/\bID(?:\s+de\s+(?:la\s+)?reuni[oó]n)?\s*[:.]?\s*(\d[\d\s]{7,16}\d)/i);
  var cod = sacar(/(?:y\s+(?:la\s+)?)?(?:c[oó]digo(?:\s+de\s+acceso)?|password|passcode|contrase[nñ]a|clave)\s*:?\s*([^\s,;]+)/i);
  if (cod) a['Código'] = cod[1];
  if (zoom && !a['Conexión']) a['Conexión'] = 'Zoom ' + zoom[1].replace(/\s+/g, '');
  var dir = sacar(/Direcci[oó]n\s*:\s*([^\n]*)/i), direccion = dir ? limpio_(dir[1].replace(/Datos? de conexi[oó]n\s*:?/i, '')) : '';
  if (direccion && !a['Conexión']) a['Conexión'] = direccion; else if (direccion) notas.unshift('Dirección: ' + direccion);
  t = t.replace(/Datos? de conexi[oó]n\s*:?/ig, ' ');
  var obs = sacar(/-?\s*Observaci[oó]n(?:es)?\s*:\s*([^\n]*)/i);
  if (obs) notas.unshift(limpio_(obs[1]));

  // Encabezado: modalidad - juzgado - carátula - expediente - objeto.
  var cab = limpio_(t), ex = cab.match(/\s*-?\s*Exptes?\.?\s*(?:N[°ºro.]*\s*)?(?:CIV\s*)?([\d.]+\s*\/\s*\d{2,4}(?:\s*\/\s*[\w]+)*)/i), antes = cab, despues = '';
  if (ex) { a['Expte.'] = ex[1].replace(/[\s.]/g, ''); antes = cab.slice(0, ex.index); despues = cab.slice(ex.index + ex[0].length); }
  var partes = antes.split(/\s+-\s*|\s*-\s+/).map(limpio_).filter(String);
  var mod = /^(PRESENCIAL|VIRTUAL|MIXTA|H[IÍ]BRIDA|SEMIPRESENCIAL|ENTREVISTA|REUNI[OÓ]N)\b/i;
  if (partes[0] && mod.test(partes[0])) {
    var p = partes.shift(), n = norm_(p);
    a.Modalidad = /^(entrevista|reunion)/.test(n) ? 'Entrevista' : /mixta|hibrida|semi|presencial.*virtual|virtual.*presencial/.test(n) ? 'Mixta' : /^virtual/.test(n) ? 'Virtual' : 'Presencial';
    if (a.Modalidad === 'Entrevista') a.Objeto = p.charAt(0) + p.slice(1).toLowerCase().replace(/\(.*\)/, function () { return p.match(/\(.*\)/)[0]; }).replace(/\bdefe\b/, 'Defensoría');
    else if (/domicilio/.test(n)) notas.push('En domicilio');
  }
  var j = partes[0] && partes[0].match(/^(CIVIL|CIV\.?|JUZGADO(?:\s+CIVIL)?|JUZG?\.?|JDO\.?(?:\s+CIVIL)?|(?:NAC\.?\s+)?(?:DEL\s+)?TRABAJO|LABORAL|COMERCIAL|CCF|CIVIL Y COM\w*)\s*(?:N[°º]\s*)?(\d{1,3})\b\s*(.*)$/i);
  if (j) { a.Juzgado = (/trabajo|laboral/i.test(j[1]) ? 'T' : /comercial/i.test(j[1]) ? 'C' : '') + (+j[2]); partes.shift(); if (limpio_(j[3])) partes.unshift(limpio_(j[3])); }
  a['Carátula'] = partes.join(' - ').replace(/^(.*\bs\/.*)\blegaldad\b/i, '$1legalidad');
  if (limpio_(despues)) a.Objeto = [a.Objeto, limpio_(despues)].filter(String).join(' · ').replace(/\bart,/g, 'art.').replace(/^Aud,/, 'Aud.');
  a['Observación'] = notas.filter(String).join('. ');

  if (!a.Modalidad && a['Conexión']) a.Modalidad = /^(https:|Zoom )/.test(a['Conexión']) ? 'Virtual' : 'Presencial';
  var actuacion = a.Modalidad !== 'Entrevista' && (a.Juzgado || a['Expte.']); // las entrevistas y cámaras Gesell suelen venir sin esos datos
  if (!a['Carátula']) rev.push('Falta la carátula');
  if (!a.Modalidad) rev.push('Falta si es presencial o virtual');
  if (actuacion) {
    if (!a.Juzgado) rev.push('Falta el juzgado');
    if (!a['Expte.']) rev.push('Falta el expediente');
    if (!a.Despachante) rev.push('Falta el despachante');
    if (!a.Ficha) rev.push('No dice si hay ficha');
    if (!a['Conexión']) rev.push(a.Modalidad === 'Virtual' ? 'Faltan los datos de conexión' : 'Falta la dirección');
    else if (a.Modalidad === 'Virtual' && !/^(https:|Zoom )/.test(a['Conexión'])) rev.push('Dice virtual, pero trae una dirección');
    else if (/^Zoom /.test(a['Conexión']) && !a['Código']) rev.push('Falta el código de Zoom');
  }
  return a;
}

/* ----- Personas ----- */

/** Persona del padrón a partir de como la nombra el mail ("Mili", "Romina", "Dra", "Ángeles"). */
function personaAud_(padron, t) {
  var APODOS = { mili: 'milagros', romi: 'romina', sole: 'soledad', juanma: 'juan manuel' };
  var q = norm_(t).replace(/[^a-zñ. ]/g, '').replace(/\.$/, '').replace(/^(la|el) /, '').trim(); if (!q) return null;
  var l = padron.personas.filter(function (p) { return p.Estado === 'Activo'; });
  if (/^(dra|doctora|defensora)$/.test(q)) return l.filter(defensora_)[0] || null;
  q = APODOS[q] || q;
  function una(fn) { var r = l.filter(fn); return r.length === 1 ? r[0] : null; }
  return una(function (p) { return norm_(p.Alias) === q; }) || una(function (p) { return norm_(p['Nick Despacho']) === q; }) ||
    una(function (p) { return (' ' + norm_(p.Nombres) + ' ').indexOf(' ' + q + ' ') >= 0; }) || una(function (p) { return norm_(p.Apellido).split(' ').indexOf(q) >= 0; });
}
/** Marca "Va a audiencias" de Personas: solo a ellos se los propone y se los ofrece. */
function vaAAudiencias_(p) { return p.Estado === 'Activo' && p['Va a audiencias'] === 'Sí'; }
function defensora_(p) { return /^defensor/i.test(p.Cargo); }
function secretario_(p) { return /^secretari[oa] /i.test(p.Cargo + ' '); }
/** "Ana se notificó / Bruno" o "Ana / Bruno": el despachante real es el último. */
function despachanteReal_(padron, t) { return personaAud_(padron, texto_(t).split('/').pop()); }
/** Quién dice el mail que va: "Cubre Dra", "ENTREVISTA EN DEFE (Dra y Ana)". */
function quienVa_(padron, a) {
  var m = a['Observación'].match(/\b(?:cubre|va|asiste|concurre)\s+(?:la\s+|el\s+)?([\wáéíóúñÁÉÍÓÚÑ]+)/i) || (a.Modalidad === 'Entrevista' && a.Objeto.match(/\(\s*([\wáéíóúñÁÉÍÓÚÑ]+)/));
  return m ? personaAud_(padron, m[1]) : null;
}

/* ----- Planilla ----- */

function audId_() {
  var id = PropertiesService.getScriptProperties().getProperty('audienciasId');
  if (!id) throw aviso_('Todavía no está conectada la planilla de audiencias.');
  return id;
}
function archivos_(t) { return texto_(t).split('\n').filter(String).map(function (l) { var i = l.lastIndexOf(' | '); return i < 0 ? { nombre: l, enlace: '' } : { nombre: l.slice(0, i), enlace: l.slice(i + 3) }; }); }
function deArchivos_(l) { return l.map(function (x) { return x.nombre + (x.enlace ? ' | ' + x.enlace : ''); }).join('\n'); }
function leerAud_() {
  var r = Sheets.Spreadsheets.Values.batchGet(audId_(), { ranges: ["'Audiencias'!A1:Z", "'Correos'!A2:H", "'Visado'!A2:F"], valueRenderOption: 'UNFORMATTED_VALUE' }).valueRanges;
  var v = r[0].values || [], cab = (v[0] || []).map(texto_);
  COLS_AUD.forEach(function (c, i) { if (cab[i] !== c) throw new Error('La hoja Audiencias tiene cambiada la columna "' + c + '".'); });
  return {
    filas: v.length,
    lista: v.slice(1).map(function (f, i) {
      var a = { fila: i + 2 };
      COLS_AUD.forEach(function (c, j) { a[c] = c === 'Fecha' ? iso_(f[j]) : c === 'Hora' && typeof f[j] === 'number' ? new Date(Math.round(f[j] * 1440) * 60000).toISOString().slice(11, 16) : texto_(f[j]); });
      return a;
    }).filter(function (a) { return a.ID && a.Fecha; }),
    correos: (r[1].values || []).map(function (f, i) { return { fila: i + 2, msg: texto_(f[0]), fecha: iso_(f[1]), asunto: texto_(f[2]), recibido: momento_(f[3]), cargado: momento_(f[4]), cuantas: +f[5] || 0, avisos: texto_(f[6]).split('\n').filter(String), adjuntos: archivos_(f[7]) }; }).filter(function (c) { return c.msg; }),
    visado: leerEquipos_(r[2].values || [])
  };
}
function filaAud_(a) { return COLS_AUD.map(function (c) { return c === 'Fecha' ? fecha_(a.Fecha).serie : Array.isArray(a[c]) ? a[c].join('\n') : a[c] || ''; }); }
function escribirAud_(l, otras) {
  if (!l.length && !otras) return;
  Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'RAW', data: l.map(function (a) { return { range: "'Audiencias'!A" + a.fila, values: [filaAud_(a)] }; }).concat(otras || []) }, audId_());
}
function agregarAud_(d, l) {
  if (!l.length) return;
  var pr = PropertiesService.getScriptProperties();
  var n = d.lista.reduce(function (m, a) { return Math.max(m, parseInt(a.ID.replace(/\D/g, ''), 10) || 0); }, +pr.getProperty('ultimaAudiencia') || 0);
  l.forEach(function (a) { n++; a.ID = 'A' + ('0000' + n).slice(-Math.max(5, String(n).length)); });
  pr.setProperty('ultimaAudiencia', String(n));
  Sheets.Spreadsheets.Values.append({ values: l.map(filaAud_) }, audId_(), "'Audiencias'!A1:Z1", { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' });
}
function seLlamaAud_(a) { return 'Audiencia ' + a.ID + ' · ' + fecha_(a.Fecha).texto + ' ' + a.Hora + (a['Expte.'] ? ' · ' + a['Expte.'] : ''); }

/** b: { msg, asunto, cuerpo, recibido (ISO), adjuntos: [nombres] }. Si el mail de ese día ya estaba, actualiza lo que nadie corrigió. */
function cargarCorreoAud_(ctx, b) {
  var msg = texto_(b.msg).slice(0, 300), d = leerAud_(), ya = msg && d.correos.filter(function (c) { return c.msg === msg; })[0];
  if (ya) return { dia: ya.fecha };
  if (texto_(b.cuerpo).length > 200000) throw aviso_('El mail es demasiado largo.');
  var m = leerMailAud_(texto_(b.asunto), b.cuerpo), P = ctx.padron, hoy = d.lista.filter(function (a) { return a.Fecha === m.fecha; }), usadas = [], nuevas = [], cambiadas = [];
  if (!msg) msg = 'manual:' + Utilities.getUuid();
  function igual(a, x, cs) { return cs.every(function (c) { return norm_(a[c]) === norm_(x[c]); }); }
  function original(a) { try { return JSON.parse(a.Original || '{}'); } catch (e) { return {}; } }
  m.audiencias.forEach(function (x) {
    var va = quienVa_(P, x); x.Va = va ? va.ID : '';
    if (x.Despachante && !despachanteReal_(P, x.Despachante)) x['A revisar'].push('No reconozco al despachante "' + x.Despachante + '"');
    x.Original = JSON.stringify(EDITA_AUD.reduce(function (o, c) { o[c] = x[c]; return o; }, {}));
    var vieja = null;
    [['Hora', 'Expte.', 'Carátula'], ['Expte.', 'Objeto'], ['Hora', 'Carátula'], ['Expte.', 'Carátula']].forEach(function (cs) {
      if (!vieja) vieja = hoy.filter(function (a) { return usadas.indexOf(a.ID) < 0 && !(cs[0] === 'Expte.' && !x['Expte.']) && (igual(a, x, cs) || igual(original(a), x, cs)); })[0];
    });
    if (!vieja) { x.Correo = msg; nuevas.push(x); return; }
    usadas.push(vieja.ID);
    var o = original(vieja), antes = JSON.stringify(vieja);
    EDITA_AUD.forEach(function (c) { if (vieja[c] === texto_(o[c])) vieja[c] = x[c]; }); // lo corregido a mano se respeta
    vieja.Original = x.Original; vieja.Correo = msg; vieja['A revisar'] = x['A revisar'].join('\n'); vieja.Va = x.Va;
    if (JSON.stringify(vieja) !== antes) cambiadas.push(vieja);
  });
  hoy.forEach(function (a) {
    if (usadas.indexOf(a.ID) >= 0 || a.Estado || !a.Correo) return; // las agregadas a mano no vienen en el mail
    a['A revisar'] = 'No figura en el último mail'; cambiadas.push(a);
  });
  escribirAud_(cambiadas); agregarAud_(d, nuevas);
  var adj = (Array.isArray(b.adjuntos) ? b.adjuntos : []).filter(function (n) { return /\.(pdf|docx?|odt)$/i.test(n); }).slice(0, 60).map(function (n) { return { nombre: texto_(n).replace(/[\n|]/g, ' ').slice(0, 200) }; });
  var ahora = serieAhora_(), rec = Date.parse(b.recibido) ? serieDe_(new Date(b.recibido)) : ahora;
  Sheets.Spreadsheets.Values.append({ values: [[msg, fecha_(m.fecha).serie, texto_(b.asunto).slice(0, 200), rec, ahora, m.audiencias.length, m.avisos.join('\n').slice(0, 2000), deArchivos_(adj)]] }, audId_(), "'Correos'!A1:H1", { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' });
  registrar_(ctx, [['Mail de audiencias', 'Audiencias del ' + fecha_(m.fecha).texto, '', nuevas.length + ' nuevas, ' + cambiadas.length + ' actualizadas']]);
  return { dia: m.fecha };
}
function serieDe_(f) {
  var p = Utilities.formatDate(f, TZ_AUD, 'yyyy,MM,dd,HH,mm,ss').split(',').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4], p[5]) / 86400000 + 25569;
}
function serieAhora_() { return serieDe_(new Date()); }

/** Audiencias a las que corresponde un archivo: "Ficha - DVF - Tedesco.pdf", "Ficha - Alimentos- LIef.docx", "… - Toltl anexo 1.pdf". */
function deQuienEs_(nombre, lista) {
  var partes = norm_(nombre.replace(/\.\w{2,5}$/, '')).split('-').map(function (x) { return x.trim(); }).filter(String);
  if (partes.length > 1 && /^(anexo|parte)\s*\d*$/.test(partes[partes.length - 1])) partes.pop(); // "… - Rojas -anexo 1.pdf"
  var ap = (partes.pop() || '').replace(/\b(anexo|parte|bis)?\s*\d*$/, '').replace(/\banexo\b.*/, '').replace(/[^a-zñ ]/g, '').trim(); if (ap.length < 3) return [];
  function palabras(a) { return norm_(a['Carátula']).split(/\bs\//)[0].split(/[^a-zñ]+/).filter(function (x) { return x.length > 2; }); }
  function distancia(a, b) {
    var f = []; for (var j = 0; j <= b.length; j++) f[j] = j;
    for (var i = 1; i <= a.length; i++) { var ant = f[0]; f[0] = i; for (j = 1; j <= b.length; j++) { var t = f[j]; f[j] = Math.min(f[j] + 1, f[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = t; } }
    return f[b.length];
  }
  var ws = ap.split(' ').filter(function (x) { return x.length > 2; });
  var puntos = lista.map(function (a) {
    var ps = palabras(a), n = 0;
    ws.forEach(function (w) { ps.forEach(function (p, i) { var d = w === p ? 0 : w.length > 3 && p.length > 3 ? distancia(w, p) : 9; if (d <= (w.length > 6 ? 2 : 1)) n = Math.max(n, 10 - d * 3 + (i === 0 ? 1 : 0)); }); });
    if (n && partes.some(function (p) { return p.length > 2 && norm_(a['Carátula'] + ' ' + a.Objeto).indexOf(p) >= 0; })) n += 5; // el tipo de juicio desempata dos casos con el mismo apellido
    return n;
  }), max = Math.max.apply(null, puntos.concat(0));
  if (!max) return [];
  var elegidas = lista.filter(function (a, i) { return puntos[i] === max; });
  return elegidas.concat(lista.filter(function (a) { return elegidas.indexOf(a) < 0 && a['Expte.'] && elegidas.some(function (e) { return e['Expte.'] === a['Expte.']; }); }));
}

/** b: { msg, nombre, datos (base64) }. Guarda la ficha en Drive y la une a su audiencia. */
function subirFichaAud_(ctx, b) {
  var d = leerAud_(), c = d.correos.filter(function (x) { return x.msg === b.msg; })[0], adj = c && c.adjuntos.filter(function (x) { return x.nombre === b.nombre && !x.enlace; })[0];
  if (!c) throw aviso_('Ese mail no está cargado.');
  if (!adj) return { dia: c.fecha };
  adj.enlace = guardarArchivoAud_(adj.nombre, b.datos, c.fecha);
  var suyas = deQuienEs_(adj.nombre, d.lista.filter(function (a) { return a.Fecha === c.fecha && !a.Estado; }));
  suyas.forEach(function (a) { a.Archivos = deArchivos_(archivos_(a.Archivos).concat(adj)); a.Ficha = 'Hay'; });
  escribirAud_(suyas, [{ range: "'Correos'!H" + c.fila, values: [[deArchivos_(c.adjuntos)]] }]); // todo junto: o se anotan las dos hojas o ninguna
  return { dia: c.fecha };
}
/** Guarda un archivo (base64) en la carpeta del día y devuelve su enlace. */
function guardarArchivoAud_(nombre, datos, fecha) {
  if (typeof Drive === 'undefined') throw aviso_('Falta autorizar el guardado de fichas en Drive.');
  var ext = (nombre.match(/\.(\w+)$/) || [])[1] || '', TIPOS = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', odt: 'application/vnd.oasis.opendocument.text' }, tipo = TIPOS[ext.toLowerCase()];
  if (!tipo) throw aviso_('Solo se guardan fichas en PDF o Word.');
  var blob = Utilities.newBlob(Utilities.base64Decode(texto_(datos)), tipo, nombre);
  if (!blob.getBytes().length) throw aviso_('El archivo llegó vacío.');
  return 'https://drive.google.com/file/d/' + Drive.Files.create({ name: nombre, parents: [carpetaAud_(fecha)] }, blob, { fields: 'id' }).id + '/view';
}
/** b: { fecha, nombre, datos (base64), breve: true }. Sube una ficha elegida en el formulario; el enlace que devuelve se une a la audiencia al guardarla. */
function adjuntarFichaAud_(ctx, b) {
  var nombre = nombreFicha_(b.nombre);
  return { nombre: nombre, enlace: guardarArchivoAud_(nombre, b.datos, fecha_(b.fecha).iso) };
}
function nombreFicha_(t) { return texto_(t).replace(/[\n|]/g, ' ').slice(-200) || 'Ficha'; }
/** Carpeta del día (AAAA-MM-DD) dentro de la de fichas. Con el permiso drive.file, el panel solo ve las carpetas que creó él. */
function carpetaAud_(fecha) {
  var pr = PropertiesService.getScriptProperties(), raiz = pr.getProperty('fichasId'), TIPO = 'application/vnd.google-apps.folder';
  if (!raiz) { raiz = Drive.Files.create({ name: 'Fichas de audiencias', mimeType: TIPO }, null, { fields: 'id' }).id; pr.setProperty('fichasId', raiz); }
  var q = Drive.Files.list({ q: "'" + raiz + "' in parents and name = '" + fecha + "' and trashed = false", fields: 'files(id)' }).files || [];
  return q.length ? q[0].id : Drive.Files.create({ name: fecha, mimeType: TIPO, parents: [raiz] }, null, { fields: 'id' }).id;
}

/** Se ejecuta una vez desde el editor: autoriza el permiso de Drive y crea la carpeta de las fichas. */
function probarFichas() { console.log('Carpeta lista: https://drive.google.com/drive/folders/' + carpetaAud_(Utilities.formatDate(new Date(), TZ_AUD, 'yyyy-MM-dd'))); }

/* ----- Copia a la Web de audiencias (transición) ----- */

var COLS_DIA = ['Fecha', 'Hora', 'Juzgado', 'Carátula', 'Expte.', 'Objeto', 'Modalidad', 'Despachante', 'Asignado', 'Ficha', 'Conexión']; // las que lee la Web de audiencias, en ese orden

/**
 * b: { fecha, breve: true }. Crea la carpeta DD-MM-AAAA con las fichas y la planilla "Audiencias DD-MM-AAAA" que lee la Web de audiencias.
 * Si la planilla ya existe no la toca, porque ahí también se corrige a mano. La planilla se escribe al final: si algo falla antes, se puede repetir.
 */
function copiarDiaAud_(ctx, b) {
  var pr = PropertiesService.getScriptProperties(), raiz = pr.getProperty('audienciasDiaId'), web = pr.getProperty('audienciasWeb'), f = fecha_(b.fecha), dia = f.texto.replace(/\//g, '-');
  if (!raiz) throw aviso_('Todavía no está conectada la carpeta de la Web de audiencias.');
  var CARPETA = 'application/vnd.google-apps.folder', HOJA = 'application/vnd.google-apps.spreadsheet', nombre = 'Audiencias ' + dia;
  function hijos(id, q) { return Drive.Files.list({ q: "'" + id + "' in parents and trashed = false" + (q || ''), fields: 'files(id,name,mimeType)', pageSize: 1000 }).files || []; }
  function respuesta(id, mas) { return Object.assign({ enlace: 'https://docs.google.com/spreadsheets/d/' + id + '/edit', web: web ? web + '?fecha=' + dia : '' }, mas); }
  var l = leerAud_().lista.filter(function (a) { return a.Fecha === f.iso && !a.Estado; }).sort(function (x, y) { return x.Hora < y.Hora ? -1 : x.Hora > y.Hora ? 1 : 0; });
  if (!l.length) throw aviso_('Ese día no tiene audiencias.');

  var carpeta = hijos(raiz, " and mimeType = '" + CARPETA + "' and name = '" + dia + "'")[0], hay = carpeta ? hijos(carpeta.id) : [];
  var ya = hay.filter(function (x) { return x.mimeType === HOJA && x.name === nombre; })[0];
  if (ya) return respuesta(ya.id, { ya: true });
  if (!carpeta) carpeta = Drive.Files.create({ name: dia, mimeType: CARPETA, parents: [raiz] }, null, { fields: 'id' });

  var copias = {}, sinCopiar = [];
  l.forEach(function (a) {
    archivos_(a.Archivos).forEach(function (x) {
      if (!x.enlace || copias[x.enlace]) return;
      var id = (x.enlace.match(/\/d\/([\w-]{20,})/) || x.enlace.match(/[?&]id=([\w-]{20,})/) || [])[1], c = hay.filter(function (y) { return y.name === x.nombre; })[0];
      try {
        if (!c) c = Drive.Files.copy({ name: x.nombre, parents: [carpeta.id] }, id, { fields: 'id' });
        copias[x.enlace] = 'https://drive.google.com/file/d/' + c.id + '/view?usp=drivesdk';
      } catch (e) { console.error(e.stack || e); copias[x.enlace] = x.enlace; sinCopiar.push(x.nombre); }
    });
  });

  var hoja = Drive.Files.create({ name: nombre, mimeType: HOJA, parents: [carpeta.id] }, null, { fields: 'id' });
  try {
    // La misma región y zona horaria que las planillas anteriores, para que la web lea igual las fechas y las horas.
    var sid = Sheets.Spreadsheets.get(hoja.id, { fields: 'sheets.properties.sheetId' }).sheets[0].properties.sheetId;
    var filas = [COLS_DIA].concat(l.map(function (a) { return filaDia_(ctx.padron, a, copias); }));
    Sheets.Spreadsheets.batchUpdate({ requests: [
      { updateSpreadsheetProperties: { properties: { locale: 'es_ES', timeZone: 'America/Los_Angeles' }, fields: 'locale,timeZone' } },
      { updateCells: { start: { sheetId: sid, rowIndex: 0, columnIndex: 0 }, fields: 'userEnteredValue,userEnteredFormat.numberFormat', rows: filas.map(function (r, i) {
        return { values: r.map(function (v, j) {
          var c = { userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: v } };
          if (i && j < 2) c.userEnteredFormat = { numberFormat: j ? { type: 'TIME', pattern: 'h:mm' } : { type: 'DATE', pattern: 'd/m/yyyy' } };
          return c;
        }) };
      }) } }
    ] }, hoja.id);
  } catch (e) {
    try { Drive.Files.update({ trashed: true }, hoja.id); } catch (x) { console.error(x.stack || x); } // recién creada y vacía: si quedara, el próximo intento la daría por hecha
    throw e;
  }
  registrar_(ctx, [['Audiencias copiadas a la web', 'Audiencias del ' + f.texto, '', l.length + ' audiencias']]);
  return respuesta(hoja.id, { cuantas: l.length, sinCopiar: sinCopiar });
}

/** Una audiencia como se la escribe en la planilla del día. */
function filaDia_(padron, a, copias) {
  var p = padron.personas.filter(function (x) { return x.ID === a['ID asignado']; })[0], zoom = a['Conexión'].match(/^Zoom (\d+)$/), arch = archivos_(a.Archivos).filter(function (x) { return x.enlace; });
  var ficha = arch.filter(function (x) { return !/\banexo\b/i.test(x.nombre); })[0] || arch[0];
  var alias = p ? defensora_(p) ? p.Nombres.split(' ')[0] : p.Alias || p.Nombres : a.Asignado;
  return [
    fecha_(a.Fecha).serie, (+a.Hora.slice(0, 2) * 60 + +a.Hora.slice(3)) / 1440, /^\d+$/.test(a.Juzgado) ? +a.Juzgado : a.Juzgado, a['Carátula'], a['Expte.'],
    a.Objeto + (/domicilio/i.test(a['Observación']) && !/domicilio/i.test(a.Objeto) ? ' (en domicilio)' : ''), a.Modalidad, a.Despachante,
    a['ID asignado'] === NO_VAMOS ? 'No vamos' : alias === 'Sole' ? 'S.S. (Sole)' : alias,
    ficha ? copias[ficha.enlace] : a.Despachante ? 'PENDIENTE (' + a.Despachante + ')' : '',
    zoom ? 'ID: ' + zoom[1].replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1 $2 $3') + (a['Código'] ? ' · ' + a['Código'] : '') : a['Conexión']
  ];
}

/** Se ejecuta una vez desde el editor: autoriza el permiso completo de Drive, necesario para escribir en la carpeta de la Web de audiencias. */
function probarCarpetaWeb() {
  var id = PropertiesService.getScriptProperties().getProperty('audienciasDiaId');
  console.log('Carpeta conectada: ' + Drive.Files.get(id, { fields: 'name' }).name);
}

/* ----- Cambios ----- */

function audDe_(d, id) {
  var a = d.lista.filter(function (x) { return x.ID === id && !x.Estado; })[0];
  if (!a) throw aviso_('Esa audiencia ya no está. Actualizá la página.', { conflicto: true });
  return a;
}
/** b: { cambios: [{ id, antes, persona }] }; persona = ID del padrón, 'NO' (no vamos) o vacío (sin asignar). */
function asignarAud_(ctx, b) {
  var d = leerAud_(), l = Array.isArray(b.cambios) ? b.cambios.slice(0, 60) : [], lineas = [];
  if (!l.length) throw aviso_('No hay nada para asignar.');
  var cambiadas = l.map(function (x) {
    var a = audDe_(d, x.id), antes = a.Asignado, id = texto_(x.persona);
    if (a['ID asignado'] !== texto_(x.antes)) throw aviso_('Otra persona cambió la asignación de las ' + a.Hora + '. Actualizá y volvé a intentar.', { conflicto: true });
    var p = id && id !== NO_VAMOS ? personaActiva_(ctx, id) : null;
    a['ID asignado'] = id; a.Asignado = p ? p.Alias || p.Nombres : id ? 'No vamos' : '';
    lineas.push(['Audiencia asignada', seLlamaAud_(a), antes || 'Sin asignar', a.Asignado || 'Sin asignar']);
    return a;
  });
  escribirAud_(cambiadas); registrar_(ctx, lineas);
}

/** b: { id (vacío = nueva), antes: {campos}, datos: {campos}, fichas: [{ nombre, enlace }] (opcional), quitar } */
function guardarAud_(ctx, b) {
  var d = leerAud_(), a = b.id ? audDe_(d, b.id) : { Estado: '', Correo: '' }, x = b.datos || {}, antes = b.antes || {};
  if (b.id && EDITA_AUD.some(function (c) { return antes[c] !== undefined && texto_(antes[c]) !== a[c]; })) throw aviso_('Otra persona corrigió esta audiencia mientras la editabas. Actualizá y volvé a intentar.', { conflicto: true });
  if (b.quitar) {
    a.Estado = 'Quitada'; escribirAud_([a]); registrar_(ctx, [['Audiencia quitada', seLlamaAud_(a), '', '']]);
    return;
  }
  var tocados = [];
  EDITA_AUD.forEach(function (c) { if (x[c] === undefined) return; var v = texto_(x[c]).slice(0, 1000); if (v !== (a[c] || '')) tocados.push(c); a[c] = v; });
  fecha_(a.Fecha);
  var h = texto_(a.Hora).match(/^(\d{1,2}):(\d{2})$/); if (!h || +h[1] > 23 || +h[2] > 59) throw aviso_('Revisá la hora.');
  a.Hora = hora_(h[1], h[2]);
  if (!a['Carátula']) throw aviso_('Completá la carátula.');
  if (MODALIDADES_AUD.indexOf(a.Modalidad) < 0) throw aviso_('Elegí si es presencial, virtual, mixta o una entrevista.');
  if (a.Juzgado && !/^(T|C|CC)?\d{1,3}$/i.test(a.Juzgado)) throw aviso_('Escribí solo el número del juzgado, por ejemplo 83.');
  if (['', 'Hay', 'Pendiente'].indexOf(a.Ficha || '') < 0) throw aviso_('Dato desconocido de la ficha.');
  if (a['Conexión'] && /^\w+:/.test(a['Conexión']) && !/^https:\/\/\S+$/.test(a['Conexión'])) throw aviso_('El enlace de conexión tiene que empezar con https://');
  var fichas = (Array.isArray(b.fichas) ? b.fichas : b.enlace ? [{ nombre: b.nombre, enlace: b.enlace }] : []).slice(0, 20).map(function (y) { return { nombre: nombreFicha_(y.nombre), enlace: texto_(y.enlace) }; });
  if (fichas.length) {
    if (!fichas.every(function (y) { return /^https:\/\/\S+$/.test(y.enlace); })) throw aviso_('El enlace de la ficha tiene que empezar con https://');
    a.Archivos = deArchivos_(archivos_(a.Archivos).concat(fichas)); a.Ficha = 'Hay'; tocados.push('Ficha');
  }
  a['A revisar'] = ''; // quien la corrige ya la revisó
  if (b.id) escribirAud_([a]); else agregarAud_(d, [a]);
  registrar_(ctx, [[b.id ? 'Audiencia corregida' : 'Audiencia agregada', seLlamaAud_(a), '', tocados.join(', ')]]);
  return b.id ? null : { dia: a.Fecha };
}

/** Resultado de una audiencia que ya empezó: lo carga quien fue o quien edita la agenda. Con fecha nueva, deja esa audiencia en la agenda, sin asignar.
 *  b: { id, antes: { paso, resultado }, paso, resultado, fecha, hora, borrar } */
function resultadoAud_(ctx, b) {
  var d = leerAud_(), a = audDe_(d, b.id), antes = b.antes || {}, previo = [a['Qué pasó'], a.Resultado].filter(String).join(': ');
  var edita = ctx.perfil.secciones.filter(function (s) { return s.seccion === SECCION_AUD; })[0].nivel === 'Ver y editar';
  if (!edita && a['ID asignado'] !== ctx.persona.ID) throw aviso_('El resultado lo carga quien fue a la audiencia.');
  if (a['ID asignado'] === NO_VAMOS) throw aviso_('En esa audiencia dice que no vamos. Corregilo primero.');
  if (a.Fecha + ' ' + a.Hora > Utilities.formatDate(new Date(), TZ_AUD, 'yyyy-MM-dd HH:mm')) throw aviso_('Esa audiencia todavía no empezó.');
  if (texto_(antes.paso) !== a['Qué pasó'] || texto_(antes.resultado) !== a.Resultado) throw aviso_('Otra persona cambió este resultado mientras lo editabas. Actualizá y volvé a intentar.', { conflicto: true });
  var vieja = d.lista.filter(function (x) { return a['Nueva audiencia'] && x.ID === a['Nueva audiencia'] && !x.Estado; })[0], propia = vieja && vieja.Correo === DE_AUD + a.ID, lineas = [], otras = [], nueva = null;
  var paso = b.borrar ? '' : texto_(b.paso), txt = b.borrar ? '' : texto_(b.resultado), f = b.borrar || !texto_(b.fecha) ? null : fecha_(b.fecha), h = texto_(b.hora).match(/^(\d{1,2}):(\d{2})$/);
  if (!b.borrar && PASO_AUD.indexOf(paso) < 0) throw aviso_('Elegí qué pasó con la audiencia.');
  if (txt.length > 3000) throw aviso_('El resultado es demasiado largo: hasta 3000 letras.');
  if (f) {
    if (!h || +h[1] > 23 || +h[2] > 59) throw aviso_('Completá la hora de la nueva audiencia.');
    h = hora_(h[1], h[2]);
    if (f.iso + h <= a.Fecha + a.Hora) throw aviso_('La nueva fecha tiene que ser posterior a esta audiencia.');
    if (vieja && vieja.Fecha === f.iso && vieja.Hora === h) nueva = vieja;
    else nueva = d.lista.filter(function (x) { return !x.Estado && x !== a && x.Fecha === f.iso && x.Hora === h && (a['Expte.'] ? x['Expte.'] === a['Expte.'] : norm_(x['Carátula']) === norm_(a['Carátula'])); })[0]; // ya estaba cargada
    if (!nueva && propia) {
      lineas.push(['Audiencia cambiada de fecha', seLlamaAud_(vieja), fecha_(vieja.Fecha).texto + ' ' + vieja.Hora, f.texto + ' ' + h]);
      vieja.Fecha = f.iso; vieja.Hora = h; nueva = vieja; otras.push(vieja);
    }
    if (!nueva) {
      nueva = { Fecha: f.iso, Hora: h, Estado: '', Correo: DE_AUD + a.ID };
      ['Juzgado', 'Carátula', 'Expte.', 'Objeto', 'Modalidad', 'Despachante', 'Teléfono'].forEach(function (c) { nueva[c] = a[c]; });
      if (a.Modalidad !== 'Virtual' && !/^(https:|Zoom )/.test(a['Conexión'])) nueva['Conexión'] = a['Conexión']; // la dirección sirve; el enlace suele cambiar
      nueva.Original = JSON.stringify(EDITA_AUD.reduce(function (o, c) { o[c] = nueva[c] || ''; return o; }, {})); // así el mail de ese día la completa
      agregarAud_(d, [nueva]); lineas.push(['Audiencia agregada', seLlamaAud_(nueva), '', 'Desde el resultado de ' + a.ID]);
    }
  }
  if (propia && vieja !== nueva) { vieja.Estado = 'Quitada'; otras.push(vieja); lineas.push(['Audiencia quitada', seLlamaAud_(vieja), '', '']); }
  a['Qué pasó'] = paso; a.Resultado = txt; a['Nueva audiencia'] = nueva ? nueva.ID : '';
  a['Cargó'] = b.borrar ? '' : (ctx.persona.Alias || ctx.persona.Nombres) + ', ' + Utilities.formatDate(new Date(), TZ_AUD, 'dd/MM/yyyy HH:mm');
  escribirAud_([a].concat(otras));
  registrar_(ctx, [['Resultado de audiencia', seLlamaAud_(a), previo, [paso, txt].filter(String).join(': ')]].concat(lineas));
}

/* ----- Reparto ----- */

/** Cómo está cada persona ese día: Licencia, Remoto o Presencial. */
function disponibles_(padron, ho, licencias, fecha) {
  var n = fecha_(fecha).dia, dia = DIAS[n - 1], turno = ho.fechas.some(function (f) { return f.tipo === 'Turno' && f.desde <= fecha && f.hasta >= fecha; }), r = {};
  padron.personas.forEach(function (p) {
    if (p.Estado !== 'Activo') return;
    var c = ho.cambios.filter(function (x) { return x.id === p.ID && x.fecha === fecha; })[0];
    r[p.ID] = licencias.some(function (l) { return l.idPersona === p.ID && l.Desde <= fecha && (!l.Hasta || l.Hasta >= fecha); }) ? 'Licencia' : c ? c.modalidad : dias_(p[turno ? COL_HO_TURNO : COL_HO]).indexOf(dia) >= 0 ? 'Remoto' : 'Presencial';
  });
  return r;
}

/**
 * Propone quién va a cada audiencia sin asignar de un día. Las reglas firmes descartan personas; las demás suman un costo
 * y se elige el reparto de menor costo. Lo ya asignado no se toca, pero cuenta. Devuelve { id: { persona, motivo } }.
 */
function proponer_(padron, audiencias, estado, visado, historia) {
  var marcados = padron.personas.filter(vaAAudiencias_), def = marcados.filter(defensora_)[0], secs = marcados.filter(secretario_), otros = marcados.filter(function (p) { return !defensora_(p) && !secretario_(p); });
  var porId = {}; padron.personas.forEach(function (p) { porId[p.ID] = p; });
  var equipo = (def ? [def] : []).concat(secs, otros), l = audiencias.slice().sort(function (a, b) { return a.Hora < b.Hora ? -1 : a.Hora > b.Hora ? 1 : 0; });
  function alias(p) { return defensora_(p) ? 'la Defensora' : p.Alias || p.Nombres; }
  function min(h) { return +h.slice(0, 2) * 60 + +h.slice(3); }
  function enPersona(a) { return a.Modalidad === 'Presencial' || a.Modalidad === 'Mixta'; } // en la mixta hay que estar en el juzgado
  var x = l.map(function (a) {
    var t = norm_(a['Carátula'] + ' ' + a.Objeto), nino = /\b12\b[^.;]{0,12}\bcdn\b|convencion.{0,30}\b12\b/.test(t);
    var ant = a['Observación'].match(/anterior.*?\b(?:fue|asisti[oó]|estuvo|cubri[oó])\s+(?:la\s+|el\s+)?([\wáéíóúñÁÉÍÓÚÑ]+)/i), previa = ant && personaAud_(padron, ant[1]);
    if (!previa && a['Expte.']) { var h = historia.filter(function (y) { return y['Expte.'] === a['Expte.'] && y.Fecha < a.Fecha && porId[y['ID asignado']]; }).pop(); previa = h && porId[h['ID asignado']]; }
    var desp = despachanteReal_(padron, a.Despachante), v = desp && visado.filter(function (y) { return y.id === desp.ID; })[0], visa = v ? aQuien_(v.mero, a['Expte.']) : '';
    return { a: a, caso: norm_(a['Carátula']), nino: nino, patrimonial: PATRIMONIALES.indexOf(+a.Juzgado) >= 0, legalidad: /control de legal/.test(t) && !nino, defensora: /restitucion internacional/.test(t) || (/\bvera\b/.test(t) && /ja[ck]o[bc]?[ck]?s[eo]n/.test(t)),
      previa: previa, desp: desp, visa: desp && visa !== desp.ID ? visa : '', // quien se visa solo no suma afinidad
      va: porId[a.Va] || null };
  });
  function impide(i, p) {
    var a = x[i].a, e = estado[p.ID];
    if (!vaAAudiencias_(p)) return 'no está marcado para ir a audiencias';
    if (!e || e === 'Licencia') return 'está de licencia';
    if (defensora_(p) && a.Hora < DESDE_DEFENSORA) return 'va desde las 9:30';
    if (e === 'Remoto' && enPersona(a)) return 'está en home office';
    return '';
  }
  function mismo(i, j) { return (!!x[i].a['Expte.'] && x[i].a['Expte.'] === x[j].a['Expte.']) || (!!x[i].caso && x[i].caso === x[j].caso); }
  function choca(i, j) { return i !== j && x[i].a.Hora === x[j].a.Hora && !mismo(i, j); }
  var quien = x.map(function (y) { var p = y.a['ID asignado']; return p === NO_VAMOS ? NO_VAMOS : p ? porId[p] || NO_VAMOS : null; }), fijas = quien.map(Boolean);
  // Lo que ya dice el mail y los casos que siempre lleva la Defensora.
  x.forEach(function (y, i) { if (!fijas[i] && y.va && !impide(i, y.va)) { quien[i] = y.va; y.fija = true; } else if (!fijas[i] && y.defensora && def && !impide(i, def)) { quien[i] = def; y.fija = true; } });
  var libres = []; x.forEach(function (y, i) { if (!fijas[i] && !y.fija) libres.push(i); });
  var puede = x.map(function (y, i) { return equipo.filter(function (p) { return !impide(i, p); }); });

  function costo() {
    var c = 0, n = {}, total = 0; equipo.forEach(function (p) { n[p.ID] = 0; });
    quien.forEach(function (p, i) {
      if (p === NO_VAMOS) return;
      total++;
      if (!p) { c += 200 + (x[i].nino ? 40 : 0) + (x[i].legalidad ? 20 : 0) - (x[i].patrimonial ? 20 : 0); }
      else if (n[p.ID] !== undefined) n[p.ID]++;
      var y = x[i], D = p && defensora_(p);
      for (var j = i + 1; j < quien.length; j++) {
        var o = quien[j], igual = mismo(i, j);
        if (o === p && p) {
          if (choca(i, j)) c += 500;
          else if (!igual && enPersona(y.a) && enPersona(x[j].a) && y.a['Conexión'] !== x[j].a['Conexión']) { var dt = min(x[j].a.Hora) - min(y.a.Hora), lejos = /inmigra/i.test(y.a['Conexión']) !== /inmigra/i.test(x[j].a['Conexión']); if (dt < 30 || (lejos && dt <= 60)) c += 12; }
        } else if (igual && o !== p && o !== NO_VAMOS) c += 70; // el mismo expediente, la misma persona
      }
      if (!p || fijas[i] || y.fija) return;
      if (y.legalidad && D) c += 45;
      if (otros.indexOf(p) >= 0) c += y.legalidad ? 60 : 25; // los demás marcados, cuando la Defensora y los Secretarios no alcanzan
      if (y.nino && !D && def && !impide(i, def)) c += 40;
      if (!D && y.desp && secretario_(y.desp) && y.desp !== p) c += 9;
      if (y.previa && equipo.indexOf(y.previa) >= 0 && y.previa !== p) c += 8;
      if (!D && y.visa && y.visa !== p.ID) c += 2;
    });
    var s = secs.filter(function (p) { return estado[p.ID] && estado[p.ID] !== 'Licencia'; }).map(function (p) { return n[p.ID]; });
    if (def && estado[def.ID] && estado[def.ID] !== 'Licencia') {
      var ideal = total <= 3 ? total : Math.ceil(total / 2), nd = n[def.ID];
      c += nd < ideal ? (ideal - nd) * 11 : (nd - ideal) * 14;
      s.forEach(function (k) { if (k > nd) c += (k - nd) * 30; }); // ningún secretario supera a la Defensora
    }
    if (s.length > 1) c += Math.pow(Math.max.apply(null, s) - Math.min.apply(null, s), 2) * 3; // parejos entre ellos
    return c;
  }
  // Arranque ordenado y mejoras de a una y de a dos hasta que ningún cambio conviene.
  libres.forEach(function (i) { var m = null, mejor = Infinity; puede[i].forEach(function (p) { quien[i] = p; var c = costo(); if (c < mejor) { mejor = c; m = p; } }); quien[i] = m; });
  var actual = costo(), sigue = true;
  for (var v = 0; sigue && v < 30; v++) {
    sigue = false;
    libres.forEach(function (i) { var q = quien[i]; puede[i].concat(null).forEach(function (p) { quien[i] = p; var c = costo(); if (c < actual) { actual = c; q = p; sigue = true; } }); quien[i] = q; });
    for (var a = 0; a < libres.length; a++) for (var b = a + 1; b < libres.length; b++) {
      var i = libres[a], j = libres[b], qi = quien[i], qj = quien[j];
      puede[i].concat(null).forEach(function (pi) { puede[j].concat(null).forEach(function (pj) { quien[i] = pi; quien[j] = pj; var c = costo(); if (c < actual) { actual = c; qi = pi; qj = pj; sigue = true; } }); });
      quien[i] = qi; quien[j] = qj;
    }
  }

  var r = {};
  x.forEach(function (y, i) {
    if (fijas[i]) return;
    var p = quien[i], D = p && defensora_(p), m = [];
    function noPuede(q) { var s = impide(i, q); if (s) return s; return x.some(function (z, j) { return quien[j] === q && choca(i, j); }) ? 'tiene otra a la misma hora' : ''; }
    if (!equipo.length) { r[y.a.ID] = { persona: '', motivo: 'No hay nadie marcado para ir a audiencias en Usuarios y permisos.' }; return; }
    if (!p) { r[y.a.ID] = { persona: '', motivo: 'Nadie libre: ' + equipo.map(function (q) { return alias(q) + ' ' + (noPuede(q) || 'ya tiene varias'); }).join(', ') + '.' }; return; }
    var hermana = x.filter(function (z, j) { return j !== i && mismo(i, j) && quien[j] === p; })[0];
    if (y.va === p) m.push('Lo indica el mail');
    else if (y.va) m.push('El mail indica a ' + alias(y.va) + ', pero ' + impide(i, y.va));
    if (y.fija && y.va !== p) m.push('Este caso lo lleva siempre la Defensora');
    if (D && y.nino && !y.fija) m.push('Se escucha al niño (art. 12 CDN)');
    if (y.legalidad) m.push(D ? 'Es un control de legalidad, pero ' + (secs.some(function (q) { return !noPuede(q); }) ? 'así ningún Secretario la supera' : 'no hay un Secretario libre') : otros.indexOf(p) >= 0 ? 'Es un control de legalidad, pero no hay un Secretario libre' : 'Control de legalidad: va un Secretario');
    if (!D && def && !y.legalidad && !y.fija && y.va !== p) { var s = noPuede(def); if (s) m.push('La Defensora ' + s); }
    if (y.desp === p) m.push('Es quien lo despacha');
    if (y.previa === p) m.push('Fue a la anterior');
    if (hermana) m.push('Mismo expediente que la de las ' + hermana.a.Hora.replace(/^0/, ''));
    if (!m.length && y.visa === p.ID) m.push('Visa lo de ' + (y.desp.Alias || y.desp.Nombres));
    if (!m.length) m.push(D ? 'Prioridad de la Defensora' : otros.indexOf(p) >= 0 ? 'Para que no quede sin cubrir' : 'Para repartir parejo');
    if (!D) secs.forEach(function (q) { if (q === p) return; var s = noPuede(q); if (s && (s !== 'tiene otra a la misma hora' || q === y.desp || q === y.previa)) m.push(alias(q) + ' ' + s); });
    r[y.a.ID] = { persona: p.ID, motivo: m.join('. ') + '.' };
  });
  return r;
}

/* ----- Lo que ve la página ----- */

/** Las propias son las que tiene asignadas o las que despacha. */
function esPropia_(ctx, a) {
  if (a['ID asignado'] === ctx.persona.ID) return true;
  return texto_(a.Despachante).split('/').some(function (t) { var p = personaAud_(ctx.padron, t.replace(/se notific.*/i, '')); return p && p.ID === ctx.persona.ID; });
}

/** b: { desde, hasta }: hasta 31 días. Sin fechas, hoy. */
function verAudiencias_(ctx, b) {
  var hoy = Utilities.formatDate(new Date(), TZ_AUD, 'yyyy-MM-dd'), desde = b.desde ? fecha_(b.desde) : fecha_(hoy), hasta = b.hasta ? fecha_(b.hasta) : desde;
  if (hasta.serie < desde.serie || hasta.serie - desde.serie > 31) throw aviso_('Revisá las fechas.');
  var nivel = ctx.perfil.secciones.filter(function (s) { return s.seccion === SECCION_AUD; })[0].nivel, todas = NIVELES.indexOf(nivel) >= NIVELES.indexOf('Ver todo'), edita = nivel === 'Ver y editar';
  var d = leerAud_(), ho = leerHomeOffice_(ctx.padron), lic = leerLicencias_(), dias = {}, propuesta = {}, vivas = d.lista.filter(function (a) { return !a.Estado; });
  var lista = vivas.filter(function (a) { return a.Fecha >= desde.iso && a.Fecha <= hasta.iso; });
  for (var s = desde.serie; s <= hasta.serie; s++) {
    var f = iso_(s), n = fecha_(f).dia, delDia = lista.filter(function (a) { return a.Fecha === f; }), cs = d.correos.filter(function (c) { return c.fecha === f; }), e = disponibles_(ctx.padron, ho, lic, f);
    var libre = ho.fechas.filter(function (x) { return x.tipo === 'No laborable' && x.desde <= f && x.hasta >= f; })[0], ultimo = cs[cs.length - 1];
    if ((n === 0 || n === 6) && !delDia.length) continue;
    dias[f] = { libre: libre ? libre.detalle || 'No laborable' : '', turno: ho.fechas.some(function (x) { return x.tipo === 'Turno' && x.desde <= f && x.hasta >= f; }), avisos: ultimo ? ultimo.avisos : [], recibido: ultimo ? ultimo.recibido : '' };
    if (!edita) continue;
    dias[f].gente = e;
    dias[f].sueltas = [].concat.apply([], cs.map(function (c) { return c.adjuntos; })).filter(function (x) { return x.enlace && !delDia.some(function (a) { return a.Archivos.indexOf(x.enlace) >= 0; }); });
    if (f >= hoy) { // lo pasado no se reparte
      var p = proponer_(ctx.padron, delDia, e, d.visado, vivas);
      for (var k in p) propuesta[k] = p[k];
    }
  }
  return {
    hoy: hoy, desde: desde.iso, hasta: hasta.iso, dias: dias, propuesta: propuesta, conDrive: typeof Drive !== 'undefined',
    audiencias: lista.filter(function (a) { return todas || esPropia_(ctx, a); }).map(function (a) {
      var o = { id: a.ID, asignado: a['ID asignado'], quien: a.Asignado, archivos: archivos_(a.Archivos), revisar: edita ? a['A revisar'].split('\n').filter(String) : [], mia: a['ID asignado'] === ctx.persona.ID };
      EDITA_AUD.forEach(function (c) { o[c] = a[c]; });
      if (a['Qué pasó']) {
        var y = a['Nueva audiencia'] && vivas.filter(function (x) { return x.ID === a['Nueva audiencia']; })[0];
        o.res = { paso: a['Qué pasó'], texto: a.Resultado, cargo: a['Cargó'], fecha: y ? y.Fecha : '', hora: y ? y.Hora : '' };
      }
      return o;
    }).sort(function (a, b) { return a.Fecha + a.Hora < b.Fecha + b.Hora ? -1 : a.Fecha + a.Hora > b.Fecha + b.Hora ? 1 : 0; }),
    personas: ctx.padron.personas.filter(function (p) { return (edita && vaAAudiencias_(p)) || lista.some(function (a) { return a['ID asignado'] === p.ID; }); }).map(function (p) {
      return { id: p.ID, alias: p.Alias || p.Nombres, nombre: defensora_(p) ? p.Nombres.split(' ')[0] : p.Alias || p.Nombres, completo: p.Nombres + ' ' + p.Apellido, va: vaAAudiencias_(p), grupo: defensora_(p) ? 0 : secretario_(p) ? 1 : 2 };
    }).sort(function (a, b) { return a.grupo - b.grupo; }),
    // Para que la página sepa qué mails ya están y qué fichas faltan traer.
    proximas: proximasAud_(ctx, vivas, hoy, todas),
    correos: edita ? d.correos.slice(-60).map(function (c) { return { msg: c.msg, faltan: c.adjuntos.filter(function (x) { return !x.enlace; }).map(function (x) { return x.nombre; }) }; }) : []
  };
}

/** Resumen de los próximos días para los avisos del menú. */
function proximasAud_(ctx, lista, hoy, todas) {
  var tope = iso_(fecha_(hoy).serie + 5);
  return lista.filter(function (a) { return !a.Estado && a.Fecha >= hoy && a.Fecha <= tope && (todas || esPropia_(ctx, a)); }).map(function (a) {
    return { Fecha: a.Fecha, Hora: a.Hora, mia: a['ID asignado'] === ctx.persona.ID, asignada: !!a['ID asignado'], noVamos: a['ID asignado'] === NO_VAMOS, falta: a.Ficha === 'Pendiente' };
  }).sort(function (a, b) { return a.Fecha + a.Hora < b.Fecha + b.Hora ? -1 : 1; });
}
/** Lo mismo al ingresar. Si no se puede leer, el ingreso sigue igual. */
function proximasAudiencias_(ctx) {
  var s = ctx.perfil.secciones.filter(function (x) { return x.seccion === SECCION_AUD; })[0];
  if (!s || !PropertiesService.getScriptProperties().getProperty('audienciasId')) return [];
  try { return proximasAud_(ctx, leerAud_().lista, Utilities.formatDate(new Date(), TZ_AUD, 'yyyy-MM-dd'), NIVELES.indexOf(s.nivel) >= NIVELES.indexOf('Ver todo')); }
  catch (err) { console.error(err.stack || err); return []; }
}

/* ----- Números para Estadísticas ----- */

/** Todas las audiencias en forma breve. Con "Lo propio" en Estadísticas, solo las de cada uno. */
ACCIONES.audienciasNumeros = function (ctx) {
  exigir_(ctx, 'Estadísticas', 'Lo propio');
  var nivel = ctx.perfil.secciones.filter(function (s) { return s.seccion === 'Estadísticas'; })[0].nivel, todas = NIVELES.indexOf(nivel) >= NIVELES.indexOf('Ver todo');
  var porId = {}, nick = {}; ctx.padron.personas.forEach(function (p) { porId[p.ID] = p; });
  function despachante(t) { // el que lo lleva, con el nombre que usa la planilla de Ingresos y Egresos
    if (t in nick) return nick[t];
    var u = texto_(texto_(t).split('/').pop().replace(/\(.*$/, '')), p = despachanteReal_(ctx.padron, u);
    if (!p && u.indexOf(',') > 0) p = ctx.padron.personas.filter(function (x) { return norm_(x.Apellido) === norm_(u.split(',')[0]); })[0];
    return (nick[t] = p ? p['Nick Despacho'] || p.Alias || p.Nombres : u);
  }
  // Antes se anotaba "En Defe" o "Trabajo 79" en el lugar del juzgado
  function juzgado(a) { var n = (a.Juzgado.match(/\d+/) || [])[0]; return /defe/i.test(a.Juzgado) ? '' : !n ? a.Juzgado : /trab/i.test(a.Juzgado) ? 'Trab. ' + n : n; }
  function modalidad(a) { return /defe/i.test(a.Juzgado) || /^\s*entrevista/i.test(a.Objeto) ? 'Entrevista' : a.Modalidad; }
  return {
    todas: todas,
    filas: leerAud_().lista.filter(function (a) { return !a.Estado && (todas || esPropia_(ctx, a)); }).map(function (a) {
      var p = porId[a['ID asignado']];
      return [a.Fecha, a.Hora, juzgado(a), modalidad(a), a['Carátula'], a.Objeto, despachante(a.Despachante), a['ID asignado'] === NO_VAMOS ? NO_VAMOS : p ? p.Alias || p.Nombres : a.Asignado];
    })
  };
};

/* ----- Migración de la Web de audiencias (se ejecuta desde el editor) ----- */

var ORIGEN_WEB = 'web:', ID_AFUERA = 'EX'; // EX = fue alguien que ya no está en el padrón, o fueron dos

/** Lee, sin tocarlas, las planillas "Audiencias DD-MM-AAAA" de días anteriores a hoy. No trae fichas ni enlaces a documentos. */
function leerWebAud_(padron, avisos) {
  var raiz = PropertiesService.getScriptProperties().getProperty('audienciasDiaId'), hoy = Utilities.formatDate(new Date(), TZ_AUD, 'yyyy-MM-dd'), dias = {};
  function listar(q) {
    var l = [], t; do { var r = Drive.Files.list({ q: q + ' and trashed = false', fields: 'nextPageToken,files(id,name,parents)', pageSize: 1000, pageToken: t }); l = l.concat(r.files || []); t = r.nextPageToken; } while (t);
    return l;
  }
  var carpetas = {}; listar("'" + raiz + "' in parents and mimeType = 'application/vnd.google-apps.folder'").forEach(function (c) { carpetas[c.id] = c.name; });
  listar("name contains 'Audiencias' and mimeType = 'application/vnd.google-apps.spreadsheet'").forEach(function (x) {
    var m = x.name.match(/^Audiencias (\d{2})-(\d{2})-(\d{4})$/); if (!m || !(x.parents || []).some(function (p) { return carpetas[p]; })) return;
    var f = m[3] + '-' + m[2] + '-' + m[1]; if (f >= hoy) return;
    if (dias[f]) { avisos.push('Dos planillas del ' + f); return; }
    dias[f] = x.id;
  });
  var l = [];
  Object.keys(dias).sort().forEach(function (f) {
    Utilities.sleep(1100); // Google admite 60 lecturas por minuto
    var v = Sheets.Spreadsheets.Values.get(dias[f], 'A1:K300', { valueRenderOption: 'UNFORMATTED_VALUE' }).values || [], cab = (v[0] || []).map(texto_), n = 0;
    COLS_DIA.slice(0, 9).forEach(function (c) { if (cab.indexOf(c) < 0) avisos.push(f + ': falta la columna ' + c); });
    v.slice(1).forEach(function (r) {
      function de(c) { var i = cab.indexOf(c); return i < 0 ? '' : r[i]; }
      if (!texto_(de('Carátula')) && !texto_(de('Expte.'))) return;
      l.push(deLaWeb_(padron, f, de, avisos)); n++;
    });
    if (!n) avisos.push(f + ': sin audiencias');
  });
  return l;
}
/** Una fila de la planilla vieja con las columnas del panel. */
function deLaWeb_(padron, f, de, avisos) {
  var a = {}, h = de('Hora'), m; COLS_AUD.forEach(function (c) { a[c] = ''; });
  a.Fecha = f; a.Correo = ORIGEN_WEB + f;
  if (typeof h === 'number') a.Hora = new Date(Math.round((h % 1) * 1440) * 60000).toISOString().slice(11, 16);
  else if ((m = texto_(h).match(/^(\d{1,2})[:.](\d{2})/))) a.Hora = hora_(m[1], m[2]);
  else avisos.push(f + ': hora "' + texto_(h) + '"');
  ['Juzgado', 'Carátula', 'Expte.', 'Objeto', 'Despachante'].forEach(function (c) { a[c] = limpio_(de(c)); });
  var mod = norm_(de('Modalidad')); a.Modalidad = MODALIDADES_AUD.filter(function (x) { return mod.indexOf(norm_(x)) === 0; })[0] || (/mixt|semi|hibrid/.test(mod) ? 'Mixta' : /zoom|meet|remot/.test(mod) ? 'Virtual' : /entrevista/.test(mod + ' ' + norm_(de('Objeto'))) ? 'Entrevista' : '');
  if (!a.Modalidad) avisos.push(f + ' ' + a.Hora + ': modalidad "' + texto_(de('Modalidad')) + '"');
  var c = texto_(de('Conexión')); m = c.match(/^ID:?\s*([\d ]{9,})(?:\s*·\s*(.*))?$/i);
  if (m) { a['Conexión'] = 'Zoom ' + m[1].replace(/ /g, ''); a['Código'] = limpio_(texto_(m[2]).replace(/^(?:c[oó]digo|contraseña|clave)(?: de acceso)?:?\s*/i, '')); }
  else a['Conexión'] = /drive\.google|docs\.google/.test(c) ? '' : c.replace(/^(?:Direcci[oó]n|Meet):\s*/i, '');
  var q = texto_(de('Asignado')), p, dos;
  if (/^ver\s/i.test(q)) { avisos.push(f + ' ' + a.Hora + ': "' + q + '" queda sin asignar'); q = ''; }
  if (/^no(\s|$)/i.test(q)) { a['ID asignado'] = NO_VAMOS; a.Asignado = 'No vamos'; }
  else if (q) {
    p = /polverini/i.test(q) ? padron.personas.filter(defensora_)[0] : personaAud_(padron, (q.match(/\(([^)]+)\)/) || [])[1] || q);
    if (!p) { // fueron dos: "Sole y Facu"
      dos = q.split(/\s*\/\s*|\s+y\s+/).map(function (x) { return personaAud_(padron, x); });
      if (dos.length > 1 && dos.every(Boolean)) { a['ID asignado'] = ID_AFUERA; a.Asignado = dos.map(function (x) { return x.Alias || x.Nombres; }).join(' y '); return a; }
    }
    a['ID asignado'] = p ? p.ID : ID_AFUERA; a.Asignado = p ? p.Alias || p.Nombres : q;
    if (!p) avisos.push('Asignado fuera del padrón: ' + q);
  } else avisos.push(f + ' ' + a.Hora + ': sin asignado');
  return a;
}
/** Suma al panel lo que falta. A lo que ya está solo le completa quién fue, si no lo tenía. */
function migrarWebAud_(escribir) {
  var padron = leerPadron_(), avisos = [], web = leerWebAud_(padron, avisos), d = leerAud_(), usadas = {}, nuevas = [], completadas = [], iguales = 0;
  function n(t) { return norm_(t).replace(/[^a-z0-9]/g, ''); }
  web.forEach(function (x) {
    var y = null, dia = d.lista.filter(function (a) { return a.Fecha === x.Fecha && !usadas[a.ID]; });
    [['Hora', 'Expte.', 'Carátula'], ['Hora', 'Expte.'], ['Hora', 'Carátula'], ['Expte.', 'Objeto'], ['Hora', 'Juzgado']].forEach(function (cs) {
      if (!y) y = dia.filter(function (a) { return cs.every(function (c) { return n(a[c]) && n(a[c]) === n(x[c]); }); })[0];
    });
    if (!y) y = dia.filter(function (a) { return a.Hora && a.Hora === x.Hora && ![a.Juzgado, a['Expte.'], x.Juzgado, x['Expte.']].some(n); })[0]; // las que no son de un juzgado
    if (!y) { nuevas.push(x); return; }
    usadas[y.ID] = true;
    if (y.Estado) return;
    if (!y['ID asignado'] && x['ID asignado']) { y['ID asignado'] = x['ID asignado']; y.Asignado = x.Asignado; completadas.push(y); }
    else if (y['ID asignado'] !== x['ID asignado']) avisos.push('Distinto asignado: ' + x.Fecha + ' ' + x.Hora + ' Jdo. ' + x.Juzgado + ': panel ' + y.Asignado + ', web ' + x.Asignado);
    else iguales++;
  });
  if (escribir && (nuevas.length || completadas.length)) {
    escribirAud_(completadas); agregarAud_(d, nuevas);
    registrar_({ persona: { Alias: 'Migración' }, correo: 'desde el editor' }, [['Audiencias migradas', 'Web de audiencias', '', nuevas.length + ' nuevas, ' + completadas.length + ' completadas']]);
  }
  var c = {}; avisos.forEach(function (t) { c[t] = (c[t] || 0) + 1; });
  console.log((escribir ? 'MIGRADO' : 'ENSAYO') + ': ' + web.length + ' leídas, ' + nuevas.length + ' nuevas, ' + completadas.length + ' completadas, ' + iguales + ' iguales. Días nuevos con filas en el panel: ' +
    nuevas.filter(function (x) { return d.lista.some(function (a) { return a.Fecha === x.Fecha; }); }).map(function (x) { return x.Fecha + ' ' + x.Hora + ' ' + x.Juzgado; }).join('; '));
  console.log(Object.keys(c).map(function (t) { return t + (c[t] > 1 ? ' (' + c[t] + ')' : ''); }).join('\n') || 'Sin avisos');
  return { nuevas: nuevas, completadas: completadas };
}
function ensayarMigracion() { migrarWebAud_(false); }
function migrarAudiencias() { migrarWebAud_(true); }
