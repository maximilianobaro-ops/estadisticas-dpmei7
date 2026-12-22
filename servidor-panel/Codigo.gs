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
  // Etapa de prueba: solo entran quienes pueden editar Usuarios y permisos. Poner en false para abrirlo a la oficina.
  SOLO_ADMINISTRADORES: true,
  // Último número de ID usado en la carga inicial del padrón (los ID no se reutilizan).
  ULTIMO_ID: 21
};

var ROL_FIJO = 'Administrador'; // el único que no se puede renombrar ni borrar
var NIVELES = ['Sin acceso', 'Lo propio', 'Solo ausencias', 'Ver todo', 'Ver y editar']; // de menor a mayor
var CAMPOS = ['Apellido', 'Nombres', 'Alias', 'Cargo', 'Estado', 'Cuenta de Google', 'Correo MPD', 'Roles', 'Nick Despacho', 'Nick Firma', 'A confirmar'];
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
  guardarPermiso: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarPermiso_(identificar_(ctx.correo), b); }); },
  guardarRol: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarRol_(identificar_(ctx.correo), b); }); },
  borrarRol: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return borrarRol_(identificar_(ctx.correo), b); }); }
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
  var secciones = accesos_(padron, p.roles);
  if (CFG.SOLO_ADMINISTRADORES && !administra_(padron, p.roles)) throw aviso_('El panel todavía está en prueba. Te van a avisar cuando esté disponible.', { reingresar: true });
  return {
    correo: correo, persona: p, padron: padron,
    perfil: {
      usuario: { id: p.ID, nombre: p.Nombres, apellido: p.Apellido, alias: p.Alias, cargo: p.Cargo, roles: p.roles },
      secciones: secciones, enPrueba: CFG.SOLO_ADMINISTRADORES
    }
  };
}

/** Suma los accesos de varios roles: por sección, todos los niveles y el más alto. */
function accesos_(padron, nombres) {
  var roles = padron.roles.filter(function (r) { return nombres.indexOf(r.nombre) >= 0; });
  return padron.secciones.map(function (s) {
    var niveles = NIVELES.filter(function (n, i) { return i > 0 && roles.some(function (r) { return r.niveles[s] === n; }); });
    return { seccion: s, nivel: niveles[niveles.length - 1] || 'Sin acceso', niveles: niveles };
  }).filter(function (s) { return s.niveles.length; });
}
function administra_(padron, nombres) {
  return accesos_(padron, nombres).some(function (s) { return s.seccion === SECCION_USUARIOS && s.nivel === 'Ver y editar'; });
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
  ['ID', 'Estado', 'Cuenta de Google', 'Roles'].forEach(function (c) {
    if (cab.indexOf(c) < 0) throw new Error('Falta la columna "' + c + '" en Personas.');
  });
  var personas = [];
  for (var i = 1; i < v.length; i++) {
    var o = { fila: i + 1 };
    cab.forEach(function (c, j) { if (c) o[c] = texto_(v[i][j]); });
    o.roles = lista_(o.Roles); // en la celda van separados por coma
    if (o.ID) personas.push(o);
  }
  // Permisos: una fila por rol y una columna por sección. La tabla termina en la primera fila vacía.
  var w = r[1].values || [], secciones = (w[0] || []).slice(1).map(texto_).filter(String), roles = [];
  if (secciones.indexOf(SECCION_USUARIOS) < 0) throw new Error('Falta la columna "' + SECCION_USUARIOS + '" en Permisos.');
  for (var k = 1; k < w.length && texto_(w[k][0]); k++) {
    var niveles = {};
    secciones.forEach(function (s, j) { var n = texto_(w[k][j + 1]); niveles[s] = NIVELES.indexOf(n) > 0 ? n : 'Sin acceso'; });
    roles.push({ nombre: texto_(w[k][0]), fila: k + 1, niveles: niveles });
  }
  return { cab: cab, filas: v.length, personas: personas, secciones: secciones, roles: roles };
}

function lista_(t) { return texto_(t).split(',').map(texto_).filter(String); }
function texto_(x) { return x === null || x === undefined ? '' : String(x).trim(); }
function letra_(i) { return i < 26 ? String.fromCharCode(65 + i) : letra_(Math.floor(i / 26) - 1) + letra_(i % 26); }
function nombre_(p) { return p.ID + ' ' + p.Apellido + ', ' + p.Nombres; }

function listarUsuarios_(ctx) {
  var reg = Sheets.Spreadsheets.Values.get(padronId_(), "'Registro'!A2:F", { valueRenderOption: 'FORMATTED_VALUE' }).values || [];
  return {
    niveles: NIVELES, rolFijo: ROL_FIJO, secciones: ctx.padron.secciones,
    roles: ctx.padron.roles.map(function (r) { return { nombre: r.nombre, niveles: r.niveles }; }),
    personas: ctx.padron.personas.map(function (p) {
      var o = { ID: p.ID };
      CAMPOS.forEach(function (c) { o[c] = p[c] || ''; });
      return o;
    }),
    registro: reg.slice(-100).reverse()
  };
}

function conCandado_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw aviso_('Hay otro cambio en curso. Probá de nuevo en unos segundos.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** b: { id (vacío = alta), antes: {campo: valor}, cambios: {campo: valor} }.  */
function guardarPersona_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); // de nuevo, con el padrón leído dentro del candado
  var pad = ctx.padron, alta = !b.id, cambios = {}, antes = b.antes || {};
  Object.keys(b.cambios || {}).forEach(function (c) {
    if (CAMPOS.indexOf(c) >= 0) cambios[c] = texto_(b.cambios[c]).slice(0, 300);
    else throw aviso_('Campo desconocido.');
  });
  var p = alta ? { Estado: 'Activo' } : pad.personas.filter(function (x) { return x.ID === b.id; })[0];
  if (!p) throw aviso_('Esa persona ya no está en el padrón. Actualizá la página.', { conflicto: true });
  function actual(c) { return p[c] || ''; }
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
  if (cambios.Roles) {
    var pedidos = lista_(cambios.Roles), validos = pad.roles.map(function (r) { return r.nombre; }).filter(function (n) { return pedidos.indexOf(n) >= 0; });
    if (validos.length !== pedidos.length) throw aviso_('Alguno de esos roles ya no existe. Actualizá la página.', { conflicto: true });
    cambios.Roles = validos.join(', ');
  }
  ['Cuenta de Google', 'Correo MPD'].forEach(function (c) {
    if (!cambios[c]) return;
    cambios[c] = cambios[c].toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cambios[c])) throw aviso_('"' + cambios[c] + '" no es un correo válido.');
    var otro = pad.personas.filter(function (x) { return x !== p && x[c].toLowerCase() === cambios[c]; })[0];
    if (otro) throw aviso_('Ese correo ya lo tiene ' + otro.Nombres + ' ' + otro.Apellido + '.');
  });
  if (!alta && p.ID === ctx.persona.ID && (queda('Estado') !== 'Activo' || !administra_(pad, lista_(queda('Roles'))) || queda('Cuenta de Google').toLowerCase() !== ctx.correo)) {
    throw aviso_('No podés quitarte tu propio acceso de administrador ni cambiar tu cuenta. Tiene que hacerlo otro administrador.');
  }

  var fila = p.fila;
  if (alta) {
    p.ID = nuevoId_(pad); fila = pad.filas + 1;
    p.Apellido = cambios.Apellido; p.Nombres = cambios.Nombres;
    // La fila nueva toma el formato y los desplegables de la primera.
    copiarFormato_('Personas', fila, pad.cab.length);
  }
  var data = Object.keys(cambios).concat(alta ? ['ID'] : []).filter(function (c) { return pad.cab.indexOf(c) >= 0; }).map(function (c) {
    return { range: "'Personas'!" + letra_(pad.cab.indexOf(c)) + fila, values: [[c === 'ID' ? p.ID : cambios[c]]] };
  });
  var lineas = alta
    ? [['Alta', nombre_(p), '', describir_(cambios)]]
    : Object.keys(cambios).map(function (c) { return [c === 'Estado' ? (cambios[c] === 'Activo' ? 'Reactivación' : 'Baja') : 'Cambio de ' + c, nombre_(p), actual(c), cambios[c]]; });
  Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'RAW', data: data }, padronId_());
  registrar_(ctx, lineas);
  return listarUsuarios_(identificar_(ctx.correo));
}

function describir_(c) { return (c['Cuenta de Google'] || 'sin cuenta') + ' · ' + (c.Roles || 'sin rol'); }
function hojaId_(titulo) {
  return Sheets.Spreadsheets.get(padronId_(), { fields: 'sheets.properties' }).sheets.filter(function (h) { return h.properties.title === titulo; })[0].properties.sheetId;
}
/** Copia a una fila nueva el formato y los desplegables de la fila 2. */
function copiarFormato_(titulo, fila, columnas) {
  var hoja = hojaId_(titulo);
  function rango(f) { return { sheetId: hoja, startRowIndex: f - 1, endRowIndex: f, startColumnIndex: 0, endColumnIndex: columnas }; }
  Sheets.Spreadsheets.batchUpdate({ requests: ['PASTE_FORMAT', 'PASTE_DATA_VALIDATION'].map(function (t) {
    return { copyPaste: { source: rango(2), destination: rango(fila), pasteType: t } };
  }) }, padronId_());
}
function nuevoId_(pad) {
  var pr = PropertiesService.getScriptProperties();
  var n = pad.personas.reduce(function (m, p) { return Math.max(m, parseInt(p.ID.replace(/\D/g, ''), 10) || 0); }, Math.max(CFG.ULTIMO_ID, +pr.getProperty('ultimoId') || 0)) + 1;
  pr.setProperty('ultimoId', String(n));
  return 'P' + (n < 10 ? '0' : '') + n;
}

/* ===== Roles ===== */

function rolDe_(ctx, nombre) {
  var r = ctx.padron.roles.filter(function (x) { return x.nombre === nombre; })[0];
  if (!r) throw aviso_('Ese rol ya no existe. Actualizá la página.', { conflicto: true });
  return r;
}

/** b: { rol, seccion, antes, nivel } */
function guardarPermiso_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar');
  var r = rolDe_(ctx, b.rol), col = ctx.padron.secciones.indexOf(b.seccion);
  if (col < 0 || NIVELES.indexOf(b.nivel) < 0) throw aviso_('Permiso desconocido.');
  var otros = ctx.persona.roles.filter(function (n) { return n !== r.nombre; });
  if (b.seccion === SECCION_USUARIOS && (r.nombre === ROL_FIJO || (b.nivel !== 'Ver y editar' && !administra_(ctx.padron, otros)))) throw aviso_('Este acceso no se puede cambiar, para que siempre quede alguien que administre el panel.');
  if (b.antes !== r.niveles[b.seccion]) throw aviso_('Ese permiso cambió mientras lo editabas. Actualizá y volvé a intentar.', { conflicto: true });
  if (b.nivel !== b.antes) {
    Sheets.Spreadsheets.Values.update({ values: [[b.nivel]] }, padronId_(), "'Permisos'!" + letra_(col + 1) + r.fila, { valueInputOption: 'RAW' });
    registrar_(ctx, [['Permiso: ' + b.seccion, 'Rol ' + b.rol, b.antes, b.nivel]]);
  }
  return listarUsuarios_(identificar_(ctx.correo));
}

/** b: { rol (vacío = nuevo), nombre, copiar (opcional, rol del que toma los permisos) } */
function guardarRol_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar');
  var pad = ctx.padron, nombre = texto_(b.nombre).replace(/\s+/g, ' '), r = b.rol ? rolDe_(ctx, b.rol) : null;
  if (!nombre || nombre.length > 40) throw aviso_('El nombre del rol tiene que tener entre 1 y 40 caracteres.');
  if (nombre.indexOf(',') >= 0) throw aviso_('El nombre del rol no puede llevar comas.');
  if (pad.roles.some(function (x) { return x !== r && x.nombre.toLowerCase() === nombre.toLowerCase(); })) throw aviso_('Ya existe un rol con ese nombre.');
  if (r) {
    if (r.nombre === ROL_FIJO) throw aviso_('El rol ' + ROL_FIJO + ' no se puede renombrar.');
    if (r.nombre === nombre) return listarUsuarios_(ctx);
    var col = letra_(pad.cab.indexOf('Roles'));
    Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'RAW', data: [{ range: "'Permisos'!A" + r.fila, values: [[nombre]] }].concat(
      pad.personas.filter(function (p) { return p.roles.indexOf(r.nombre) >= 0; }).map(function (p) {
        return { range: "'Personas'!" + col + p.fila, values: [[p.roles.map(function (n) { return n === r.nombre ? nombre : n; }).join(', ')]] };
      })) }, padronId_());
    registrar_(ctx, [['Cambio de nombre de rol', 'Rol ' + nombre, r.nombre, nombre]]);
  } else {
    var base = b.copiar ? rolDe_(ctx, b.copiar) : null, fila = pad.roles.length + 2;
    var niveles = pad.secciones.map(function (s) { return base && s !== SECCION_USUARIOS ? base.niveles[s] : 'Sin acceso'; });
    copiarFormato_('Permisos', fila, pad.secciones.length + 1);
    Sheets.Spreadsheets.Values.update({ values: [[nombre].concat(niveles)] }, padronId_(), "'Permisos'!A" + fila, { valueInputOption: 'RAW' });
    registrar_(ctx, [['Rol nuevo', 'Rol ' + nombre, '', base ? 'Copia de ' + base.nombre : 'Sin accesos']]);
  }
  return listarUsuarios_(identificar_(ctx.correo));
}

/** b: { rol } */
function borrarRol_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar');
  var r = rolDe_(ctx, b.rol);
  if (r.nombre === ROL_FIJO) throw aviso_('El rol ' + ROL_FIJO + ' no se puede borrar.');
  var n = ctx.padron.personas.filter(function (p) { return p.roles.indexOf(r.nombre) >= 0; }).length;
  if (n) throw aviso_('No se puede borrar: ' + (n === 1 ? 'hay 1 persona' : 'hay ' + n + ' personas') + ' con este rol, contando inactivos. Quitáselo primero.');
  Sheets.Spreadsheets.batchUpdate({ requests: [{ deleteDimension: { range: { sheetId: hojaId_('Permisos'), dimension: 'ROWS', startIndex: r.fila - 1, endIndex: r.fila } } }] }, padronId_());
  registrar_(ctx, [['Rol borrado', 'Rol ' + r.nombre, ctx.padron.secciones.filter(function (s) { return r.niveles[s] !== 'Sin acceso'; }).map(function (s) { return s + ': ' + r.niveles[s]; }).join('; '), '']]);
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
  console.log(p.personas.length + ' personas, ' + p.roles.length + ' roles, ' + p.secciones.length + ' secciones.');
}
