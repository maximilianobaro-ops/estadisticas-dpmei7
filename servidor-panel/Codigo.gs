/**
 * Panel DPMEI 7 · servidor.
 * Proyecto de Apps Script independiente. Se implementa como aplicación web que corre con la cuenta
 * dueña del padrón; cada persona se identifica con su propia cuenta de Google.
 * Todos los permisos se controlan acá: la página solo muestra lo que el servidor le manda.
 */

var CFG = {
  // ID del padrón: propiedad de script "padronId" (Configuración del proyecto → Propiedades).
  CLIENT_ID: '712318095805-kn9nb8vd23uai5bb4dv5an1diet29stv.apps.googleusercontent.com',
  DIAS_SESION: 30,
  // Etapa de prueba: solo entran quienes tienen el rol Administrador. Poner en false para abrirlo a la oficina.
  SOLO_ADMINISTRADORES: true,
  // Último número de ID usado en la carga inicial del padrón (los ID no se reutilizan).
  ULTIMO_ID: 21
};

var ROLES = ['Despachante', 'Mesa de Entradas', 'Prosecretario', 'Secretario', 'Defensora', 'Administrador'];
var NIVELES = ['Sin acceso', 'Lo propio', 'Solo ausencias', 'Ver todo', 'Ver y editar']; // de menor a mayor
var CAMPOS = ['Apellido', 'Nombres', 'Alias', 'Cargo', 'Estado', 'Cuenta de Google', 'Correo MPD', 'Nick Despacho', 'Nick Firma', 'A confirmar'];
var SECCION_USUARIOS = 'Usuarios y permisos';

/** Error con un mensaje que se le puede mostrar al usuario. */
function aviso_(msg, extra) {
  var e = new Error(msg); e.publico = true;
  for (var k in (extra || {})) e[k] = extra[k];
  return e;
}

function doGet() {
  return ContentService.createTextOutput('Panel DPMEI 7: servidor activo.');
}

function doPost(e) {
  var r;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var correo = body.token ? verificarToken_(body.token) : leerSesion_(body.sesion);
    if (!correo) throw aviso_('Tu sesión venció o no es válida. Volvé a ingresar.', { reingresar: true });
    r = atender_(correo, body);
    r.sesion = crearSesion_(correo); // se renueva con cada pedido
  } catch (err) {
    if (!err.publico) console.error(err.stack || err);
    r = { error: err.publico ? err.message : 'El servidor no pudo completar el pedido. Probá de nuevo en un momento.' };
    if (err.reingresar) r.reingresar = true;
    if (err.conflicto) r.conflicto = true;
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

var ACCIONES = {
  entrar: function (ctx) { return ctx.perfil; },
  usuarios: function (ctx) { exigir_(ctx, SECCION_USUARIOS, 'Ver todo'); return listarUsuarios_(ctx); },
  guardarPersona: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarPersona_(identificar_(ctx.correo), b); }); },
  guardarPermiso: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarPermiso_(identificar_(ctx.correo), b); }); }
};

function atender_(correo, body) {
  var accion = String(body.accion || 'entrar');
  if (!Object.prototype.hasOwnProperty.call(ACCIONES, accion)) throw aviso_('Acción desconocida.');
  return ACCIONES[accion](identificar_(correo), body);
}

/* ===== Identidad y permisos ===== */

/** Lee el padrón y arma el contexto de quien pide. Se hace en cada pedido: una baja corta el acceso al instante. */
function identificar_(correo) {
  var padron = leerPadron_();
  var p = padron.personas.filter(function (x) { return x['Cuenta de Google'].toLowerCase() === correo && x.Estado === 'Activo'; })[0];
  var negado = 'Tu cuenta (' + correo + ') no está habilitada para usar el panel.';
  if (!p) throw aviso_(negado, { reingresar: true });
  if (CFG.SOLO_ADMINISTRADORES && p.roles.indexOf('Administrador') < 0) throw aviso_('El panel todavía está en prueba. Te van a avisar cuando esté disponible.', { reingresar: true });
  var secciones = padron.permisos.map(function (s) {
    // Los permisos de varios roles se suman: se informan todos los niveles y el más alto.
    var niveles = p.roles.map(function (r) { return s.niveles[r]; }).filter(function (n) { return NIVELES.indexOf(n) > 0; });
    var max = niveles.reduce(function (m, n) { return Math.max(m, NIVELES.indexOf(n)); }, 0);
    return { seccion: s.seccion, nivel: NIVELES[max], niveles: niveles.filter(function (n, i) { return niveles.indexOf(n) === i; }) };
  }).filter(function (s) { return s.nivel !== 'Sin acceso'; });
  return {
    correo: correo, persona: p, padron: padron,
    perfil: {
      usuario: { id: p.ID, nombre: p.Nombres, apellido: p.Apellido, alias: p.Alias, cargo: p.Cargo, roles: p.roles },
      secciones: secciones, enPrueba: CFG.SOLO_ADMINISTRADORES
    }
  };
}

function exigir_(ctx, seccion, nivel) {
  var s = ctx.perfil.secciones.filter(function (x) { return x.seccion === seccion; })[0];
  if (!s || NIVELES.indexOf(s.nivel) < NIVELES.indexOf(nivel)) throw aviso_('No tenés permiso para esta acción.');
}

/* ===== Padrón ===== */

function padronId_() {
  var id = PropertiesService.getScriptProperties().getProperty('padronId');
  if (!id) throw new Error('Falta la propiedad de script padronId.');
  return id;
}

function leerPadron_() {
  var r = Sheets.Spreadsheets.Values.batchGet(padronId_(), {
    ranges: ["'Personas'!A1:Z", "'Permisos'!A1:Z"], valueRenderOption: 'UNFORMATTED_VALUE'
  }).valueRanges;
  var v = r[0].values || [], cab = (v[0] || []).map(texto_);
  ['ID', 'Estado', 'Cuenta de Google'].concat(ROLES).forEach(function (c) {
    if (cab.indexOf(c) < 0) throw new Error('Falta la columna "' + c + '" en Personas.');
  });
  var personas = [];
  for (var i = 1; i < v.length; i++) {
    var o = { fila: i + 1 };
    cab.forEach(function (c, j) { if (c && ROLES.indexOf(c) < 0) o[c] = texto_(v[i][j]); });
    if (!o.ID) continue;
    o.roles = ROLES.filter(function (rol) { return v[i][cab.indexOf(rol)] === true; });
    personas.push(o);
  }
  var w = r[1].values || [], cabP = (w[0] || []).map(texto_), permisos = [];
  for (var k = 1; k < w.length && texto_(w[k][0]); k++) { // la tabla termina en la primera fila vacía
    var niveles = {};
    ROLES.forEach(function (rol) { niveles[rol] = texto_(w[k][cabP.indexOf(rol)]) || 'Sin acceso'; });
    permisos.push({ seccion: texto_(w[k][0]), fila: k + 1, niveles: niveles });
  }
  return { cab: cab, filas: v.length, personas: personas, cabP: cabP, permisos: permisos };
}

function texto_(x) { return x === null || x === undefined ? '' : String(x).trim(); }
function letra_(i) { return i < 26 ? String.fromCharCode(65 + i) : letra_(Math.floor(i / 26) - 1) + letra_(i % 26); }
function nombre_(p) { return p.ID + ' ' + p.Apellido + ', ' + p.Nombres; }

function listarUsuarios_(ctx) {
  var reg = Sheets.Spreadsheets.Values.get(padronId_(), "'Registro'!A2:F", { valueRenderOption: 'FORMATTED_VALUE' }).values || [];
  return {
    roles: ROLES, niveles: NIVELES,
    personas: ctx.padron.personas.map(function (p) {
      var o = { ID: p.ID, roles: p.roles };
      CAMPOS.forEach(function (c) { o[c] = p[c] || ''; });
      return o;
    }),
    permisos: ctx.padron.permisos.map(function (s) { return { seccion: s.seccion, niveles: s.niveles }; }),
    registro: reg.slice(-100).reverse()
  };
}

function conCandado_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw aviso_('Hay otro cambio en curso. Probá de nuevo en unos segundos.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** b: { id (vacío = alta), antes: {campo: valor}, cambios: {campo: valor} }. Los roles van como campos con true/false. */
function guardarPersona_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); // de nuevo, con el padrón leído dentro del candado
  var pad = ctx.padron, alta = !b.id, cambios = {}, antes = b.antes || {};
  Object.keys(b.cambios || {}).forEach(function (c) {
    if (ROLES.indexOf(c) >= 0) cambios[c] = b.cambios[c] === true;
    else if (CAMPOS.indexOf(c) >= 0) cambios[c] = texto_(b.cambios[c]).slice(0, 300);
    else throw aviso_('Campo desconocido.');
  });
  var p = alta ? { roles: [], Estado: 'Activo' } : pad.personas.filter(function (x) { return x.ID === b.id; })[0];
  if (!p) throw aviso_('Esa persona ya no está en el padrón. Actualizá la página.', { conflicto: true });
  function actual(c) { return ROLES.indexOf(c) >= 0 ? p.roles.indexOf(c) >= 0 : (p[c] || ''); }
  if (alta) { if (!cambios.Estado) cambios.Estado = 'Activo'; }
  else {
    Object.keys(cambios).forEach(function (c) {
      if (Object.prototype.hasOwnProperty.call(antes, c) && antes[c] !== actual(c)) throw aviso_('Otra persona modificó "' + c + '" mientras lo editabas. Actualizá y volvé a intentar.', { conflicto: true });
      if (cambios[c] === actual(c)) delete cambios[c];
    });
    if (!Object.keys(cambios).length) return listarUsuarios_(ctx);
  }
  function queda(c) { return Object.prototype.hasOwnProperty.call(cambios, c) ? cambios[c] : actual(c); }

  if (!queda('Apellido') || !queda('Nombres')) throw aviso_('Completá apellido y nombres.');
  if (['Activo', 'Inactivo'].indexOf(queda('Estado')) < 0) throw aviso_('El estado tiene que ser Activo o Inactivo.');
  ['Cuenta de Google', 'Correo MPD'].forEach(function (c) {
    if (!cambios[c]) return;
    cambios[c] = cambios[c].toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cambios[c])) throw aviso_('"' + cambios[c] + '" no es un correo válido.');
    var otro = pad.personas.filter(function (x) { return x !== p && x[c].toLowerCase() === cambios[c]; })[0];
    if (otro) throw aviso_('Ese correo ya lo tiene ' + otro.Nombres + ' ' + otro.Apellido + '.');
  });
  if (!alta && p.ID === ctx.persona.ID && (queda('Estado') !== 'Activo' || !queda('Administrador') || queda('Cuenta de Google').toLowerCase() !== ctx.correo)) {
    throw aviso_('No podés quitarte a vos mismo el acceso de administrador. Tiene que hacerlo otro administrador.');
  }

  var fila = p.fila;
  if (alta) {
    p.ID = nuevoId_(pad); fila = pad.filas + 1;
    p.Apellido = cambios.Apellido; p.Nombres = cambios.Nombres;
    ROLES.forEach(function (r) { if (!(r in cambios)) cambios[r] = false; });
    // La fila nueva toma el formato y los desplegables de la primera.
    var hoja = Sheets.Spreadsheets.get(padronId_(), { fields: 'sheets.properties' }).sheets.filter(function (h) { return h.properties.title === 'Personas'; })[0].properties.sheetId;
    function rango(f) { return { sheetId: hoja, startRowIndex: f - 1, endRowIndex: f, startColumnIndex: 0, endColumnIndex: pad.cab.length }; }
    Sheets.Spreadsheets.batchUpdate({ requests: ['PASTE_FORMAT', 'PASTE_DATA_VALIDATION'].map(function (t) {
      return { copyPaste: { source: rango(2), destination: rango(fila), pasteType: t } };
    }) }, padronId_());
  }
  var data = Object.keys(cambios).concat(alta ? ['ID'] : []).filter(function (c) { return pad.cab.indexOf(c) >= 0; }).map(function (c) {
    return { range: "'Personas'!" + letra_(pad.cab.indexOf(c)) + fila, values: [[c === 'ID' ? p.ID : cambios[c]]] };
  });
  var lineas = alta
    ? [['Alta', nombre_(p), '', describir_(cambios)]]
    : Object.keys(cambios).map(function (c) { return [c === 'Estado' ? (cambios[c] === 'Activo' ? 'Reactivación' : 'Baja') : 'Cambio de ' + c, nombre_(p), siNo_(actual(c)), siNo_(cambios[c])]; });
  Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'RAW', data: data }, padronId_());
  registrar_(ctx, lineas);
  return listarUsuarios_(identificar_(ctx.correo));
}

function siNo_(v) { return v === true ? 'Sí' : v === false ? 'No' : v; }
function describir_(c) {
  var roles = ROLES.filter(function (r) { return c[r]; });
  return [c['Cuenta de Google'] || 'sin cuenta', roles.length ? roles.join(' + ') : 'sin rol'].join(' · ');
}
function nuevoId_(pad) {
  var pr = PropertiesService.getScriptProperties();
  var n = pad.personas.reduce(function (m, p) { return Math.max(m, parseInt(p.ID.replace(/\D/g, ''), 10) || 0); }, Math.max(CFG.ULTIMO_ID, +pr.getProperty('ultimoId') || 0)) + 1;
  pr.setProperty('ultimoId', String(n));
  return 'P' + (n < 10 ? '0' : '') + n;
}

/** b: { seccion, rol, antes, nivel } */
function guardarPermiso_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar');
  var s = ctx.padron.permisos.filter(function (x) { return x.seccion === b.seccion; })[0];
  if (!s || ROLES.indexOf(b.rol) < 0 || NIVELES.indexOf(b.nivel) < 0) throw aviso_('Permiso desconocido.');
  if (b.seccion === SECCION_USUARIOS && b.rol === 'Administrador') throw aviso_('El Administrador siempre conserva el acceso a esta sección.');
  if (b.antes !== s.niveles[b.rol]) throw aviso_('Ese permiso cambió mientras lo editabas. Actualizá y volvé a intentar.', { conflicto: true });
  if (b.nivel !== b.antes) {
    Sheets.Spreadsheets.Values.update({ values: [[b.nivel]] }, padronId_(), "'Permisos'!" + letra_(ctx.padron.cabP.indexOf(b.rol)) + s.fila, { valueInputOption: 'RAW' });
    registrar_(ctx, [['Permiso: ' + b.seccion, 'Rol ' + b.rol, b.antes, b.nivel]]);
  }
  return listarUsuarios_(identificar_(ctx.correo));
}

/** lineas: [[acción, persona, antes, después], …] */
function registrar_(ctx, lineas) {
  var p = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy,MM,dd,HH,mm,ss').split(',').map(Number);
  var serie = Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4], p[5]) / 86400000 + 25569; // fecha como número de Sheets
  var quien = (ctx.persona.Alias || ctx.persona.Nombres) + ' (' + ctx.correo + ')';
  Sheets.Spreadsheets.Values.append({ values: lineas.map(function (l) { return [serie, quien].concat(l); }) },
    padronId_(), "'Registro'!A1:F1", { valueInputOption: 'RAW', insertDataOption: 'OVERWRITE' });
}

/* ===== Sesión: "datos.firma" con HMAC-SHA256 y una clave guardada en las propiedades del script ===== */

function claveSesion_() {
  var pr = PropertiesService.getScriptProperties(), k = pr.getProperty('claveSesion');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('claveSesion', k); }
  return k;
}
function firmar_(txt) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(txt, claveSesion_())).replace(/=+$/, '');
}
function crearSesion_(correo) {
  var datos = Utilities.base64EncodeWebSafe(JSON.stringify({ c: correo, x: Date.now() + CFG.DIAS_SESION * 86400000 }), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return datos + '.' + firmar_(datos);
}
function leerSesion_(s) {
  if (typeof s !== 'string') return '';
  var partes = s.split('.');
  if (partes.length !== 2 || firmar_(partes[0]) !== partes[1]) return '';
  try {
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(partes[0])).getDataAsString('UTF-8'));
    return p.c && p.x > Date.now() ? String(p.c).toLowerCase() : '';
  } catch (err) { return ''; }
}

/** Verifica el ID token de Google (firma, vencimiento, destinatario) y devuelve el correo, o ''. */
function verificarToken_(token) {
  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) return '';
  var t = JSON.parse(resp.getContentText());
  if (t.aud !== CFG.CLIENT_ID || String(t.email_verified) !== 'true' || +t.exp * 1000 < Date.now()) return '';
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) return '';
  return String(t.email || '').toLowerCase();
}

/** Para correr una vez desde el editor: pide las autorizaciones y comprueba que el padrón se lea bien. */
function probar() {
  verificarToken_('x');
  var p = leerPadron_();
  console.log(p.personas.length + ' personas, ' + p.permisos.length + ' secciones.');
}
