/**
 * Panel DPMEI 7 · servidor.
 * Proyecto de Apps Script independiente. Se implementa como aplicación web que corre con la cuenta
 * dueña del padrón; cada persona se identifica con su propia cuenta de Google.
 * Todos los permisos se controlan acá: la página solo muestra lo que el servidor le manda.
 */

var CFG = {
  // ID de las planillas: propiedades de script "padronId" y "mesaId"; "mesaUrl" es la aplicación web del script de esa planilla (Configuración del proyecto → Propiedades).
  CLIENT_ID: '712318095805-kn9nb8vd23uai5bb4dv5an1diet29stv.apps.googleusercontent.com',
  DIAS_SESION: 30,
  // En true solo entran quienes pueden editar Usuarios y permisos. En false, toda persona activa del padrón con su cuenta de Google cargada.
  SOLO_ADMINISTRADORES: false,
  // Último número de ID usado en la carga inicial del padrón (los ID no se reutilizan).
  ULTIMO_ID: 21
};

var ROL_FIJO = 'Administrador'; // el único que no se puede renombrar ni borrar
var NIVELES = ['Sin acceso', 'Lo propio', 'Solo ausencias', 'Ver todo', 'Ver y editar']; // de menor a mayor
var CAMPOS = ['Apellido', 'Nombres', 'Alias', 'Cargo', 'Estado', 'Cuenta de Google', 'Correo MPD', 'Roles', 'Nick Despacho', 'Nick Firma', 'Iniciales', 'Va a audiencias', 'A confirmar'];
var SECCION_USUARIOS = 'Usuarios y permisos';
var SECCION_HO = 'Home office y turnos';
var SECCION_LIC = 'Licencias', HOJA_LICENCIAS = 'Licencias';
var CAMPOS_LIC = ['Motivo', 'Desde', 'Hasta', 'Resolución', 'Enlace', 'Observaciones']; // en la hoja van después de ID, ID persona y Persona
var SECCION_MESA = 'Mesa de Entradas', HOJA_BANDEJA = 'Bandeja';
var DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
var COL_HO = 'Home office', COL_HO_TURNO = 'Home office en turno'; // columnas de Personas, con los días separados por coma
var HOJA_FECHAS = 'Turnos y feriados', HOJA_CAMBIOS = 'Cambios de home office';
var HOJA_RESOL = 'Resoluciones'; // Vale para, Desde, Hasta, Nombre, Archivo (id|nombre), Cargó, Cargada el
var TIPOS_FECHA = ['Turno', 'No laborable'], MODALIDADES = ['Remoto', 'Presencial'];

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
  var r; fotoIngreso_ = null;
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
    if (err.repetido) r.repetido = true;
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

var ACCIONES = {
  entrar: function (ctx) { guardarFoto_(ctx); ctx.perfil.turnos = proximosTurnos_(ctx); ctx.perfil.licencias = proximasLicencias_(ctx); ctx.perfil.audiencias = proximasAudiencias_(ctx); ctx.perfil.miVista = miVista_(ctx); if (administra_(ctx.padron, ctx.persona.roles)) ctx.perfil.respaldo = estadoRespaldo_(); return ctx.perfil; },
  usuarios: function (ctx) { exigir_(ctx, SECCION_USUARIOS, 'Ver todo'); return listarUsuarios_(ctx); },
  guardarPersona: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarPersona_(identificar_(ctx.correo), b); }); },
  guardarPermiso: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarPermiso_(identificar_(ctx.correo), b); }); },
  guardarEquipo: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarEquipo_(identificar_(ctx.correo), b); }); },
  guardarRol: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return guardarRol_(identificar_(ctx.correo), b); }); },
  borrarRol: function (ctx, b) { exigir_(ctx, SECCION_USUARIOS, 'Ver y editar'); return conCandado_(function () { return borrarRol_(identificar_(ctx.correo), b); }); },
  homeoffice: function (ctx) { exigir_(ctx, SECCION_HO, 'Lo propio'); return verHomeOffice_(ctx); },
  guardarDias: function (ctx, b) { return editarHomeOffice_(ctx, b, guardarDias_); },
  guardarCambio: function (ctx, b) { return editarHomeOffice_(ctx, b, guardarCambio_); },
  agregarFecha: function (ctx, b) { return editarHomeOffice_(ctx, b, agregarFecha_); },
  borrarFecha: function (ctx, b) { return editarHomeOffice_(ctx, b, borrarFecha_); },
  adjuntarResolucion: function (ctx, b) { return editarHomeOffice_(ctx, b, adjuntarResolucion_); },
  quitarResolucion: function (ctx, b) { return editarHomeOffice_(ctx, b, quitarResolucion_); },
  abrirResolucion: function (ctx, b) { exigir_(ctx, SECCION_HO, 'Lo propio'); return abrirResolucion_(b); },
  mesa: function (ctx, b) { exigir_(ctx, SECCION_MESA, 'Lo propio'); return verMesa_(ctx, b); },
  mesaOrden: function (ctx, b) { exigir_(ctx, SECCION_MESA, 'Ver y editar'); return ordenMesa_(ctx, b); },
  expedientes: function (ctx) { return verExpedientes_(ctx); },
  expediente: function (ctx, b) { exigir_(ctx, SECCION_MESA, 'Ver y editar'); return abrirExpediente_(ctx, ingresosId_(), b); },
  guardarExpediente: function (ctx, b) { exigir_(ctx, SECCION_MESA, 'Ver y editar'); return conCandado_(function () { return (b.deshacer ? deshacerExpediente_ : guardarExpediente_)(ctx, ingresosId_(), b); }); },
  registroNuevo: function (ctx) { exigir_(ctx, SECCION_MESA, 'Ver y editar'); return paraCargar_(ctx, ingresosId_()); },
  cargarExpediente: function (ctx, b) { exigir_(ctx, SECCION_MESA, 'Ver y editar'); return conCandado_(function () { return cargarExpediente_(ctx, ingresosId_(), b); }); },
  audienciasExptes: function (ctx) { exigir_(ctx, SECCION_MESA, 'Lo propio'); return audienciasExptes_(ctx); },
  abrirFichaAud: function (ctx, b) { exigir_(ctx, SECCION_MESA, 'Lo propio'); return abrirFichaAud_(b); },
  licencias: function (ctx) { exigir_(ctx, SECCION_LIC, 'Lo propio'); return verLicencias_(ctx); },
  guardarLicencia: function (ctx, b) { return editarLicencias_(ctx, b, guardarLicencia_); },
  borrarLicencia: function (ctx, b) { return editarLicencias_(ctx, b, borrarLicencia_); },
  despacho: function (ctx, b) { return verDespacho_(ctx, b); },
  caratulas: function (ctx) { return caratulasEgresados_(ctx); },
  avisosDespacho: function (ctx) { return avisosDespacho_(ctx); },
  miVista: function (ctx, b) { exigir_(ctx, 'Estadísticas', 'Lo propio'); return conCandado_(function () { return guardarMiVista_(ctx, b); }); },
  firmar: function (ctx, b) { return conCandado_(function () { return marcarFirmado_(ctx, b); }); },
  enviar: function (ctx, b) { return conCandado_(function () { return pasarAFirmar_(ctx, b); }); },
  subir: function (ctx, b) { return conCandado_(function () { return marcarSubido_(ctx, b); }); }
};

function atender_(correo, body) {
  var accion = String(body.accion || 'entrar');
  if (accion === 'presentes') return presentes_(correo, body);
  if (!Object.prototype.hasOwnProperty.call(ACCIONES, accion)) throw aviso_('Acción desconocida.');
  var r = ACCIONES[accion](identificar_(correo), body);
  if (/^(guardar|borrar)(Persona|Permiso|Rol)$/.test(accion)) CacheService.getScriptCache().remove('gente');
  return r;
}

/* ===== Mi vista: los gráficos de Estadísticas que fijó cada persona, en su orden =====
 * Se guarda solo el nombre de cada gráfico, en una propiedad por persona. Los datos los calcula la página con lo que esa persona puede ver.
 * b: { op: 'poner', g, en (posición, opcional) }, { op: 'sacar', g } o { op: 'cambiar', g, con } (se cambian de lugar). Cada cambio se aplica sobre lo guardado, así dos computadoras abiertas no se pisan. */
var TOPE_MI_VISTA = 40;
function miVista_(ctx) { return JSON.parse(PropertiesService.getScriptProperties().getProperty('mivista_' + ctx.persona.ID) || '[]'); }
function guardarMiVista_(ctx, b) {
  var l = miVista_(ctx), g = String(b.g || ''), i = l.indexOf(g);
  if (!/^[a-z][a-z0-9:-]{1,39}$/.test(g)) throw aviso_('Ese gráfico no se puede fijar.');
  if (b.op === 'poner') {
    if (i < 0) {
      if (l.length >= TOPE_MI_VISTA) throw aviso_('Mi vista ya tiene ' + TOPE_MI_VISTA + ' gráficos: quitá alguno para sumar otro.');
      l.splice(typeof b.en === 'number' && b.en >= 0 ? b.en : l.length, 0, g);
    }
  } else if (b.op === 'sacar') { if (i >= 0) l.splice(i, 1); }
  else if (b.op === 'cambiar') { var j = l.indexOf(String(b.con || '')); if (i >= 0 && j >= 0) { l[i] = l[j]; l[j] = g; } }
  else throw aviso_('Acción desconocida.');
  PropertiesService.getScriptProperties().setProperty('mivista_' + ctx.persona.ID, JSON.stringify(l));
  return { lista: l };
}

/* ===== Quién está conectado =====
 * Cada panel abierto avisa una vez por minuto en qué sección está y, con un asterisco, si hace media hora que no se lo usa. El aviso se guarda solo en la memoria temporal y se borra a los dos minutos y medio: no queda ningún historial.
 * Para no leer el padrón en cada aviso, la lista de quienes pueden entrar se guarda cinco minutos. Acá no se entrega ningún otro dato. */
var SEG_PRESENTE = 150;
function presentes_(correo, b) {
  var cache = CacheService.getScriptCache(), l = JSON.parse(cache.get('gente') || 'null');
  if (!l || !l[correo]) {
    var padron = identificar_(correo).padron, fotos = PropertiesService.getScriptProperties().getProperties(); l = {};
    padron.personas.forEach(function (p) {
      var c = p['Cuenta de Google'].toLowerCase();
      if (c && p.Estado === 'Activo' && (!CFG.SOLO_ADMINISTRADORES || administra_(padron, p.roles))) l[c] = [p.ID, p.Nombres, p.Apellido, fotos['foto_' + p.ID] || ''];
    });
    cache.put('gente', JSON.stringify(l), 300);
  }
  var clave = 'en_' + l[correo][0], antes = cache.get(clave), sec = /^[a-z]{1,20}$/.test(b.seccion) ? b.seccion : 'inicio';
  if (b.sale) { cache.remove(clave); return { presentes: [] }; }
  if (!b.quieto || !antes || /\*$/.test(antes)) cache.put(clave, sec + (b.quieto ? '*' : ''), SEG_PRESENTE); // si lo está usando en otra PC, vale esa
  var todos = Object.keys(l).map(function (c) { return l[c]; }), en = cache.getAll(todos.map(function (p) { return 'en_' + p[0]; }));
  return { presentes: todos.filter(function (p) { return en['en_' + p[0]]; }).map(function (p) { var e = en['en_' + p[0]]; return { id: p[0], nombre: p[1], apellido: p[2], foto: p[3] || '', seccion: e.replace('*', ''), quieto: /\*$/.test(e) }; }) };
}

/** La foto de la cuenta de Google llega solo al ingresar con la cuenta. Se guarda su dirección, una por persona, y se reemplaza en cada ingreso. */
var fotoIngreso_ = null;
function guardarFoto_(ctx) {
  if (fotoIngreso_ === null) return; // entró con la sesión guardada: no hay foto nueva
  var props = PropertiesService.getScriptProperties(), clave = 'foto_' + ctx.persona.ID, foto = /^https:\/\/lh3\.googleusercontent\.com\/[\w\-.\/=]{1,600}$/.test(fotoIngreso_) ? fotoIngreso_ : '';
  fotoIngreso_ = null;
  if ((props.getProperty(clave) || '') === foto) return;
  if (foto) props.setProperty(clave, foto); else props.deleteProperty(clave);
  CacheService.getScriptCache().remove('gente');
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
    registro: reg.slice(-100).reverse(), equipos: equipos_(ctx.padron)
  };
}

/* ===== Equipos: a quién le envía cada despachante lo de mero trámite y lo de fondo. Hoja Visado de la planilla de audiencias, que también usa el reparto de audiencias =====
   Columnas: ID, Persona, Mero trámite, Número, Fondo, Número. Una sola persona: "P04". Varias: "P04: 0-4; P05: 5-9", según el "último" o el "anteúltimo" número. */
var REPARTOS = ['último', 'anteúltimo'];
/** "0-4", "0,1,2" o "0-2, 7" → [0, 1, 2, 7]. Si no se entiende, null. */
function numeros_(t) {
  var r = [], mal = false;
  texto_(t).replace(/\s*-\s*/g, '-').split(/[,;\s]+/).filter(String).forEach(function (x) {
    var m = /^(\d)(?:-(\d))?$/.exec(x); if (!m || m[2] && +m[2] < +m[1]) { mal = true; return; }
    for (var i = +m[1]; i <= +(m[2] || m[1]); i++) if (r.indexOf(i) < 0) r.push(i); else mal = true;
  });
  return mal || !r.length ? null : r.sort();
}
function rango_(l) {
  var r = [], i = 0;
  while (i < l.length) { var j = i; while (l[j + 1] === l[j] + 1) j++; r.push(j - i > 1 ? l[i] + '-' + l[j] : l.slice(i, j + 1).join(',')); i = j + 1; }
  return r.join(',');
}
function leerRegla_(t, modo) {
  var partes = texto_(t).split(';').map(function (x) { var p = x.split(':'); return { id: texto_(p[0]), num: texto_(p[1]) }; }).filter(function (x) { return x.id; });
  return { modo: partes.length > 1 ? texto_(modo) || REPARTOS[0] : '', partes: partes };
}
function textoRegla_(r) { return r.partes.map(function (x) { return x.id + (r.modo ? ': ' + x.num : ''); }).join('; '); }
/** El ID de quien visa un expediente según una regla. */
function aQuien_(regla, nro) {
  if (!regla.modo) return regla.partes.length ? regla.partes[0].id : '';
  var d = +('0' + (/^\s*(\d*)/.exec(texto_(nro))[1])).slice(regla.modo === 'anteúltimo' ? -2 : -1).charAt(0);
  return (regla.partes.filter(function (x) { return (numeros_(x.num) || []).indexOf(d) >= 0; })[0] || { id: '' }).id;
}
function leerEquipos_(filas) {
  return filas.map(function (f, i) { return { fila: i + 2, id: texto_(f[0]), mero: leerRegla_(f[2], f[3]), fondo: leerRegla_(f[4], f[5]) }; }).filter(function (e) { return e.id; });
}
function filasEquipos_() {
  var id = PropertiesService.getScriptProperties().getProperty('audienciasId');
  return id ? leerEquipos_(Sheets.Spreadsheets.Values.get(id, "'Visado'!A2:F", { valueRenderOption: 'UNFORMATTED_VALUE' }).values || []) : [];
}
/** Una entrada por despachante. Lo que no se cargó: un Secretario se visa su mero trámite y todo lo de fondo va a la Defensora. */
function equipos_(padron) {
  var l = filasEquipos_(), def = padron.personas.filter(function (p) { return p.Estado === 'Activo' && defensora_(p); })[0];
  return padron.personas.filter(function (p) { return p.Estado === 'Activo' && p['Nick Despacho'] && !defensora_(p); }).map(function (p) {
    var e = l.filter(function (x) { return x.id === p.ID; })[0] || { mero: leerRegla_(''), fondo: leerRegla_('') };
    return { id: p.ID, mero: e.mero.partes.length ? e.mero : leerRegla_(secretario_(p) ? p.ID : ''), fondo: e.fondo.partes.length ? e.fondo : leerRegla_(def ? def.ID : '') };
  });
}
/** Para las listas: { nick de despacho: { m, mn, f, fn } }. m y f: el nombre que se usa en Destino, o diez (uno por número); mn y fn: 1 si se mira el anteúltimo. */
function revisores_(padron) {
  var r = {}, por = {};
  padron.personas.forEach(function (p) { por[p.ID] = p; });
  function nombre(id) { var p = por[id]; return p ? p['Nick Firma'] || p.Alias || p.Nombres : ''; }
  function regla(x) { return x.modo ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return nombre(aQuien_({ modo: REPARTOS[0], partes: x.partes }, n)); }) : nombre(aQuien_(x)); }
  try { equipos_(padron).forEach(function (e) { r[por[e.id]['Nick Despacho']] = { m: regla(e.mero), mn: +(e.mero.modo === 'anteúltimo'), f: regla(e.fondo), fn: +(e.fondo.modo === 'anteúltimo') }; }); }
  catch (e) { console.error(e.stack || e); } // sin los equipos la lista sirve igual
  return r;
}
/** b: { id, antes: {mero, fondo}, mero, fondo }; cada uno, { modo, partes: [{ id, num }] } */
function guardarEquipo_(ctx, b) {
  exigir_(ctx, SECCION_USUARIOS, 'Ver y editar');
  function quien(x) { return ctx.padron.personas.filter(function (y) { return y.ID === x; })[0]; }
  function n(x) { var y = quien(x); return y ? y.Alias || y.Nombres : x; }
  function dice(r) { return r.partes.map(function (x) { return n(x.id) + (r.modo ? ' (' + x.num + ')' : ''); }).join(', ') + (r.modo ? ', por el ' + r.modo + ' número' : ''); }
  function igual(x, y) { return textoRegla_(x) === textoRegla_(y) && x.modo === y.modo; }
  function limpia(r, que) {
    var l = (r && Array.isArray(r.partes) ? r.partes : []).slice(0, 10).map(function (x) { return { id: texto_(x.id), num: texto_(x.num) }; }), modo = l.length > 1 ? texto_(r.modo) : '', vistos = [];
    if (!l.length || l.length > 1 && REPARTOS.indexOf(modo) < 0) throw aviso_(que + ': falta indicar a quién le envía.');
    l.forEach(function (x, i) {
      var y = quien(x.id);
      if (!y || y.Estado !== 'Activo' || x.id !== p.ID && !defensora_(y) && !secretario_(y)) throw aviso_(que + ': elegí a la Defensora, a un Secretario o al mismo despachante.');
      if (l.some(function (z, j) { return j < i && z.id === x.id; })) throw aviso_(que + ': ' + n(x.id) + ' está dos veces.');
      if (!modo) { x.num = ''; return; }
      var u = numeros_(x.num); if (!u) throw aviso_(que + ': no se entienden los números de ' + n(x.id) + '. Usá, por ejemplo, 0-4 o 0,1,2.');
      u.forEach(function (k) { if (vistos.indexOf(k) >= 0) throw aviso_(que + ': el ' + k + ' está repetido.'); vistos.push(k); });
      x.num = rango_(u);
    });
    if (modo && vistos.length < 10) throw aviso_(que + ': falta asignar ' + rango_([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(function (k) { return vistos.indexOf(k) < 0; })) + '.');
    return { modo: modo, partes: l };
  }
  var p = quien(texto_(b.id)), e = equipos_(ctx.padron).filter(function (x) { return x.id === texto_(b.id); })[0], antes = b.antes || {};
  if (!p || !e) throw aviso_('No se reconoce a quién corresponde el cambio.');
  var mero = limpia(b.mero, 'Mero trámite'), fondo = limpia(b.fondo, 'Fondo');
  if (!antes.mero || !antes.fondo || !igual(antes.mero, e.mero) || !igual(antes.fondo, e.fondo)) throw aviso_('Ese equipo cambió mientras lo editabas. Actualizá y volvé a intentar.', { conflicto: true });
  var cambios = [['mero trámite', e.mero, mero], ['fondo', e.fondo, fondo]].filter(function (c) { return !igual(c[1], c[2]); });
  if (cambios.length) {
    var id = audId_(), ya = filasEquipos_().filter(function (x) { return x.id === p.ID; })[0], fila = [p.ID, n(p.ID), textoRegla_(mero), mero.modo, textoRegla_(fondo), fondo.modo];
    if (ya) Sheets.Spreadsheets.Values.update({ values: [fila] }, id, "'Visado'!A" + ya.fila + ':F' + ya.fila, { valueInputOption: 'RAW' });
    else Sheets.Spreadsheets.Values.append({ values: [fila] }, id, "'Visado'!A1:F1", { valueInputOption: 'RAW', insertDataOption: 'OVERWRITE' });
    registrar_(ctx, cambios.map(function (c) { return ['Equipo: ' + c[0], n(p.ID), dice(c[1]), dice(c[2])]; }));
  }
  return listarUsuarios_(ctx);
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
  if (['', 'Sí'].indexOf(queda('Va a audiencias')) < 0) throw aviso_('Dato desconocido en "Va a audiencias".');
  if (queda('Iniciales').length > 8) throw aviso_('Las iniciales pueden tener hasta 8 letras.');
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

/* ===== Home office y turnos ===== */

/** Fechas como 'aaaa-mm-dd' hacia la página y como número de Sheets en la planilla. */
function iso_(v) {
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  var m = texto_(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); // por si alguien la escribió como texto
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function fecha_(t) {
  var d = /^\d{4}-\d{2}-\d{2}$/.test(texto_(t)) ? new Date(t + 'T00:00:00Z') : null;
  if (!d || isNaN(d) || d.toISOString().slice(0, 10) !== t || t < '2026-01-01' || t > '2099-12-31') throw aviso_('Revisá la fecha.');
  return { iso: t, serie: d.getTime() / 86400000 + 25569, dia: d.getUTCDay(), texto: t.split('-').reverse().join('/') };
}
function dias_(t) { var l = Array.isArray(t) ? t : lista_(t); return DIAS.filter(function (d) { return l.indexOf(d) >= 0; }); }

function leerHomeOffice_(padron) {
  [COL_HO, COL_HO_TURNO].forEach(function (c) { if (padron.cab.indexOf(c) < 0) throw new Error('Falta la columna "' + c + '" en Personas.'); });
  var r = Sheets.Spreadsheets.Values.batchGet(padronId_(), {
    ranges: ["'" + HOJA_FECHAS + "'!A1:D", "'" + HOJA_CAMBIOS + "'!A1:D"], valueRenderOption: 'UNFORMATTED_VALUE'
  }).valueRanges;
  function filas(i, fn) { return (r[i].values || []).map(fn).slice(1).filter(Boolean); }
  return {
    fechas: filas(0, function (f, i) {
      var o = { fila: i + 1, desde: iso_(f[0]), hasta: iso_(f[1]) || iso_(f[0]), tipo: texto_(f[2]), detalle: texto_(f[3]) };
      return o.desde && TIPOS_FECHA.indexOf(o.tipo) >= 0 ? o : null;
    }),
    cambios: filas(1, function (f, i) {
      var o = { fila: i + 1, fecha: iso_(f[0]), id: texto_(f[1]), modalidad: texto_(f[3]) };
      return o.fecha && o.id && MODALIDADES.indexOf(o.modalidad) >= 0 ? o : null;
    })
  };
}

/** Turnos en curso o futuros, para el aviso del menú. Si no se pueden leer, el ingreso sigue igual. */
function proximosTurnos_(ctx) {
  if (!ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_HO; })) return [];
  try {
    var hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd');
    return leerHomeOffice_(ctx.padron).fechas.filter(function (f) { return f.tipo === 'Turno' && f.hasta >= hoy; }).map(function (f) { return { desde: f.desde, hasta: f.hasta }; });
  } catch (err) { console.error(err.stack || err); return []; }
}

function verHomeOffice_(ctx) {
  var d = leerHomeOffice_(ctx.padron), nivel = ctx.perfil.secciones.filter(function (s) { return s.seccion === SECCION_HO; })[0].nivel;
  var todos = NIVELES.indexOf(nivel) >= NIVELES.indexOf('Ver todo');
  var personas = ctx.padron.personas.filter(function (p) { return p.Estado === 'Activo' && (todos || p.ID === ctx.persona.ID); });
  var ids = personas.map(function (p) { return p.ID; });
  return {
    resoluciones: leerResoluciones_().map(function (r) { return { id: r.id, tipo: r.tipo, desde: r.desde, hasta: r.hasta, nombre: r.nombre, archivo: r.archivo }; }),
    // Solo las fechas: el motivo y la resolución se ven en Licencias.
    licencias: leerLicencias_().filter(function (l) { return ids.indexOf(l.idPersona) >= 0; }).map(function (l) { return { id: l.idPersona, desde: l.Desde, hasta: l.Hasta }; }),
    personas: personas.map(function (p) { return { id: p.ID, nombre: p.Nombres, apellido: p.Apellido, alias: p.Alias, comun: dias_(p[COL_HO]), turno: dias_(p[COL_HO_TURNO]) }; }),
    fechas: d.fechas.map(function (f) { return { desde: f.desde, hasta: f.hasta, tipo: f.tipo, detalle: f.detalle }; }).sort(function (a, b) { return a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : 0; }),
    cambios: d.cambios.filter(function (c) { return ids.indexOf(c.id) >= 0; }).map(function (c) { return { fecha: c.fecha, id: c.id, modalidad: c.modalidad }; })
  };
}

function editarHomeOffice_(ctx, b, fn) {
  exigir_(ctx, SECCION_HO, 'Ver y editar');
  return conCandado_(function () {
    var c = identificar_(ctx.correo); // de nuevo, con el padrón leído dentro del candado
    exigir_(c, SECCION_HO, 'Ver y editar');
    fn(c, b);
    return verHomeOffice_(identificar_(ctx.correo));
  });
}
function personaActiva_(ctx, id) {
  var p = ctx.padron.personas.filter(function (x) { return x.ID === id && x.Estado === 'Activo'; })[0];
  if (!p) throw aviso_('Esa persona ya no está activa. Actualizá la página.', { conflicto: true });
  return p;
}
function borrarFila_(titulo, fila) {
  Sheets.Spreadsheets.batchUpdate({ requests: [{ deleteDimension: { range: { sheetId: hojaId_(titulo), dimension: 'ROWS', startIndex: fila - 1, endIndex: fila } } }] }, padronId_());
}
function agregarFila_(titulo, valores) {
  Sheets.Spreadsheets.Values.append({ values: [valores] }, padronId_(), "'" + titulo + "'!A1:D1", { valueInputOption: 'RAW', insertDataOption: 'OVERWRITE' });
}

/** b: { id, antes: {comun, turno}, comun: [días], turno: [días] } */
function guardarDias_(ctx, b) {
  var p = personaActiva_(ctx, b.id), antes = b.antes || {}, data = [], lineas = [];
  leerHomeOffice_(ctx.padron);
  [['comun', COL_HO], ['turno', COL_HO_TURNO]].forEach(function (x) {
    var hoy = dias_(p[x[1]]).join(', '), nuevo = dias_(b[x[0]] || []).join(', ');
    if (dias_(antes[x[0]] || []).join(', ') !== hoy) throw aviso_('Otra persona cambió estos días mientras los editabas. Actualizá y volvé a intentar.', { conflicto: true });
    if (nuevo === hoy) return;
    data.push({ range: "'Personas'!" + letra_(ctx.padron.cab.indexOf(x[1])) + p.fila, values: [[nuevo]] });
    lineas.push(['Cambio de ' + x[1], nombre_(p), hoy, nuevo]);
  });
  if (!data.length) return;
  Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'RAW', data: data }, padronId_());
  registrar_(ctx, lineas);
}

/** Cambio por un solo día. b: { id, fecha, antes, modalidad }; vacío = según los días habituales. */
function guardarCambio_(ctx, b) {
  var p = personaActiva_(ctx, b.id), f = fecha_(b.fecha), nuevo = texto_(b.modalidad), antes = texto_(b.antes);
  if (f.dia === 0 || f.dia === 6) throw aviso_('Elegí un día de lunes a viernes.');
  if (nuevo && MODALIDADES.indexOf(nuevo) < 0) throw aviso_('Modalidad desconocida.');
  var c = leerHomeOffice_(ctx.padron).cambios.filter(function (x) { return x.id === p.ID && x.fecha === f.iso; })[0];
  if ((c ? c.modalidad : '') !== antes) throw aviso_('Otra persona cambió ese día. Actualizá y volvé a intentar.', { conflicto: true });
  if (nuevo === antes) return;
  if (!nuevo) borrarFila_(HOJA_CAMBIOS, c.fila);
  else if (c) Sheets.Spreadsheets.Values.update({ values: [[nuevo]] }, padronId_(), "'" + HOJA_CAMBIOS + "'!D" + c.fila, { valueInputOption: 'RAW' });
  else agregarFila_(HOJA_CAMBIOS, [f.serie, p.ID, p.Nombres + ' ' + p.Apellido, nuevo]);
  registrar_(ctx, [['Home office del ' + f.texto, nombre_(p), antes || 'Habitual', nuevo || 'Habitual']]);
}

/** b: { desde, hasta, tipo, detalle } */
function agregarFecha_(ctx, b) {
  var d = fecha_(b.desde), h = b.hasta ? fecha_(b.hasta) : d, detalle = texto_(b.detalle).slice(0, 100);
  if (TIPOS_FECHA.indexOf(b.tipo) < 0) throw aviso_('Elegí si es un turno o un día no laborable.');
  if (h.serie < d.serie) throw aviso_('La fecha final es anterior a la inicial.');
  if (h.serie - d.serie > 62) throw aviso_('El período es demasiado largo. Revisá las fechas.');
  if (leerHomeOffice_(ctx.padron).fechas.some(function (f) { return f.tipo === b.tipo && f.desde <= h.iso && f.hasta >= d.iso; })) throw aviso_('Ya hay una fecha cargada de ese tipo que se superpone.');
  agregarFila_(HOJA_FECHAS, [d.serie, h.serie, b.tipo, detalle]);
  registrar_(ctx, [['Fecha agregada', b.tipo, '', d.texto + ' al ' + h.texto + (detalle ? ' · ' + detalle : '')]]);
}

/** b: { desde, hasta, tipo } */
function borrarFecha_(ctx, b) {
  var f = leerHomeOffice_(ctx.padron).fechas.filter(function (x) { return x.desde === b.desde && x.hasta === b.hasta && x.tipo === b.tipo; })[0];
  if (!f) throw aviso_('Esa fecha ya no está. Actualizá la página.', { conflicto: true });
  borrarFila_(HOJA_FECHAS, f.fila);
  registrar_(ctx, [['Fecha borrada', f.tipo, fecha_(f.desde).texto + ' al ' + fecha_(f.hasta).texto + (f.detalle ? ' · ' + f.detalle : ''), '']]);
}

/* ----- Resoluciones: el PDF o Word que dispone los turnos o los días no laborables de un período. Van a la carpeta "Resoluciones", al lado del padrón. ----- */
function leerResoluciones_() {
  var v = Sheets.Spreadsheets.Values.get(padronId_(), "'" + HOJA_RESOL + "'!A2:G", { valueRenderOption: 'UNFORMATTED_VALUE' }).values || [];
  return v.map(function (f, i) {
    var a = texto_(f[4]).split('|');
    return { fila: i + 2, tipo: texto_(f[0]), desde: iso_(f[1]), hasta: iso_(f[2]), nombre: texto_(f[3]) || a.slice(1).join('|'), id: a[0], archivo: a.slice(1).join('|') };
  }).filter(function (r) { return r.id && r.desde && r.hasta && TIPOS_FECHA.indexOf(r.tipo) >= 0; }).sort(function (a, b) { return a.desde < b.desde ? 1 : a.desde > b.desde ? -1 : 0; });
}
function resolucion_(id) {
  var r = leerResoluciones_().filter(function (x) { return x.id === id; })[0];
  if (!r) throw aviso_('Esa resolución ya no está. Actualizá la página.', { conflicto: true });
  return r;
}
/** b: { tipo, desde, hasta, titulo, nombre (del archivo), datos (base64) } */
function adjuntarResolucion_(ctx, b) {
  var d = fecha_(b.desde), h = fecha_(b.hasta), nombre = texto_(b.nombre).replace(/[\n|\/\\]/g, ' ').slice(-150), tipo = tipoBib_(nombre), titulo = texto_(b.titulo).replace(/\s+/g, ' ').slice(0, 120), bytes;
  if (TIPOS_FECHA.indexOf(b.tipo) < 0) throw aviso_('Elegí si dispone turnos o días no laborables.');
  if (h.serie < d.serie) throw aviso_('La fecha final es anterior a la inicial.');
  if (!titulo) throw aviso_('Poné el nombre de la resolución.');
  if (!tipo) throw aviso_('Solo se guardan archivos PDF o Word.');
  try { bytes = Utilities.base64Decode(texto_(b.datos)); } catch (e) { throw aviso_('El archivo llegó dañado. Probá de nuevo.'); }
  if (!bytes.length) throw aviso_('El archivo llegó vacío.');
  var padre = DriveApp.getFileById(padronId_()).getParents().next(), it = padre.getFoldersByName('Resoluciones');
  var id = (it.hasNext() ? it.next() : padre.createFolder('Resoluciones')).createFile(Utilities.newBlob(bytes, tipo, nombre)).getId();
  var hoy = fecha_(Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd')).serie;
  Sheets.Spreadsheets.Values.append({ values: [[b.tipo, d.serie, h.serie, titulo, id + '|' + nombre, ctx.persona.Alias || ctx.persona.Nombres, hoy]] }, padronId_(), "'" + HOJA_RESOL + "'!A1:G1", { valueInputOption: 'RAW', insertDataOption: 'OVERWRITE' });
  registrar_(ctx, [['Resolución adjuntada', b.tipo, '', titulo + ' · ' + d.texto + ' al ' + h.texto]]);
}
/** b: { id }. El archivo va a la papelera de Drive, de donde se puede recuperar. */
function quitarResolucion_(ctx, b) {
  var r = resolucion_(b.id);
  borrarFila_(HOJA_RESOL, r.fila);
  try { DriveApp.getFileById(r.id).setTrashed(true); } catch (e) { console.warn('No se pudo enviar a la papelera la resolución: ' + e.message); }
  registrar_(ctx, [['Resolución quitada', r.tipo, r.nombre, '']]);
}
/** b: { id }. El archivo viaja por el panel, sin compartir la carpeta de Drive. */
function abrirResolucion_(b) {
  var r = resolucion_(b.id), blob;
  try { var f = DriveApp.getFileById(r.id); if (f.isTrashed()) throw new Error('en la papelera'); blob = f.getBlob(); } catch (e) { throw aviso_('No se encontró el archivo en Drive.'); }
  return { nombre: r.archivo, tipo: tipoBib_(r.archivo) || 'application/octet-stream', datos: Utilities.base64Encode(blob.getBytes()) };
}

/* ===== Despacho, Firma y visado y Estadísticas ===== */

var SECCIONES_DESPACHO = ['Despacho', 'Firma y visado', 'Estadísticas'];
// Tipo de juicio según palabras de la carátula, igual que en la página de Estadísticas.
var OBJETOS = [
  ['Divorcios', ['divorcio']], ['Guarda', ['guarda']], ['Curatela', ['curatela']],
  ['Cuidado personal', ['cuidado']], ['Régimen comunicacional', ['regimen', 'régimen']],
  ['Capacidad', ['capacidad', 'insania']], ['Adopción', ['adopcion', 'adopción']],
  ['Control de legalidad', ['legalida']], ['Violencia familiar', ['violencia', 'dvf']],
  ['Medidas precautorias', ['medidas']], ['Alimentos', ['alimentos']], ['Inf. sumaria', ['sumaria']],
  ['Evaluación art. 42', ['evaluacion', 'evaluación', 'art.42', 'art. 42']],
  ['Autorización', ['autorizacion', 'autorización']], ['Homologación', ['homologacion', 'homologación']],
  ['Exequatur', ['exequatur']], ['Art. 250', ['250']], ['Adm. de bienes', ['administracion', 'administración']],
  ['Tutela', ['tutela']], ['Sucesión', ['sucesion', 'sucesión']], ['Dil. preliminares', ['diligencias']],
  ['Ejec. expensas', ['expensa']], ['Daños y perjuicios', ['daños', 'perjuicios']], ['Desalojo', ['desalojo']]
];

/** Convierte las fechas de la planilla en días contados desde baseMs. */
function lectorDias_(baseMs) {
  // Si el año está mal tipeado (0206, 2016), se usa el del ingreso: si no, un expediente ya egresado contaría como pendiente.
  return function (v, ingreso) {
    var r = texto_(v).match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/); if (!r) return null;
    var y = +r[3] < 100 && r[3].length < 3 ? +r[3] + 2000 : +r[3];
    function num(a) { return Math.round((Date.UTC(a, r[2] - 1, +r[1]) - baseMs) / 86400000); }
    if (y >= 2020 && y <= 2035) return num(y);
    if (ingreso === undefined) return null;
    y = new Date(baseMs + ingreso * 86400000).getUTCFullYear();
    return num(y) < ingreso ? num(y + 1) : num(y);
  };
}
/**
 * b: { seccion }. Lee la planilla de Ingresos y Egresos (propiedad "ingresosId"), sin modificarla, con el mismo formato
 * que usa la página de Estadísticas. Con "Lo propio", cada uno recibe lo que despacha o, en Firma y visado, lo que tiene como destino;
 * aparte, en "otras", las vistas ajenas de los expedientes que tiene pendientes, solo para mostrar el historial.
 */
function verDespacho_(ctx, b) {
  var seccion = texto_(b.seccion), id = PropertiesService.getScriptProperties().getProperty('ingresosId'), TZ = 'America/Argentina/Buenos_Aires';
  if (SECCIONES_DESPACHO.indexOf(seccion) < 0) throw aviso_('Sección desconocida.');
  exigir_(ctx, seccion, 'Lo propio');
  if (!id) throw aviso_('Todavía no está conectada la planilla de Ingresos y Egresos.');
  var nivel = ctx.perfil.secciones.filter(function (s) { return s.seccion === seccion; })[0].nivel, todo = NIVELES.indexOf(nivel) >= NIVELES.indexOf('Ver todo');
  var nick = ctx.persona[seccion === 'Firma y visado' ? 'Nick Firma' : 'Nick Despacho'];
  function mia(f) {
    if (todo) return true;
    if (!nick) return false;
    return seccion === 'Firma y visado' ? texto_(f[7]).split(/\s*(?:->|→)\s*/).indexOf(nick) >= 0 : texto_(f[4]) === nick;
  }
  var ahora = new Date(), hoy = Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd'), base = (hoy.slice(0, 4) - 1) + '-01-01', baseMs = Date.UTC(+base.slice(0, 4), 0, 1); // desde el año anterior: cubre los semestres que cruzan el año
  var dia = lectorDias_(baseMs);
  function objeto(c) {
    c = texto_(c).toLowerCase();
    for (var i = 0; i < OBJETOS.length; i++) if (OBJETOS[i][1].some(function (p) { return c.indexOf(p) >= 0; })) return i;
    return -1;
  }
  function idx(l, v) { var i = l.indexOf(v); return i < 0 ? l.push(v) - 1 : i; }
  // Pase a mesa: "obs…" = observado (-1); fecha = día; otro texto (por ejemplo, un nombre) = pasado sin fecha (-2).
  function paseDe(f, ingreso) { var t = texto_(f[8]), d = !t ? null : /^obs/i.test(t) ? -1 : dia(t, ingreso); return t && d === null ? -2 : d; }
  var ajenas = [], propios = {}, conHistorial = !todo && seccion !== 'Estadísticas';
  var despachantes = [], destinos = [], filas = [], caratulas = {}, firmar = {}, deshacer = {}, enviar = {}, retirar = {}, dictamen = {}, subir = {}, desubir = {}, notas = {}, urgentes = {}, subeTodos = nivelSubir_(ctx) === 'Ver y editar', sube = subeTodos || !!nivelSubir_(ctx) && !!ctx.persona['Nick Despacho'], firma = puedeFirmar_(ctx), envia = puedeEnviar_(ctx), marcas = firma || envia ? marcasDe_(ctx, hoy) : [];
  // Quien puede editar los registros (Mesa de Entradas) recibe también el número de fila, para abrirlos desde Despacho.
  var editar = ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_MESA && s.nivel === 'Ver y editar'; });
  (Sheets.Spreadsheets.Values.get(id, "'Ingresos y Egresos'!B2:R", { valueRenderOption: 'FORMATTED_VALUE' }).values || []).forEach(function (f, n) {
    var ingreso = dia(f[0]); if (ingreso === null) return;
    if (!mia(f)) { if (conHistorial) ajenas.push([f, ingreso, filas.length]); return; }
    var pase = texto_(f[8]), p = paseDe(f, ingreso), pjn = dia(f[9], ingreso);
    if (conHistorial && pjn === null) propios[claveNro_(f[2])] = 1;
    if (firma && firmable_(ctx, f)) firmar[filas.length] = [n + 2, claveFila_(f)]; // fila de la planilla y contenido, para reencontrarla
    if (envia && enviable_(ctx, f)) enviar[filas.length] = [n + 2, claveFila_(f)];
    else if (envia && dictaminable_(ctx, f)) dictamen[filas.length] = [n + 2, claveFila_(f)];
    if (envia && marcas.length && texto_(f[4]) === ctx.persona['Nick Despacho'] && !pase && !texto_(f[9]) && texto_(f[6]) && texto_(f[7])) {
      var ce = claveFila_(f), te = ENVIOS.map(function (x) { return comprobante_(ctx, x, hoy, ce); }).filter(function (x) { return marcas.indexOf(x.slice(0, 12)) >= 0; })[0];
      if (te) retirar[filas.length] = [n + 2, ce, te];
    }
    if (firma && marcas.length && pase && pjn === null) {
      var c = claveFila_(f), t = comprobante_(ctx, p === -1 ? 'observado' : 'firmado', hoy, c);
      if (marcas.indexOf(t.slice(0, 12)) >= 0) deshacer[filas.length] = [n + 2, c, t];
    }
    if (envia && sube && puedeSubir_(ctx, f)) { // de lo que ve en Despacho, lo que su permiso le deja marcar: lo propio o todo
      var ds = subidoHoy_(ctx, f, hoy, marcas);
      if (subible_(f)) { subir[filas.length] = [n + 2, claveFila_(f)]; if (p === -2) notas[filas.length] = pase.slice(0, 40); } else if (ds) desubir[filas.length] = [n + 2, claveFila_(f), ds];
    }
    if (pjn === null || desubir[filas.length]) caratulas[filas.length] = texto_(f[3]).slice(0, 140);
    if (/^s[ií]/i.test(texto_(f[16]))) urgentes[filas.length] = 1; // columna "Urgente"
    filas.push([ingreso, texto_(f[1]), texto_(f[2]), idx(despachantes, texto_(f[4])), dia(f[5], ingreso), dia(f[6], ingreso), idx(destinos, texto_(f[7])), p, pjn, texto_(f[10]) ? 1 : 0, objeto(f[3])].concat(editar ? n + 2 : []));
  });
  delete propios[''];
  // El último dato es cuántas filas propias había antes: sirve para ordenar las que ingresaron el mismo día.
  var otras = ajenas.filter(function (x) { return propios[claveNro_(x[0][2])]; }).map(function (x) {
    var f = x[0], ingreso = x[1];
    return [ingreso, texto_(f[1]), texto_(f[2]), texto_(f[4]), dia(f[6], ingreso), texto_(f[7]), paseDe(f, ingreso), dia(f[9], ingreso), objeto(f[3]), x[2]];
  });
  return {
    otras: otras, base: base, hoy: hoy, hora: Utilities.formatDate(ahora, TZ, 'HH:mm'), fuente: 'Ingresos y Egresos', segundos: 300, todo: todo,
    nick: ctx.persona['Nick Despacho'] || '', despachantes: despachantes, destinos: destinos, objetos: OBJETOS.map(function (o) { return o[0]; }), filas: filas, caratulas: caratulas, firmar: firmar, deshacer: deshacer,
    revisores: revisores_(ctx.padron), ausencias: ausencias_(ctx, todo), nicks: nicks_(ctx.padron), enviar: enviar, dictamen: dictamen, retirar: retirar, subir: subir, desubir: desubir, notas: notas, urgentes: urgentes, sube: sube, subeTodos: subeTodos, enviarA: envia ? destinosPosibles_(id) : []
  };
}

/** Para "Despachados": { número: carátula } de lo que ya salió al PJN. Va aparte, y solo si se abre esa lista, porque son miles; las de lo pendiente ya van con los datos. */
function caratulasEgresados_(ctx) {
  exigir_(ctx, 'Despacho', 'Lo propio');
  var id = ingresosId_(), nick = ctx.persona['Nick Despacho'], r = {};
  var todo = ctx.perfil.secciones.some(function (s) { return s.seccion === 'Despacho' && NIVELES.indexOf(s.nivel) >= NIVELES.indexOf('Ver todo'); });
  leerIngresos_(id, 'B2:K').forEach(function (f) { if (texto_(f[9]) && (todo || nick && texto_(f[4]) === nick)) r[texto_(f[2])] = texto_(f[3]).slice(0, 140); });
  return { caratulas: r };
}

/** { nombre en "Destino": nombre en "Despacha" } de quienes figuran distinto en cada columna. */
function nicks_(padron) {
  var r = {};
  padron.personas.forEach(function (p) { if (p['Nick Firma'] && p['Nick Despacho'] && p['Nick Firma'] !== p['Nick Despacho']) r[p['Nick Firma']] = p['Nick Despacho']; });
  return r;
}

/**
 * Para calcular los días trabajados: { nick de despacho: [[desde, hasta]] } de cada persona activa. Solo las fechas de las licencias
 * (hasta vacío = hasta nuevo aviso); sin "Ver todo", solo las propias. Si no se pueden leer, null: la página avisa que no las descuenta.
 */
function ausencias_(ctx, todo) {
  try {
    var l = leerLicencias_(), r = {};
    ctx.padron.personas.forEach(function (p) {
      if (!p['Nick Despacho'] || p.Estado !== 'Activo' || !todo && p.ID !== ctx.persona.ID) return;
      r[p['Nick Despacho']] = l.filter(function (x) { return x.idPersona === p.ID; }).map(function (x) { return [x.Desde, x.Hasta || '']; });
    });
    return r;
  } catch (err) { console.error(err.stack || err); return null; }
}

/* ===== A firmar, Firmado, Observado y Subido: lo único que el panel escribe en Ingresos y Egresos ===== */

var HOJA_INGRESOS = 'Ingresos y Egresos';
/** La propiedad "firmaHabilitados" dice quiénes pueden usarlo: IDs de Personas separados por coma, o "todos". Sin ella, nadie. */
function puedeFirmar_(ctx) {
  var l = lista_(PropertiesService.getScriptProperties().getProperty('firmaHabilitados'));
  return !!ctx.persona['Nick Firma'] && (l.indexOf('todos') >= 0 || l.indexOf(ctx.persona.ID) >= 0) &&
    ctx.perfil.secciones.some(function (s) { return s.seccion === 'Firma y visado'; });
}
/** f: columnas B a K. Está a la firma, sin pase a mesa ni egreso, y quien pide es el último del destino ("Angie -> Dra." lo firma la Dra.). */
function firmable_(ctx, f) {
  return !!texto_(f[6]) && !texto_(f[8]) && !texto_(f[9]) && texto_(f[7]).split(/\s*(?:->|→)\s*/).pop() === ctx.persona['Nick Firma'];
}
/** Para las alertas del menú, solo de quien pregunta. Firma: lo que tiene a la firma. Despacho: lo que tiene sin despachar en "corregir", lo observado o sin destino y, en "subir", lo propio ya firmado. Mesa: lo que ve en "Para subir". */
function avisosDespacho_(ctx) {
  function ve(x) { return ctx.perfil.secciones.some(function (s) { return s.seccion === x; }); }
  var id = PropertiesService.getScriptProperties().getProperty('ingresosId'), nick = ctx.persona['Nick Despacho'], firma = ctx.persona['Nick Firma'], r = {};
  if (ve('Firma y visado')) r.firma = { total: 0, vencidos: 0, hoy: 0 };
  if (ve('Despacho')) r.despacho = { total: 0, vencidos: 0, hoy: 0, corregir: 0, subir: 0 };
  var sube = nivelSubir_(ctx), mesa = (ctx.perfil.secciones.filter(function (s) { return s.seccion === SECCION_MESA; })[0] || {}).nivel;
  var todos = sube === 'Ver y editar' && NIVELES.indexOf(mesa) >= NIVELES.indexOf('Ver todo');
  if (sube && mesa) r.mesa = { subir: 0 };
  if (!r.firma && !r.despacho && !r.mesa) throw aviso_('No tenés permiso para esta sección.');
  try { r.biblioteca = pendientesBib_(ctx); } catch (e) { console.warn('Avisos de la Biblioteca: ' + e.message); }
  if (!id || !(r.firma && firma) && !(r.despacho && nick) && !(r.mesa && (todos || nick))) return r;
  var h = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd').split('-'), dia = lectorDias_(Date.UTC(+h[0], h[1] - 1, +h[2])); // días desde hoy
  leerIngresos_(id, 'B2:K').forEach(function (f) {
    var ingreso = dia(f[0]); if (ingreso === null) return;
    function sumar(a, que) { var v = dia(f[5], ingreso); a[que || 'total']++; if (v !== null && v < 0) a.vencidos++; else if (v === 0) a.hoy++; }
    if (r.firma && firma && firmable_(ctx, f)) sumar(r.firma);
    if (sube && subible_(f)) {
      var propio = !!nick && texto_(f[4]) === nick;
      if (r.despacho && propio) r.despacho.subir++;
      if (r.mesa && (todos || propio)) r.mesa.subir++;
    }
    if (!r.despacho || !nick || texto_(f[4]) !== nick || dia(f[9], ingreso) !== null) return;
    var pase = texto_(f[8]), enviado = dia(f[6], ingreso) !== null;
    if (/^obs/i.test(pase) || !pase && enviado && !texto_(f[7])) sumar(r.despacho, 'corregir'); else if (!pase && !enviado) sumar(r.despacho);
  });
  return r;
}
function claveFila_(f) { return [f[0], f[1], f[2], f[3], f[4], f[6], f[7]].map(texto_).join('|'); }
function leerIngresos_(id, rango) {
  return Sheets.Spreadsheets.Values.get(id, "'" + HOJA_INGRESOS + "'!" + rango, { valueRenderOption: 'FORMATTED_VALUE' }).values || [];
}
/** Ubica el expediente aunque se hayan insertado u ordenado filas. Ante la duda, no elige. */
function buscarFila_(id, fila, clave) {
  var f = fila >= 2 ? leerIngresos_(id, 'B' + fila + ':K' + fila)[0] : null;
  if (f && claveFila_(f) === clave) return { fila: fila, f: f };
  var l = [];
  leerIngresos_(id, 'B2:K').forEach(function (x, i) { if (claveFila_(x) === clave) l.push({ fila: i + 2, f: x }); });
  if (l.length === 1) return l[0];
  throw aviso_(l.length ? 'Hay dos filas iguales de ese expediente y no sé cuál es. Marcalo en la planilla.' : 'Ese expediente cambió en la planilla. Actualizá la lista y probá de nuevo.', { conflicto: true });
}
/** Comprobante de una marca: solo sirve para la misma persona, el mismo día y el mismo expediente. */
function comprobante_(ctx, marca, hoy, clave) { return firmar_([marca, ctx.correo, hoy, clave].join('|')); }
/** Lo que cada uno marcó hoy desde el panel (comienzo de cada comprobante), para poder deshacerlo aunque recargue la página. */
function marcasDe_(ctx, hoy) {
  var m = JSON.parse(PropertiesService.getScriptProperties().getProperty('marcas_' + ctx.persona.ID) || '{}');
  return m.dia === hoy ? m.l : [];
}
function guardarMarca_(ctx, hoy, prueba, sacar) {
  var t = prueba.slice(0, 12), l = marcasDe_(ctx, hoy).filter(function (x) { return x !== t; });
  if (!sacar) l.push(t);
  PropertiesService.getScriptProperties().setProperty('marcas_' + ctx.persona.ID, JSON.stringify({ dia: hoy, l: l.slice(-500) }));
}
/**
 * b: { fila, clave, marca, deshacer }, o { varias: [los mismos datos de cada una] }. Escribe en "Pase Mesa" (columna J) la fecha del día o, con marca "observado", la palabra "Observado";
 * solo si está vacía, y vuelve a leer para confirmar.
 * Con marca "subido" (solo desde marcarSubido_), pone la fecha del día en "PJN" (columna K).
 * "deshacer" es el comprobante que devolvió la marca: vacía la celda si todavía tiene lo mismo, el mismo día y la misma persona.
 */
function marcarFirmado_(ctx, b) {
  var id = PropertiesService.getScriptProperties().getProperty('ingresosId');
  if (!id || !puedeFirmar_(ctx)) throw aviso_('No tenés habilitado marcar expedientes como firmados u observados.');
  return deVarias_(b, function (x) { return firmarEn_(ctx, id, x, x.marca === 'observado' ? 'observado' : 'firmado'); });
}
function deVarias_(b, fn) {
  if (!Array.isArray(b.varias)) return fn(b);
  // Varias vistas del mismo expediente: cada una se controla por separado y, si alguna no se puede, las demás quedan hechas.
  if (!b.varias.length || b.varias.length > 20) throw aviso_('Se pueden marcar hasta 20 juntas.');
  return { varias: b.varias.map(function (x) {
    try { return fn(x || {}); }
    catch (e) { if (!e.publico) console.error(e.stack || e); return { error: e.publico ? e.message : 'No se pudo guardar. Probá de nuevo.' }; }
  }) };
}
function esDeHoy_(v, hoy) { var m = texto_(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return !!m && +m[1] === +hoy.slice(8) && +m[2] === +hoy.slice(5, 7) && m[3] === hoy.slice(0, 4); }
function firmarEn_(ctx, id, b, marca) {
  var clave = String(b.clave || ''), hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd');
  var obs = marca === 'observado', sub = marca === 'subido', titulo = { firmado: 'Firmado', observado: 'Observado', subido: 'Subido' }[marca], valor = obs ? 'Observado' : hoy.split('-').reverse().join('/');
  var col = sub ? 9 : 8, prueba = comprobante_(ctx, marca, hoy, clave); // columna, contando desde la B
  function esLoMarcado(v) { return obs ? texto_(v) === valor : esDeHoy_(v, hoy); }
  var r = buscarFila_(id, Math.floor(+b.fila) || 0, clave), celda = "'" + HOJA_INGRESOS + "'!" + (sub ? 'K' : 'J') + r.fila, exp = 'Jdo. ' + texto_(r.f[1]) + ' · ' + texto_(r.f[2]);
  if (b.deshacer) {
    if (b.deshacer !== prueba) throw aviso_('Solo se puede deshacer el mismo día. Corregilo en la planilla.');
    var egreso = !sub && texto_(r.f[9]);
    if (!esLoMarcado(r.f[col]) || egreso) throw aviso_('Alguien ya lo modificó en la planilla (' + (egreso ? 'tiene egreso' : texto_(r.f[col]) || 'está vacío') + '). No cambié nada.', { conflicto: true });
    Sheets.Spreadsheets.Values.clear({}, id, celda);
    registrar_(ctx, [[titulo + ': deshacer', exp, valor, '']]);
    guardarMarca_(ctx, hoy, prueba, true);
    return { fila: r.fila, clave: clave, hoy: hoy };
  }
  if (sub && !subible_(r.f)) throw aviso_(texto_(r.f[9]) ? 'Ya tenía "' + texto_(r.f[9]) + '" en PJN. No cambié nada.' : 'Ese expediente ya no está firmado. No cambié nada.', { conflicto: true });
  if (sub && !puedeSubir_(ctx, r.f)) throw aviso_('No tenés habilitado marcar ese expediente como subido.');
  if (!sub && !firmable_(ctx, r.f)) throw aviso_(texto_(r.f[8]) ? 'Ya tenía "' + texto_(r.f[8]) + '" en Pase a Mesa. No cambié nada.' : 'Ese expediente ya no está a tu firma. No cambié nada.', { conflicto: true });
  var vecinas = leerIngresos_(id, 'B' + Math.max(2, r.fila - 40) + ':K' + (r.fila + 40));
  Sheets.Spreadsheets.Values.update({ values: [[valor]] }, id, celda, { valueInputOption: 'USER_ENTERED' });
  var x = leerIngresos_(id, 'B' + r.fila + ':K' + r.fila)[0] || [];
  if (claveFila_(x) !== clave || !esLoMarcado(x[col])) {
    // Justo se insertaron o borraron filas y se escribió en la de al lado: se le devuelve lo que tenía.
    var otra = claveFila_(x), antes = vecinas.filter(function (f) { return claveFila_(f) === otra; })[0];
    if (esLoMarcado(x[col]) && otra !== clave && (antes || !texto_(x[0]))) {
      if (antes && texto_(antes[col])) Sheets.Spreadsheets.Values.update({ values: [[antes[col]]] }, id, celda, { valueInputOption: 'USER_ENTERED' });
      else Sheets.Spreadsheets.Values.clear({}, id, celda);
    }
    throw aviso_('La planilla se estaba modificando y no pude confirmar la marca. Actualizá la lista y revisá ese expediente.', { conflicto: true });
  }
  registrar_(ctx, [[titulo, exp, '', valor]]);
  guardarMarca_(ctx, hoy, prueba);
  return { fila: r.fila, clave: clave, hoy: hoy, marca: marca, deshacer: prueba, subir: !sub && !obs && puedeSubir_(ctx, x) };
}

/* Subido: el dictamen ya firmado se subió al PJN. Pone la fecha del día en "PJN" (columna K). Es una sola lista, "Para subir",
 * que se ve en Despacho y en Mesa de Entradas. Si cada uno ve lo suyo o lo de toda la oficina, y quién la marca, sale de la tabla de permisos. */
var SECCION_SUBIR = 'Subir al PJN';
/** Permiso de la columna "Subir al PJN": con "Ver y editar", los de toda la oficina; con otro acceso, solo lo propio; sin acceso, ''. */
function nivelSubir_(ctx) { var s = ctx.perfil.secciones.filter(function (x) { return x.seccion === SECCION_SUBIR; })[0]; return s ? s.nivel : ''; }
/** Firmado o visado, sin observar y sin fecha en PJN. */
function subible_(f) { return !!texto_(f[0]) && !!texto_(f[8]) && !observado_(f) && !texto_(f[9]); }
function puedeSubir_(ctx, f) {
  var n = nivelSubir_(ctx);
  return n === 'Ver y editar' || !!n && !!ctx.persona['Nick Despacho'] && texto_(f[4]) === ctx.persona['Nick Despacho'];
}
/** Comprobante para deshacer lo que esta persona marcó hoy como subido; si no, ''. */
function subidoHoy_(ctx, f, hoy, marcas) {
  if (!marcas.length || !texto_(f[8]) || !esDeHoy_(f[9], hoy)) return '';
  var t = comprobante_(ctx, 'subido', hoy, claveFila_(f));
  return marcas.indexOf(t.slice(0, 12)) >= 0 ? t : '';
}
/** b: { fila, clave } o { fila, clave, deshacer }. */
function marcarSubido_(ctx, b) { if (!nivelSubir_(ctx)) throw aviso_('No tenés habilitado marcar expedientes como subidos.'); return firmarEn_(ctx, ingresosId_(), b, 'subido'); }

/* A firmar: el despachante lo pasa a quien visa o firma. Completa lo que falte de "A firmar" (H, fecha del día) y "Destino" (I).
 * Si estaba observado, lo vuelve a mandar al mismo destino: actualiza la fecha y vacía "Pase Mesa" (J).
 * Si en "A firmar" había una anotación, la reemplaza por la fecha; queda en Registro y vuelve si se deshace. */
var ENVIOS = ['reenviado', 'enviado HI', 'enviado I', 'enviado H'];
function puedeEnviar_(ctx) { return ctx.perfil.secciones.some(function (s) { return s.seccion === 'Despacho'; }); }
/** Sin egreso, y sin enviar u observado. Cada uno, solo lo suyo, cualquiera sea su nivel de acceso. */
function enviable_(ctx, f) {
  return sinEnviar_(f) && !!ctx.persona['Nick Despacho'] && texto_(f[4]) === ctx.persona['Nick Despacho'];
}
function sinEnviar_(f) { return !!texto_(f[0]) && !texto_(f[9]) && (observado_(f) || !texto_(f[8]) && !(texto_(f[6]) && texto_(f[7]))); }
/** El dictamen no cambia la planilla: además del despachante, puede crearlo quien ve todo Despacho. */
function dictaminable_(ctx, f) {
  return enviable_(ctx, f) || sinEnviar_(f) && ctx.perfil.secciones.some(function (s) { return s.seccion === 'Despacho' && NIVELES.indexOf(s.nivel) >= NIVELES.indexOf('Ver todo'); });
}
/** ¿Hay una fecha en "A firmar"? Muchos anotan ahí mientras lo tienen ("AUD 11/03", "falta informe"): eso no es una fecha y, al pasarlo a la firma, se reemplaza. */
function conFecha_(f) { var dia = lectorDias_(0), i = dia(f[0]); return dia(f[6], i === null ? undefined : i) !== null; }
function observado_(f) { return /^obs/i.test(texto_(f[8])); }
/** Lo que tenía cada observado (o con una anotación) antes de volver a mandarlo hoy ([fecha, destino, pase]), para poder deshacerlo. Con "datos", lo guarda. */
function reenvios_(ctx, hoy, prueba, datos) {
  var pr = PropertiesService.getScriptProperties(), k = 'reenvios_' + ctx.persona.ID, m = JSON.parse(pr.getProperty(k) || '{}'), t = prueba.slice(0, 12);
  if (m.dia !== hoy) m = { dia: hoy, l: [] };
  if (datos) {
    m.l = m.l.filter(function (x) { return x[0] !== t; }).concat([[t].concat(datos)]).slice(-100);
    pr.setProperty(k, JSON.stringify(m));
  }
  return (m.l.filter(function (x) { return x[0] === t; })[0] || []).slice(1);
}
/** Las opciones del desplegable de la columna Destino. */
function destinosPosibles_(id) {
  var cache = CacheService.getScriptCache(), l = cache.get('destinos_' + id);
  if (l) return JSON.parse(l);
  try {
    var c = Sheets.Spreadsheets.get(id, { ranges: ["'" + HOJA_INGRESOS + "'!I2"], fields: 'sheets.data.rowData.values.dataValidation' }).sheets[0].data[0].rowData[0].values[0].dataValidation.condition;
    l = c.type === 'ONE_OF_LIST' ? c.values.map(function (v) { return v.userEnteredValue; }) : [];
  } catch (e) { console.error(e.stack || e); return []; }
  cache.put('destinos_' + id, JSON.stringify(l), 3600);
  return l;
}
/** El correo del destino (columna P) lo completa el script de la planilla solo cuando se escribe a mano: acá se toma del último expediente con el mismo destino. */
function correoDestino_(id, destino) { return ultimoCorreo_(id, 'I2:P', destino); }
/** El rango empieza en la columna del nombre y termina en la de su correo. */
function ultimoCorreo_(id, rango, nombre) {
  var l = leerIngresos_(id, rango), n = rango.charCodeAt(rango.length - 1) - rango.charCodeAt(0);
  for (var i = l.length - 1; i >= 0; i--) if (texto_(l[i][0]) === nombre && texto_(l[i][n])) return l[i][n];
  return '';
}
/** b: { fila, clave, destino }, { fila, clave, deshacer } o { varias: [...] }. */
function pasarAFirmar_(ctx, b) {
  var id = PropertiesService.getScriptProperties().getProperty('ingresosId');
  if (!id || !puedeEnviar_(ctx)) throw aviso_('No tenés habilitado pasar expedientes a la firma.');
  return deVarias_(b, function (x) { return enviarEn_(ctx, id, x); });
}
function enviarEn_(ctx, id, b) {
  var clave = String(b.clave || ''), hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd'), fecha = hoy.split('-').reverse().join('/');
  var r = buscarFila_(id, Math.floor(+b.fila) || 0, clave), f = r.f, hoja = "'" + HOJA_INGRESOS + "'!", exp = 'Jdo. ' + texto_(f[1]) + ' · ' + texto_(f[2]);
  function leer() { return leerIngresos_(id, 'B' + r.fila + ':K' + r.fila)[0] || []; }
  function base(x) { return [0, 1, 2, 3, 4].map(function (i) { return texto_(x[i]); }).join('|'); }
  if (b.deshacer) {
    var tipo = ENVIOS.filter(function (x) { return comprobante_(ctx, x, hoy, clave) === b.deshacer; })[0];
    if (!tipo) throw aviso_('Solo se puede deshacer el mismo día. Corregilo en la planilla.');
    if (texto_(f[8]) || texto_(f[9])) throw aviso_('Ya lo ' + (texto_(f[9]) ? 'egresaron' : /^obs/i.test(texto_(f[8])) ? 'observaron' : 'firmaron') + '. No cambié nada.', { conflicto: true });
    if (tipo === 'reenviado') {
      var a = reenvios_(ctx, hoy, b.deshacer);
      if (!a.length) throw aviso_('Ya no puedo deshacerlo. Corregilo en la planilla.');
      Sheets.Spreadsheets.Values.update({ values: [a] }, id, hoja + 'H' + r.fila + ':J' + r.fila, { valueInputOption: 'USER_ENTERED' });
      if (!a[1]) Sheets.Spreadsheets.Values.clear({}, id, hoja + 'P' + r.fila);
      registrar_(ctx, [['A firmar: deshacer', exp, texto_(f[6]) + ' · ' + texto_(f[7]), a.filter(String).join(' · ')]]);
      guardarMarca_(ctx, hoy, b.deshacer, true);
      return { fila: r.fila, clave: claveFila_(leer()), fecha: /^obs/i.test(a[2] || '') ? a[0] : '', destino: a[1], obs: /^obs/i.test(a[2] || '') };
    }
    var c = tipo.split(' ')[1], celdas = [hoja + (c === 'HI' ? 'H' + r.fila + ':I' : c) + r.fila];
    if (c !== 'H') celdas.push(hoja + 'P' + r.fila);
    celdas.forEach(function (x) { Sheets.Spreadsheets.Values.clear({}, id, x); });
    registrar_(ctx, [['A firmar: deshacer', exp, texto_(f[6]) + ' · ' + texto_(f[7]), '']]);
    guardarMarca_(ctx, hoy, b.deshacer, true);
    return { fila: r.fila, clave: claveFila_(leer()), fecha: c === 'I', destino: c === 'H' ? texto_(f[7]) : '' };
  }
  if (!enviable_(ctx, f)) throw aviso_(texto_(f[8]) && !observado_(f) || texto_(f[9]) || !texto_(f[8]) && texto_(f[6]) && texto_(f[7]) ? 'Ese expediente ya se había pasado a la firma. No cambié nada.' : 'Ese expediente no está a tu nombre. No cambié nada.', { conflicto: true });
  var obs = observado_(f), nota = !!texto_(f[6]) && !conFecha_(f), falta = (conFecha_(f) ? '' : 'H') + (texto_(f[7]) ? '' : 'I'), destino = texto_(f[7]) || texto_(b.destino);
  if (!texto_(f[7]) && destinosPosibles_(id).indexOf(destino) < 0) throw aviso_('Elegí a quién se lo pasás.');
  var correo = falta.indexOf('I') < 0 ? '' : correoDestino_(id, destino), vecinas = leerIngresos_(id, 'B' + Math.max(2, r.fila - 40) + ':K' + (r.fila + 40));
  var celda = hoja + 'H' + r.fila + (obs ? ':J' : ':I') + r.fila;
  Sheets.Spreadsheets.Values.update({ values: [obs ? [fecha, destino, ''] : [conFecha_(f) ? texto_(f[6]) : fecha, destino]] }, id, celda, { valueInputOption: 'USER_ENTERED' });
  var x = leer();
  if (base(x) !== base(f) || !conFecha_(x) || texto_(x[7]) !== destino || texto_(x[8])) {
    // Justo se insertaron o borraron filas y se escribió en la de al lado: se le devuelve lo que tenía.
    var otra = base(x), antes = vecinas.filter(function (y) { return base(y) === otra; });
    if (otra !== base(f) && texto_(x[7]) === destino && (antes.length === 1 || !texto_(x[0]))) Sheets.Spreadsheets.Values.update({ values: [(antes.length ? [antes[0][6] || '', antes[0][7] || '', antes[0][8] || ''] : ['', '', '']).slice(0, obs ? 3 : 2)] }, id, celda, { valueInputOption: 'USER_ENTERED' });
    throw aviso_('La planilla se estaba modificando y no pude confirmarlo. Actualizá la lista y revisá ese expediente.', { conflicto: true });
  }
  if (correo) Sheets.Spreadsheets.Values.update({ values: [[correo]] }, id, hoja + 'P' + r.fila, { valueInputOption: 'RAW' });
  var nueva = claveFila_(x), prueba = comprobante_(ctx, obs || nota ? 'reenviado' : 'enviado ' + falta, hoy, nueva);
  if (obs || nota) reenvios_(ctx, hoy, prueba, [f[6], f[7], f[8]].map(texto_));
  registrar_(ctx, [['A firmar', exp, obs || nota ? [f[6], f[7], f[8]].map(texto_).filter(String).join(' · ') : '', texto_(x[6]) + ' · ' + destino]]);
  guardarMarca_(ctx, hoy, prueba);
  return { fila: r.fila, clave: nueva, hoy: hoy, destino: destino, deshacer: prueba, firmar: puedeFirmar_(ctx) && firmable_(ctx, x) };
}

/** Prueba desde el editor, sobre la planilla de PRUEBA (mesaId): pasa a la firma de Maxi el primer expediente sin despachar, lo deshace, y repite como si estuviera observado. Deja todo como estaba, salvo unos renglones en Registro. */
function probarEnvio() {
  var id = mesaId_(), padron = leerPadron_(), p = padron.personas.filter(function (x) { return x['Nick Firma'] === 'Maxi'; })[0], fila = 0, f;
  if (id === PropertiesService.getScriptProperties().getProperty('ingresosId')) throw new Error('No es la planilla de prueba.');
  var ctx = { correo: 'prueba', persona: p, padron: padron, perfil: { secciones: [{ seccion: 'Despacho', nivel: 'Lo propio' }] } };
  function ver() { return JSON.stringify(leerIngresos_(id, 'B' + fila + ':P' + fila)[0].filter(function (x, i) { return i > 4; })); }
  leerIngresos_(id, 'B2:K').some(function (x, i) { p['Nick Despacho'] = texto_(x[4]); if (enviable_(ctx, x) && !texto_(x[6]) && !texto_(x[7])) { fila = i + 2; f = x; return true; } });
  if (!fila) throw new Error('No hay expedientes sin despachar en la planilla de prueba.');
  console.log('fila ' + fila + ' antes ' + ver() + ' opciones ' + destinosPosibles_(id).join(', '));
  var r = enviarEn_(ctx, id, { fila: fila, clave: claveFila_(f), destino: 'Maxi' });
  console.log('enviado ' + ver());
  enviarEn_(ctx, id, { fila: fila, clave: r.clave, deshacer: r.deshacer });
  console.log('deshecho ' + ver());
  var hj = "'" + HOJA_INGRESOS + "'!H" + fila + ':J' + fila;
  Sheets.Spreadsheets.Values.update({ values: [['01/12/2026', 'Maxi', 'Observado']] }, id, hj, { valueInputOption: 'USER_ENTERED' });
  try {
    r = enviarEn_(ctx, id, { fila: fila, clave: claveFila_(leerIngresos_(id, 'B' + fila + ':K' + fila)[0]) });
    console.log('observado enviado ' + ver());
    enviarEn_(ctx, id, { fila: fila, clave: r.clave, deshacer: r.deshacer });
    console.log('observado deshecho ' + ver());
  } finally { Sheets.Spreadsheets.Values.clear({}, id, hj); }
  console.log('final ' + ver());
}

/** Prueba desde el editor, sobre la planilla de PRUEBA (mesaId): marca y deshace, de las dos maneras, el primer expediente a la firma de Maxi. Deja todo como estaba, salvo cuatro renglones en Registro. */
function probarFirmado() {
  var id = mesaId_(), padron = leerPadron_(), p = padron.personas.filter(function (x) { return x['Nick Firma'] === 'Maxi'; })[0];
  if (id === PropertiesService.getScriptProperties().getProperty('ingresosId')) throw new Error('No es la planilla de prueba.');
  var ctx = { correo: 'prueba', persona: p, padron: padron }, fila = 0, f;
  leerIngresos_(id, 'B2:K').some(function (x, i) { if (firmable_(ctx, x)) { fila = i + 2; f = x; return true; } });
  if (!fila) throw new Error('No hay expedientes a la firma de Maxi en la planilla de prueba.');
  ['firmado', 'observado'].forEach(function (marca) {
    var clave = claveFila_(f), r = firmarEn_(ctx, id, { fila: fila, clave: clave }, marca), medio = leerIngresos_(id, 'B' + fila + ':N' + fila)[0];
    firmarEn_(ctx, id, { fila: fila, clave: clave, deshacer: r.deshacer }, marca);
    console.log(JSON.stringify({ marca: marca, fila: fila, columnaJ: medio[8], columnaN: medio[12], deshecha: texto_((leerIngresos_(id, 'B' + fila + ':K' + fila)[0] || [])[8]) === '' }));
  });
}

/** Prueba desde el editor, sobre la planilla de PRUEBA (mesaId): marca como subido el primer expediente firmado (si no hay, firma uno para la prueba) y lo deshace. Deja todo como estaba, salvo unos renglones en Registro. */
function probarSubido() {
  var id = mesaId_(), padron = leerPadron_(), p = Object.assign({}, padron.personas[0]), fila = 0, f, hj = "'" + HOJA_INGRESOS + "'!J";
  if (id === PropertiesService.getScriptProperties().getProperty('ingresosId')) throw new Error('No es la planilla de prueba.');
  var ctx = { correo: 'prueba', persona: p, padron: padron, perfil: { secciones: [{ seccion: SECCION_SUBIR, nivel: 'Lo propio' }] } }, l = leerIngresos_(id, 'B2:K'), firme = '';
  function ver() { return JSON.stringify(leerIngresos_(id, 'B' + fila + ':N' + fila)[0].slice(6)); }
  l.some(function (x, i) { if (subible_(x)) { fila = i + 2; f = x; return true; } });
  if (!fila) l.some(function (x, i) { if (texto_(x[0]) && !texto_(x[8]) && !texto_(x[9])) { fila = i + 2; f = x; firme = hj + fila; return true; } });
  if (!fila) throw new Error('No hay expedientes para probar en la planilla de prueba.');
  p['Nick Despacho'] = texto_(f[4]); console.log('fila ' + fila + ' antes ' + ver());
  if (firme) Sheets.Spreadsheets.Values.update({ values: [['01/12/2026']] }, id, firme, { valueInputOption: 'USER_ENTERED' });
  try {
    var c = claveFila_(f), r = firmarEn_(ctx, id, { fila: fila, clave: c }, 'subido');
    console.log('subido ' + ver());
    firmarEn_(ctx, id, { fila: fila, clave: c, deshacer: r.deshacer }, 'subido');
  } finally { if (firme) Sheets.Spreadsheets.Values.clear({}, id, firme); }
  console.log('final ' + ver());
}

/* ===== Mesa de Entradas ===== */

/**
 * La Bandeja la carga la extensión del webmail en la planilla de ingresos. El panel la lee directamente;
 * para corregir, aprobar o rechazar usa las funciones del script de esa planilla (ver ordenMesa_).
 */
function mesaId_() {
  var id = PropertiesService.getScriptProperties().getProperty('mesaId');
  if (!id) throw aviso_('Todavía no está conectada la planilla de ingresos.');
  return id;
}
/** Filas de la Bandeja. Los campos que se corrigen van tal como están en la celda, para detectar cambios de otra persona. */
function leerBandeja_(valores) {
  function celda(x) { return x === null || x === undefined ? '' : String(x); }
  return (valores || []).map(function (f, i) {
    var estado = texto_(f[0]) || 'Pendiente';
    return {
      fila: i + 2, estado: estado, pendiente: estado === 'Pendiente' && !texto_(f[15]), recibido: momento_(f[1]),
      juz: celda(f[2]), nro: celda(f[3]), caratula: celda(f[4]), urgente: celda(f[5]), despacha: celda(f[6]), vence: iso_(f[7]),
      alertas: texto_(f[8]), nota: celda(f[9]), motivo: texto_(f[10]), enlace: texto_(f[11]), adjuntos: texto_(f[12]), asunto: texto_(f[13]),
      msg: texto_(f[14]), pasado: momento_(f[15])
    };
  }).filter(function (f) { return f.recibido || f.nro; });
}

/** Todos los registros de Ingresos y Egresos, para consultar desde Mesa de Entradas. No escribe nada. Van los de toda la oficina a cualquiera que entre a Mesa: todos los empleados pueden ver todos los casos. "todos" dice si además tiene la Planilla ("Ver todo" o más). Las fechas van como días desde "base". */
function verExpedientes_(ctx) {
  exigir_(ctx, SECCION_MESA, 'Lo propio');
  var id = PropertiesService.getScriptProperties().getProperty('ingresosId'), TZ = 'America/Argentina/Buenos_Aires', nick = ctx.persona['Nick Despacho'];
  if (!id) throw aviso_('Todavía no está conectada la planilla de Ingresos y Egresos.');
  var todos = ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_MESA && NIVELES.indexOf(s.nivel) >= NIVELES.indexOf('Ver todo'); });
  var ahora = new Date(), hoy = Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd'), base = (hoy.slice(0, 4) - 1) + '-01-01', dia = lectorDias_(Date.UTC(+base.slice(0, 4), 0, 1));
  var despachantes = [], destinos = [], filas = [], subir = {}, desubir = {}, notas = {}, textos = {}, marcas = marcasDe_(ctx, hoy);
  function idx(l, v) { var i = l.indexOf(v); return i < 0 ? l.push(v) - 1 : i; }
  leerIngresos_(id, 'B2:K').forEach(function (f, i) {
    var ingreso = dia(f[0]); if (ingreso === null) return;
    var propio = todos || !!nick && texto_(f[4]) === nick;
    var ds = subidoHoy_(ctx, f, hoy, marcas);
    if (propio && subible_(f) && puedeSubir_(ctx, f)) subir[filas.length] = claveFila_(f); else if (ds) desubir[filas.length] = [claveFila_(f), ds]; // para marcarlo como subido, o deshacerlo
    var pase = texto_(f[8]), p = !pase ? null : observado_(f) ? -1 : dia(pase, ingreso); // como en Despacho: -1 observado, -2 pasado sin fecha
    if (pase && p === null && !texto_(f[9])) notas[filas.length] = pase.slice(0, 40); // lo que dice en lugar de la fecha: un nombre, "preg"
    [5, 6, 8, 9].forEach(function (c) { var t = texto_(f[c]); if (t && dia(t, ingreso) === null) (textos[filas.length] = textos[filas.length] || {})[c] = t.slice(0, 40); }); // lo que dice la planilla donde debería ir una fecha
    filas.push([ingreso, texto_(f[1]), texto_(f[2]), texto_(f[3]).slice(0, 160), idx(despachantes, texto_(f[4])), dia(f[5], ingreso), dia(f[6], ingreso), idx(destinos, texto_(f[7])), pase && p === null ? -2 : p, dia(f[9], ingreso), i + 2]);
  });
  var editar = ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_MESA && s.nivel === 'Ver y editar'; });
  return { base: base, hoy: hoy, hora: Utilities.formatDate(ahora, TZ, 'HH:mm'), todos: todos, editar: editar, despachantes: despachantes, destinos: destinos, filas: filas, subir: subir, desubir: desubir, notas: notas, textos: textos };
}

/* ===== Editar un registro de Ingresos y Egresos (columnas B a K) desde Mesa de Entradas =====
   Cada fila se reconoce por su ID (columna Q). Antes de escribir se controla que siga igual a lo que la persona vio, y después se vuelve a leer. */
var CAMPOS_EXP = ['Ingreso', 'Juzgado', 'Número', 'Carátula', 'Despacha', 'Vence', 'A firmar', 'Destino', 'Pase a Mesa', 'PJN'];
var FECHAS_EXP = [0, 5, 6, 8, 9], COL_MAIL_DESPACHA = 13, COL_MAIL_DESTINO = 14, COL_ID_EXP = 15; // contando desde la columna B
function ingresosId_() {
  var id = PropertiesService.getScriptProperties().getProperty('ingresosId');
  if (!id) throw aviso_('Todavía no está conectada la planilla de Ingresos y Egresos.');
  return id;
}
/** Una fila completa, de B a Q. Con "crudo", los valores guardados y no lo que se ve (las fechas, como número). */
function filaExp_(id, fila, crudo) {
  var f = (Sheets.Spreadsheets.Values.get(id, "'" + HOJA_INGRESOS + "'!B" + fila + ':Q' + fila, { valueRenderOption: crudo ? 'UNFORMATTED_VALUE' : 'FORMATTED_VALUE' }).values || [])[0] || [];
  while (f.length <= COL_ID_EXP) f.push('');
  return crudo ? f : f.map(texto_);
}
function isoExp_(v) { var n = lectorDias_(0)(v); return n === null ? '' : new Date(n * 86400000).toISOString().slice(0, 10); }
/** Feriados y demás días de la hoja "Días no laborables" de la misma planilla, para calcular el vencimiento como ella. Si no se puede leer, null. */
function noLaborablesExp_(id) {
  try {
    var dia = lectorDias_(0), l = Sheets.Spreadsheets.Values.get(id, "'Días no laborables'!A2:A", { valueRenderOption: 'FORMATTED_VALUE' }).values || [];
    return l.map(function (x) { return dia(texto_(x[0]).replace(/^\D+/, '')); }).filter(function (n) { return n !== null; }).map(function (n) { return new Date(n * 86400000).toISOString().slice(0, 10); });
  } catch (e) { console.error(e.stack || e); return null; }
}
function despachantesExp_(ctx) {
  return ctx.padron.personas.filter(function (p) { return p.Estado === 'Activo' && p['Nick Despacho']; }).map(function (p) { return p['Nick Despacho']; }).sort();
}
/** Fila actual del registro, aunque se hayan insertado u ordenado filas. Ante la duda, no elige. */
function ubicarExp_(id, fila, uid, clave) {
  fila = Math.floor(+fila) || 0;
  if (!uid) return buscarFila_(id, fila, clave).fila;
  if (fila >= 2 && filaExp_(id, fila)[COL_ID_EXP] === uid) return fila;
  var l = [];
  leerIngresos_(id, 'Q2:Q').forEach(function (x, i) { if (texto_(x[0]) === uid) l.push(i + 2); });
  if (l.length !== 1) throw aviso_(l.length ? 'Ese registro está dos veces en la planilla y no sé cuál es. Corregilo ahí.' : 'Ese registro ya no está en la planilla. Actualizá la lista.', { conflicto: true });
  return l[0];
}
/** b: { fila, ingreso (AAAA-MM-DD), juz, nro }: lo que muestra la lista. Devuelve el registro como está ahora. */
function abrirExpediente_(ctx, id, b) {
  function es(f) { return texto_(f[1]) === texto_(b.juz) && texto_(f[2]) === texto_(b.nro) && isoExp_(f[0]) === b.ingreso; }
  var fila = Math.floor(+b.fila) || 0, f = fila >= 2 ? filaExp_(id, fila) : [];
  if (!es(f)) {
    var l = []; leerIngresos_(id, 'B2:K').forEach(function (x, i) { if (es(x)) l.push(i + 2); });
    if (l.length !== 1) throw aviso_('Ese registro cambió en la planilla. Actualizá la lista y probá de nuevo.', { conflicto: true });
    fila = l[0]; f = filaExp_(id, fila);
  }
  var uid = f[COL_ID_EXP], v = f.slice(0, 10);
  return { fila: fila, id: uid, valores: v, fechas: v.map(function (x, i) { return FECHAS_EXP.indexOf(i) < 0 ? '' : isoExp_(x); }), despachantes: despachantesExp_(ctx), destinos: destinosPosibles_(id), noLaborables: noLaborablesExp_(id),
    deshacer: edicionesExp_(ctx).reduce(function (r, e) { return e.k === (uid || claveFila_(v)) ? (e.nuevo ? 'nuevo' : 'cambio') : r; }, '') };
}
/** Lo que cada uno editó hoy, con lo que había antes, para poder deshacerlo. Con "l", lo guarda. */
function edicionesExp_(ctx, l) {
  var pr = PropertiesService.getScriptProperties(), k = 'ediciones_' + ctx.persona.ID, hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd');
  if (!l) { var m = JSON.parse(pr.getProperty(k) || '{}'); return m.dia === hoy ? m.l : []; }
  function txt() { return JSON.stringify({ dia: hoy, l: l }); }
  while (l.length > 1 && Utilities.newBlob(txt()).getBytes().length > 8500) l.shift(); // cada propiedad admite 9 KB: quedan las últimas
  pr.setProperty(k, txt());
}
/** Valida un campo y devuelve lo que se guarda: texto, número (las fechas, como las cuenta Sheets) o ''. */
function valorExp_(ctx, id, c, v) {
  v = texto_(v);
  if (c === 8 && v === 'Observado') return v;
  if (FECHAS_EXP.indexOf(c) >= 0) {
    if (!v && c !== 0) return '';
    var d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T00:00:00Z') : null;
    if (!d || isNaN(d) || d.toISOString().slice(0, 10) !== v || v < '2020' || v > '2035-12-31') throw aviso_(CAMPOS_EXP[c] + ': la fecha no es válida.');
    if (c !== 5 && v > Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd')) throw aviso_(CAMPOS_EXP[c] + ': la fecha no puede ser futura.');
    return d.getTime() / 86400000 + 25569;
  }
  if (c === 1) { if (!/^(T|C|CC)?\d{1,3}$/i.test(v)) throw aviso_('Usá el número del juzgado, o T73 si es laboral.'); return /^\d+$/.test(v) ? +v : v.toUpperCase(); }
  if (c === 2) { if (!/^[1-9]\d{0,5}\/(19|20)\d{2}(\/(\d+|CA\d{3}))*$/i.test(v)) throw aviso_('El número va como 1234/2026, sin ceros adelante. Si es un incidente, agregá /1 o /CA001.'); return v.toUpperCase(); }
  if (c === 3) { v = v.replace(/\s+/g, ' '); if (!v || v.length > 1000) throw aviso_('Completá la carátula (hasta 1000 letras).'); return v; }
  if (c === 4 && despachantesExp_(ctx).indexOf(v) < 0) throw aviso_('Elegí un despachante de la lista.');
  if (c === 7 && v && destinosPosibles_(id).indexOf(v) < 0) throw aviso_('Elegí un destino de la lista.');
  return v;
}
/** Escribe juntas las celdas de una fila. celdas: { columna desde B: valor }. Textos y números van tal cual, sin que Sheets los interprete ("12/2026" no se vuelve fecha). */
function escribirExp_(id, fila, celdas) {
  var hoja = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties(sheetId,title)' }).sheets.filter(function (h) { return h.properties.title === HOJA_INGRESOS; })[0].properties.sheetId;
  Sheets.Spreadsheets.batchUpdate({ requests: Object.keys(celdas).map(function (k) {
    var c = +k, v = celdas[k], fecha = typeof v === 'number' && FECHAS_EXP.indexOf(c) >= 0, x = { userEnteredValue: v === '' ? {} : typeof v === 'number' ? { numberValue: v } : { stringValue: String(v) } };
    if (fecha) x.userEnteredFormat = { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } };
    return { updateCells: { range: { sheetId: hoja, startRowIndex: fila - 1, endRowIndex: fila, startColumnIndex: c + 1, endColumnIndex: c + 2 }, rows: [{ values: [x] }], fields: 'userEnteredValue' + (fecha ? ',userEnteredFormat.numberFormat' : '') } };
  }) }, id);
}
/** Escribe y confirma. Si justo se movieron las filas, le devuelve a la otra lo que tenía. */
function escribirSeguroExp_(id, fila, uid, celdas, antes) {
  var desde = Math.max(2, fila - 40), vecinas = Sheets.Spreadsheets.Values.get(id, "'" + HOJA_INGRESOS + "'!B" + desde + ':Q' + (fila + 40), { valueRenderOption: 'UNFORMATTED_VALUE' }).values || [];
  escribirExp_(id, fila, celdas);
  var x = filaExp_(id, fila), crudo = filaExp_(id, fila, true);
  function toca(i) { return celdas[i] !== undefined; }
  var misma = uid ? x[COL_ID_EXP] === uid : antes.every(function (v, i) { return toca(i) || x[i] === v; });
  if (misma && Object.keys(celdas).every(function (k) { return texto_(crudo[k]) === texto_(celdas[k]); })) return x;
  var otra = !misma && x[COL_ID_EXP] ? vecinas.filter(function (v) { return texto_(v[COL_ID_EXP]) === x[COL_ID_EXP]; }) : [];
  if (otra.length === 1) { var vuelve = {}; Object.keys(celdas).forEach(function (k) { vuelve[k] = otra[0][k] === undefined ? '' : otra[0][k]; }); escribirExp_(id, fila, vuelve); }
  throw aviso_('La planilla se estaba modificando y no pude confirmar el cambio. Actualizá la lista y revisá ese expediente.', { conflicto: true });
}
/** b: { fila, id, antes: [los diez valores que vio], cambios: { columna desde B: valor } }. Las fechas van AAAA-MM-DD. */
function guardarExpediente_(ctx, id, b) {
  var antes = (Array.isArray(b.antes) ? b.antes : []).slice(0, 10).map(texto_), uid = texto_(b.id), celdas = {}, cambia = Object.keys(b.cambios || {}).filter(function (k) { return /^\d$/.test(k); });
  if (antes.length !== 10 || !cambia.length) throw aviso_('No hay cambios para guardar.');
  cambia.forEach(function (k) { celdas[k] = valorExp_(ctx, id, +k, b.cambios[k]); });
  if (celdas[4] === '') throw aviso_('Elegí un despachante de la lista.');
  var fila = ubicarExp_(id, b.fila, uid, claveFila_(antes)), f = filaExp_(id, fila), crudo = filaExp_(id, fila, true);
  if (antes.some(function (v, i) { return f[i] !== v; })) throw aviso_('Alguien cambió ese registro en la planilla mientras lo editabas. No guardé nada: volvé a abrirlo.', { conflicto: true });
  // El script de la planilla completa los correos solo cuando se escribe a mano: acá se copian del último registro con el mismo nombre.
  if (celdas[4] !== undefined) celdas[COL_MAIL_DESPACHA] = ultimoCorreo_(id, 'F2:O', celdas[4]);
  if (celdas[7] !== undefined) celdas[COL_MAIL_DESTINO] = celdas[7] ? ultimoCorreo_(id, 'I2:P', celdas[7]) : '';
  var x = escribirSeguroExp_(id, fila, uid, celdas, f), previo = {}, quedo = {};
  Object.keys(celdas).forEach(function (k) { previo[k] = crudo[k]; quedo[k] = x[k]; });
  registrar_(ctx, cambia.map(function (k) { return ['Expediente: ' + CAMPOS_EXP[k], 'Jdo. ' + x[1] + ' · ' + x[2], f[k], x[k]]; }));
  edicionesExp_(ctx, edicionesExp_(ctx).concat([{ k: uid || claveFila_(x), a: previo, q: quedo }]));
  return { fila: fila, id: uid, valores: x.slice(0, 10) };
}
/** b: { fila, id, valores, deshacer: true }. Deshace lo último que la misma persona cambió hoy en ese registro. */
function deshacerExpediente_(ctx, id, b) {
  var uid = texto_(b.id), clave = claveFila_(Array.isArray(b.valores) ? b.valores : []), l = edicionesExp_(ctx), n = -1;
  l.forEach(function (e, i) { if (e.k === (uid || clave)) n = i; });
  if (n < 0) throw aviso_('Solo se puede deshacer el mismo día. Corregilo con el lápiz.');
  var e = l[n], fila = ubicarExp_(id, b.fila, uid, clave), f = filaExp_(id, fila);
  if (Object.keys(e.q).some(function (k) { return f[k] !== e.q[k]; })) throw aviso_('Alguien ya lo volvió a cambiar en la planilla. No cambié nada.', { conflicto: true });
  if (e.nuevo) return quitarNuevo_(ctx, id, fila, uid, f, l, n);
  var x = escribirSeguroExp_(id, fila, uid, e.a, f);
  registrar_(ctx, Object.keys(e.a).filter(function (k) { return +k < 10; }).map(function (k) { return ['Expediente: deshacer ' + CAMPOS_EXP[k], 'Jdo. ' + x[1] + ' · ' + x[2], f[k], x[k]]; }));
  l.splice(n, 1); if (!uid) l.forEach(function (y) { if (y.k === clave) y.k = claveFila_(x); });
  edicionesExp_(ctx, l);
  return { fila: fila, id: uid, valores: x.slice(0, 10) };
}

/* ----- Cargar un registro nuevo: lo que no llega por correo (oficios, cédulas, papel) ----- */
var CARGA_EXP = [0, 1, 2, 3, 4, 5], COL_CONEXOS = 11, COL_FORMULA_EXP = 12; // la columna N tiene una fórmula ya puesta en cada fila: no se toca
/** Lo que necesita el formulario: despachantes, días no laborables, cómo se reparte (hoja "Despachantes") y quién está de licencia. */
function paraCargar_(ctx, id) {
  var quienes = despachantesExp_(ctx), hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd'), licencias = {}, reglas = [];
  try { reglas = (Sheets.Spreadsheets.Values.get(id, "'Despachantes'!A2:C", { valueRenderOption: 'FORMATTED_VALUE' }).values || []).map(function (f) { return [texto_(f[0]), texto_(f[1]), texto_(f[2])]; }).filter(function (f) { return (f[0] || f[1]) && quienes.indexOf(f[2]) >= 0; }); }
  catch (e) { console.error(e.stack || e); }
  leerLicencias_().forEach(function (l) {
    var p = l.Desde <= hoy && (!l.Hasta || l.Hasta >= hoy) && ctx.padron.personas.filter(function (x) { return x.ID === l.idPersona; })[0];
    if (p && p['Nick Despacho']) licencias[p['Nick Despacho']] = l.Hasta;
  });
  return { hoy: hoy, despachantes: quienes, noLaborables: noLaborablesExp_(id), reglas: reglas, licencias: licencias };
}
/** b: { valores: [ingreso, juzgado, número, carátula, despacha, vence] (fechas AAAA-MM-DD), conexos, igual: cargarlo aunque ya esté ese día }. Va en la primera fila libre después del último registro. */
function cargarExpediente_(ctx, id, b) {
  var celdas = {}, v = Array.isArray(b.valores) ? b.valores : [];
  CARGA_EXP.forEach(function (c) { celdas[c] = valorExp_(ctx, id, c, v[c]); });
  if (celdas[5] === '') throw aviso_('Indicá el vencimiento.');
  if (celdas[5] < celdas[0]) throw aviso_('El vencimiento queda antes del ingreso.');
  if (texto_(b.conexos)) celdas[COL_CONEXOS] = texto_(b.conexos).replace(/\s+/g, ' ').slice(0, 200);
  function num(t) { return texto_(t).replace(/\s+/g, '').toUpperCase().replace(/^0+/, '').replace(/^(\d+)\/(\d\d)(?=\/|$)/, '$1/20$2'); }
  function vacia(f) { return !f.some(function (x, i) { return i !== COL_FORMULA_EXP && texto_(x); }); }
  var todo = leerIngresos_(id, 'B2:Q'), n = todo.length, uid = Utilities.getUuid();
  if (b.igual !== true && todo.some(function (f) { return num(f[2]) === num(celdas[2]) && isoExp_(f[0]) === texto_(v[0]); })) throw aviso_('El ' + num(celdas[2]) + ' ya está cargado con ese día de ingreso.', { repetido: true });
  while (n && vacia(todo[n - 1])) n--;
  var fila = n + 2, hoja = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties(title,gridProperties.rowCount)' }).sheets.filter(function (h) { return h.properties.title === HOJA_INGRESOS; })[0];
  if (fila > hoja.properties.gridProperties.rowCount) throw aviso_('No quedan filas libres en la planilla. Hay que agregarle filas al final.');
  celdas[COL_MAIL_DESPACHA] = ultimoCorreo_(id, 'F2:O', celdas[4]); celdas[COL_ID_EXP] = uid;
  // Justo antes de escribir se controla que la fila siga libre y que arriba esté el mismo registro.
  var desde = Math.max(2, fila - 30);
  function zona(crudo) { return Sheets.Spreadsheets.Values.get(id, "'" + HOJA_INGRESOS + "'!B" + desde + ':Q' + Math.min(fila + 30, hoja.properties.gridProperties.rowCount), { valueRenderOption: crudo ? 'UNFORMATTED_VALUE' : 'FORMATTED_VALUE' }).values || []; }
  var antes = zona(true), en = fila - desde;
  if (antes.slice(en).some(function (f) { return !vacia(f); }) || en && vacia(antes[en - 1] || [])) throw aviso_('Alguien está cargando en la planilla en este momento. Probá de nuevo.', { conflicto: true });
  escribirExp_(id, fila, celdas);
  var luego = zona(true), x = filaExp_(id, fila), ids = luego.map(function (f) { return texto_(f[COL_ID_EXP]); });
  // Si justo se insertó una fila arriba, se escribió sobre otro registro: se le devuelve lo que tenía.
  var pisado = antes.slice(Math.max(0, en - 12), en).filter(function (f) { return texto_(f[COL_ID_EXP]) && ids.indexOf(texto_(f[COL_ID_EXP])) < 0; });
  if (pisado.length === 1 && x[COL_ID_EXP] === uid) { var vuelve = {}; Object.keys(celdas).forEach(function (k) { vuelve[k] = pisado[0][k] === undefined ? '' : pisado[0][k]; }); escribirExp_(id, fila, vuelve); }
  if (pisado.length || x[COL_ID_EXP] !== uid || !Object.keys(celdas).every(function (k) { return texto_((luego[en] || [])[k]) === texto_(celdas[k]); })) throw aviso_('La planilla se estaba modificando y no pude confirmar la carga. Actualizá la lista y fijate si quedó.', { conflicto: true });
  var quedo = {}; Object.keys(celdas).forEach(function (k) { quedo[k] = x[k]; });
  registrar_(ctx, [['Expediente: nuevo', 'Jdo. ' + x[1] + ' · ' + x[2], '', x[3].slice(0, 200) + ' · ' + x[4]]]);
  edicionesExp_(ctx, edicionesExp_(ctx).concat([{ k: uid, nuevo: true, q: quedo }]));
  return { fila: fila, id: uid, valores: x.slice(0, 10) };
}
/** Deshacer una carga: vacía la fila, solo si nadie le agregó nada (ni "A firmar", ni destino, ni pase). */
function quitarNuevo_(ctx, id, fila, uid, f, l, n) {
  var e = l[n], celdas = {};
  if (f.some(function (v, i) { return v && i !== COL_FORMULA_EXP && e.q[i] === undefined; })) throw aviso_('Ese registro ya tiene movimientos. No lo quité.', { conflicto: true });
  Object.keys(e.q).forEach(function (k) { celdas[k] = ''; });
  if (filaExp_(id, fila)[COL_ID_EXP] !== uid) throw aviso_('La planilla se estaba modificando. Probá de nuevo.', { conflicto: true });
  escribirExp_(id, fila, celdas);
  if (filaExp_(id, fila).some(function (v, i) { return v && i !== COL_FORMULA_EXP; })) throw aviso_('La planilla se estaba modificando y no pude confirmar el cambio. Actualizá la lista y revisá ese expediente.', { conflicto: true });
  registrar_(ctx, [['Expediente: deshacer nuevo', 'Jdo. ' + f[1] + ' · ' + f[2], f[3].slice(0, 200) + ' · ' + f[4], '']]);
  l.splice(n, 1); edicionesExp_(ctx, l);
  return { fila: fila, id: uid, quitado: true };
}
/** Prueba desde el editor, solo en la planilla de prueba: carga un registro, lo quita y compara. */
function probarCarga() {
  var id = mesaId_(), padron = leerPadron_(), p = padron.personas.filter(function (x) { return x['Nick Firma'] === 'Maxi'; })[0];
  if (id === PropertiesService.getScriptProperties().getProperty('ingresosId')) throw new Error('No es la planilla de prueba.');
  var ctx = { correo: 'prueba', persona: p, padron: padron }, hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd');
  function todo() { return JSON.stringify(leerIngresos_(id, 'B2:Q')); }
  var antes = todo(), r = cargarExpediente_(ctx, id, { valores: [hoy, '83', '12/2026', '=PRUEBA s/CARGA', despachantesExp_(ctx)[0], hoy], conexos: 'prueba' });
  console.log('fila ' + r.fila + ' cargada ' + JSON.stringify(filaExp_(id, r.fila)) + ' crudo ' + JSON.stringify(filaExp_(id, r.fila, true)));
  try { cargarExpediente_(ctx, id, { valores: [hoy, '83', '12/2026', 'X', despachantesExp_(ctx)[0], hoy] }); console.log('MAL: no avisó que estaba repetido'); } catch (e) { console.log('repetido: ' + e.message); }
  deshacerExpediente_(ctx, id, { fila: r.fila, id: r.id, valores: r.valores, deshacer: true });
  console.log(todo() === antes ? 'quitada: quedó igual' : 'DISTINTA');
}
/** Audiencias con número de expediente, en breve, para la Consulta de Mesa: [número, fecha, hora, modalidad, quién va, ID, estado de la ficha, archivos, qué pasó, resultado]. Cada archivo: [nombre, enlace si no está en Drive]. De toda la oficina: todos los empleados pueden ver todos los casos. */
function audienciasExptes_(ctx) {
  if (!PropertiesService.getScriptProperties().getProperty('audienciasId')) return { filas: [] };
  var porId = {}; ctx.padron.personas.forEach(function (p) { porId[p.ID] = p; });
  return { filas: leerAud_().lista.filter(function (a) { return !a.Estado && /\d+\s*\/\s*\d{2}/.test(a['Expte.']); }).map(function (a) {
    var p = porId[a['ID asignado']];
    return [a['Expte.'], a.Fecha, a.Hora, a.Modalidad, a['ID asignado'] === NO_VAMOS ? NO_VAMOS : p ? p.Alias || p.Nombres : a.Asignado,
      a.ID, a.Ficha, archivos_(a.Archivos).map(function (x) { return [x.nombre].concat(idDrive_(x.enlace) ? [] : x.enlace); })].concat(a['Qué pasó'] ? [a['Qué pasó'], a.Resultado] : []);
  }) };
}
function idDrive_(enlace) { return (String(enlace).match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]{20,})/) || [])[1]; }
/** b: { id: "A00012:0" (audiencia y número de archivo) }. Entrega la ficha sin pedir permiso en Drive a quien consulta. Solo lee la carpeta de fichas del panel: de otro archivo devuelve el enlace. */
function abrirFichaAud_(b) {
  var k = texto_(b.id).split(':'), a = leerAud_().lista.filter(function (x) { return x.ID === k[0] && !x.Estado; })[0], x = a && archivos_(a.Archivos)[+k[1]];
  if (!x) throw aviso_('Esa ficha ya no está. Tocá Actualizar.');
  var id = idDrive_(x.enlace), raiz = PropertiesService.getScriptProperties().getProperty('fichasId'), f, dia, blob;
  if (!id) return { enlace: x.enlace };
  try {
    f = DriveApp.getFileById(id); if (f.isTrashed()) throw new Error('en la papelera');
    dia = f.getParents(); dia = dia.hasNext() && dia.next().getParents();
    if (!raiz || !dia || !dia.hasNext() || dia.next().getId() !== raiz) return { enlace: x.enlace };
    blob = f.getBlob();
  } catch (e) { throw aviso_('No se encontró la ficha en Drive.'); }
  return { nombre: x.nombre, tipo: tipoBib_(x.nombre) || 'application/octet-stream', datos: Utilities.base64Encode(blob.getBytes()) };
}

/** Prueba desde el editor, solo en la planilla de prueba: cambia las diez columnas de un registro, las deshace y compara. */
function probarEdicion() {
  var id = mesaId_(), padron = leerPadron_(), p = padron.personas.filter(function (x) { return x['Nick Firma'] === 'Maxi'; })[0];
  if (id === PropertiesService.getScriptProperties().getProperty('ingresosId')) throw new Error('No es la planilla de prueba.');
  var ctx = { correo: 'prueba', persona: p, padron: padron }, fila = leerIngresos_(id, 'B2:B').length + 1, f = filaExp_(id, fila), antes = JSON.stringify(filaExp_(id, fila, true));
  var a = abrirExpediente_(ctx, id, { fila: fila, juz: f[1], nro: f[2], ingreso: isoExp_(f[0]) });
  var otro = a.despachantes.filter(function (d) { return d !== f[4]; })[0];
  var r = guardarExpediente_(ctx, id, { fila: a.fila, id: a.id, antes: a.valores, cambios: { 0: '2026-12-01', 1: '83', 2: '12/2026', 3: '=PRUEBA s/EDICIÓN', 4: otro, 5: '2026-12-10', 6: '2026-12-02', 7: 'Maxi', 8: 'Observado', 9: '2026-12-03' } });
  console.log('fila ' + fila + ' editada ' + JSON.stringify(filaExp_(id, fila)) + ' crudo ' + JSON.stringify(filaExp_(id, fila, true)));
  deshacerExpediente_(ctx, id, { fila: r.fila, id: r.id, valores: r.valores });
  console.log(JSON.stringify(filaExp_(id, fila, true)) === antes ? 'deshecha: quedó igual' : 'DISTINTA ' + antes + ' ahora ' + JSON.stringify(filaExp_(id, fila, true)));
}

/** b: { dias (0 = todo) }. Los pendientes se muestran siempre. Con "Lo propio", solo los que despacha quien consulta. */
function verMesa_(ctx, b) {
  var id = mesaId_(), nivel = ctx.perfil.secciones.filter(function (s) { return s.seccion === SECCION_MESA; })[0].nivel;
  var todos = NIVELES.indexOf(nivel) >= NIVELES.indexOf('Ver todo'), edita = nivel === 'Ver y editar', nick = ctx.persona['Nick Despacho'];
  var dias = b.dias === undefined ? 7 : Math.max(0, Number(b.dias) || 0), TZ = 'America/Argentina/Buenos_Aires';
  var corte = dias ? Utilities.formatDate(new Date(Date.now() - dias * 86400000), TZ, 'yyyy-MM-dd') : '';
  var r = Sheets.Spreadsheets.Values.batchGet(id, { ranges: ["'" + HOJA_BANDEJA + "'!A2:P", "'Usuarios'!C2:H"], valueRenderOption: 'UNFORMATTED_VALUE' }).valueRanges;
  var ultimo = '', correos = [], indice = {}, filas = [];
  leerBandeja_(r[0].values).forEach(function (f) {
    if (f.recibido > ultimo) ultimo = f.recibido;
    if (!f.pendiente && f.recibido < corte && f.pasado < corte) return;
    if (!todos && !(nick && f.despacha === nick)) return;
    var clave = f.msg || 'fila ' + f.fila;
    if (!Object.prototype.hasOwnProperty.call(indice, clave)) {
      indice[clave] = correos.length;
      correos.push({ id: clave, asunto: f.asunto.replace(/^\[Correo Externo\]\s*/i, ''), enlace: /^https:\/\//i.test(f.enlace) ? f.enlace : '', adjuntos: f.adjuntos });
    }
    f.correo = indice[clave];
    ['msg', 'enlace', 'adjuntos', 'asunto'].forEach(function (c) { delete f[c]; });
    filas.push(f);
  });
  return {
    hoy: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), ultimo: ultimo, dias: dias, correos: correos, filas: filas,
    despachantes: edita ? (r[1].values || []).filter(function (u) { return texto_(u[0]) && (texto_(u[5]) || 'Activo') === 'Activo'; }).map(function (u) { return texto_(u[0]); }) : [],
    prueba: /prueba/i.test(Sheets.Spreadsheets.get(id, { fields: 'properties.title' }).properties.title)
  };
}

/**
 * Autoriza una acción sobre la Bandeja. No la ejecuta: devuelve una orden firmada, de un solo uso, que la página
 * le entrega al script de la planilla. Así las reglas de aprobación están en un solo lugar.
 * b: { tarea: editar | aprobar | rechazar | reabrir, filas: [{ fila, nro, correo }], antes, cambios, motivo }
 */
function ordenMesa_(ctx, b) {
  var url = PropertiesService.getScriptProperties().getProperty('mesaUrl'), tarea = texto_(b.tarea), pedidas = b.filas || [];
  if (!url) throw aviso_('Todavía no está conectada la planilla de ingresos.');
  if (['editar', 'aprobar', 'rechazar', 'reabrir'].indexOf(tarea) < 0) throw aviso_('Acción desconocida.');
  if (!Array.isArray(pedidas) || !pedidas.length) throw aviso_('No hay expedientes seleccionados.');
  // La fila tiene que seguir siendo la del mismo expediente que vio quien la eligió.
  var actuales = {};
  leerBandeja_(Sheets.Spreadsheets.Values.get(mesaId_(), "'" + HOJA_BANDEJA + "'!A2:P", { valueRenderOption: 'UNFORMATTED_VALUE' }).values).forEach(function (f) { actuales[f.fila] = f; });
  var orden = { accion: tarea, filas: pedidas.map(function (x) {
    var f = actuales[x.fila];
    if (!f || f.nro !== String(x.nro) || (f.msg || 'fila ' + f.fila) !== x.correo) throw aviso_('La Bandeja cambió mientras la mirabas. Se actualizó la lista: revisala y volvé a intentar.', { conflicto: true });
    return f.fila;
  }) };
  if (tarea === 'editar') {
    var validos = ['juz', 'nro', 'caratula', 'urgente', 'despacha', 'nota'], cambios = {}, antes = {};
    validos.forEach(function (c) {
      if (!b.cambios || b.cambios[c] === undefined) return;
      cambios[c] = texto_(b.cambios[c]).slice(0, 1000);
      if (b.antes && b.antes[c] !== undefined) antes[c] = String(b.antes[c]);
    });
    if (!Object.keys(cambios).length) throw aviso_('No hay cambios para guardar.');
    if (orden.filas.length > 1 || b.todos) {
      if (Object.keys(cambios).join() !== 'juz') throw aviso_('En varios expedientes a la vez solo se puede cambiar el juzgado.');
    } else { orden.fila = orden.filas[0]; delete orden.filas; orden.antes = antes; }
    orden.cambios = cambios;
  }
  if (tarea === 'rechazar') {
    orden.motivo = texto_(b.motivo).slice(0, 500);
    if (orden.motivo.length < 3) throw aviso_('Indicá el motivo del rechazo.');
  }
  orden.nombre = ctx.persona.Alias || ctx.persona.Nombres; orden.correo = ctx.correo;
  orden.vence = Date.now() + 120000; orden.uso = Utilities.getUuid();
  var datos = Utilities.base64EncodeWebSafe(JSON.stringify(orden), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return { url: url, orden: datos, firma: Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(datos, claveMesa_())).replace(/=+$/, '') };
}
/**
 * Clave con la que se firman las órdenes. La crea este script y la deja una sola vez en el padrón (Niveles, B10),
 * de donde la toma y la borra el script de la planilla de ingresos.
 */
function claveMesa_() {
  var pr = PropertiesService.getScriptProperties(), k = pr.getProperty('claveMesa');
  if (!k) {
    k = Utilities.getUuid() + Utilities.getUuid();
    Sheets.Spreadsheets.Values.update({ values: [[k]] }, padronId_(), "'Niveles'!B10", { valueInputOption: 'RAW' });
    pr.setProperty('claveMesa', k);
  }
  return k;
}
/** Fecha y hora de una celda como 'aaaa-mm-dd hh:mm'. */
function momento_(v) {
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400) * 1000).toISOString().slice(0, 16).replace('T', ' ');
  var m = texto_(v).match(/^(\d{1,2}\/\d{1,2}\/\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  return m ? iso_(m[1]) + (m[2] ? ' ' + ('0' + m[2]).slice(-2) + ':' + m[3] : '') : '';
}

/* ===== Licencias ===== */

function leerLicencias_() {
  var v = Sheets.Spreadsheets.Values.get(padronId_(), "'" + HOJA_LICENCIAS + "'!A1:I", { valueRenderOption: 'UNFORMATTED_VALUE' }).values || [], r = [];
  for (var i = 1; i < v.length; i++) {
    var l = { fila: i + 1, id: texto_(v[i][0]), idPersona: texto_(v[i][1]), persona: texto_(v[i][2]) };
    CAMPOS_LIC.forEach(function (c, j) { l[c] = c === 'Desde' || c === 'Hasta' ? iso_(v[i][j + 3]) : texto_(v[i][j + 3]); });
    if (l.id && l.idPersona && l.Desde) r.push(l); // Hasta vacío = hasta nuevo aviso
  }
  return r;
}

/** "Lo propio": las suyas. "Solo ausencias": además, las fechas de los demás. "Ver todo": el detalle de todas. */
function licenciasVisibles_(ctx) {
  var nivel = ctx.perfil.secciones.filter(function (s) { return s.seccion === SECCION_LIC; })[0].nivel, n = NIVELES.indexOf(nivel);
  return leerLicencias_().filter(function (l) { return l.idPersona === ctx.persona.ID || n >= NIVELES.indexOf('Solo ausencias'); }).map(function (l) {
    var p = ctx.padron.personas.filter(function (x) { return x.ID === l.idPersona; })[0];
    var o = { id: l.id, idPersona: l.idPersona, persona: p ? p.Nombres + ' ' + p.Apellido : l.persona, alias: p ? p.Alias || p.Nombres : l.persona, Desde: l.Desde, Hasta: l.Hasta };
    if (l.idPersona === ctx.persona.ID || n >= NIVELES.indexOf('Ver todo')) CAMPOS_LIC.forEach(function (c) { o[c] = l[c]; });
    return o;
  });
}

function verLicencias_(ctx) {
  var edita = ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_LIC && s.nivel === 'Ver y editar'; });
  return {
    licencias: licenciasVisibles_(ctx),
    fechas: leerHomeOffice_(ctx.padron).fechas.map(function (f) { return { desde: f.desde, hasta: f.hasta, tipo: f.tipo, detalle: f.detalle }; }),
    personas: edita ? ctx.padron.personas.filter(function (p) { return p.Estado === 'Activo'; }).map(function (p) { return { id: p.ID, nombre: p.Nombres + ' ' + p.Apellido }; }) : []
  };
}

/** Licencias en curso o futuras que puede ver quien ingresa, para el aviso del menú. */
function proximasLicencias_(ctx) {
  if (!ctx.perfil.secciones.some(function (s) { return s.seccion === SECCION_LIC; })) return [];
  try {
    var hoy = Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd');
    return licenciasVisibles_(ctx).filter(function (l) { return l.Hasta >= hoy || l.Desde >= hoy; }).map(function (l) { return { alias: l.alias, Desde: l.Desde, Hasta: l.Hasta }; });
  } catch (err) { console.error(err.stack || err); return []; }
}

function editarLicencias_(ctx, b, fn) {
  exigir_(ctx, SECCION_LIC, 'Ver y editar');
  return conCandado_(function () {
    var c = identificar_(ctx.correo);
    exigir_(c, SECCION_LIC, 'Ver y editar');
    fn(c, b);
    return verLicencias_(identificar_(ctx.correo));
  });
}
function lapso_(l) { return fecha_(l.Desde).texto + (l.Hasta ? ' al ' + fecha_(l.Hasta).texto : ' hasta nuevo aviso'); }
function licenciaDe_(l, id, antes) {
  var x = l.filter(function (y) { return y.id === id; })[0];
  if (!x || CAMPOS_LIC.some(function (c) { return texto_((antes || {})[c]) !== x[c]; })) throw aviso_('Otra persona modificó esta licencia. Actualizá la página y volvé a intentar.', { conflicto: true });
  return x;
}

/** b: { id (vacío = nueva), idPersona, antes: {campos}, datos: {campos} } */
function guardarLicencia_(ctx, b) {
  var todas = leerLicencias_(), vieja = b.id ? licenciaDe_(todas, b.id, b.antes) : null, d = {};
  CAMPOS_LIC.forEach(function (c) { d[c] = texto_((b.datos || {})[c]).slice(0, 500); });
  var idPersona = vieja ? vieja.idPersona : personaActiva_(ctx, b.idPersona).ID;
  if (!d.Desde) throw aviso_('Completá desde qué día es la licencia.');
  var desde = fecha_(d.Desde), hasta = d.Hasta ? fecha_(d.Hasta) : null;
  if (hasta && hasta.serie < desde.serie) throw aviso_('La fecha final es anterior a la inicial.');
  if (d.Enlace && !/^https:\/\/\S+$/.test(d.Enlace)) throw aviso_('El enlace tiene que empezar con https://');
  var otra = todas.filter(function (l) { return l !== vieja && l.idPersona === idPersona && (!hasta || l.Desde <= d.Hasta) && (!l.Hasta || l.Hasta >= d.Desde); })[0];
  if (otra) throw aviso_('Esa persona ya tiene una licencia que se superpone: ' + lapso_(otra) + '.');
  var celdas = CAMPOS_LIC.map(function (c) { return c === 'Desde' ? desde.serie : c === 'Hasta' ? (hasta ? hasta.serie : '') : d[c]; });
  var p = ctx.padron.personas.filter(function (x) { return x.ID === idPersona; })[0], quien = p ? nombre_(p) : idPersona;
  if (vieja) {
    if (CAMPOS_LIC.every(function (c) { return d[c] === vieja[c]; })) return;
    Sheets.Spreadsheets.Values.update({ values: [celdas] }, padronId_(), "'" + HOJA_LICENCIAS + "'!D" + vieja.fila, { valueInputOption: 'RAW' });
    var fechas = lapso_(d) !== lapso_(vieja);
    registrar_(ctx, [['Cambio de licencia ' + vieja.id, quien, fechas ? lapso_(vieja) : '', fechas ? lapso_(d) : 'Datos de la licencia']]);
  } else {
    var pr = PropertiesService.getScriptProperties();
    var n = todas.reduce(function (m, l) { return Math.max(m, parseInt(l.id.replace(/\D/g, ''), 10) || 0); }, +pr.getProperty('ultimaLicencia') || 0) + 1;
    pr.setProperty('ultimaLicencia', String(n));
    var id = 'L' + ('00' + n).slice(-Math.max(3, String(n).length));
    Sheets.Spreadsheets.Values.append({ values: [[id, p.ID, p.Nombres + ' ' + p.Apellido].concat(celdas)] }, padronId_(), "'" + HOJA_LICENCIAS + "'!A1:I1", { valueInputOption: 'RAW', insertDataOption: 'OVERWRITE' });
    registrar_(ctx, [['Licencia nueva ' + id, quien, '', lapso_(d)]]);
  }
}

/** b: { id, antes: {campos} } */
function borrarLicencia_(ctx, b) {
  var l = licenciaDe_(leerLicencias_(), b.id, b.antes), p = ctx.padron.personas.filter(function (x) { return x.ID === l.idPersona; })[0];
  borrarFila_(HOJA_LICENCIAS, l.fila);
  registrar_(ctx, [['Licencia borrada ' + l.id, p ? nombre_(p) : l.persona, lapso_(l), '']]);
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

var claveLeida_ = ''; // cada lectura de una propiedad tarda, y una lista puede comparar cientos de comprobantes
function claveSesion_() {
  if (claveLeida_) return claveLeida_;
  var pr = PropertiesService.getScriptProperties(), k = pr.getProperty('claveSesion');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('claveSesion', k); }
  return claveLeida_ = k;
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
  fotoIngreso_ = String(t.picture || '');
  return String(t.email || '').toLowerCase();
}

/** Para correr una vez desde el editor: pide las autorizaciones y comprueba que el padrón se lea bien. */
function probar() {
  verificarToken_('x');
  var p = leerPadron_();
  var h = leerHomeOffice_(p);
  console.log(h.fechas.length + ' turnos y feriados, ' + h.cambios.length + ' cambios de home office, ' + leerLicencias_().length + ' licencias.');
  console.log(p.personas.length + ' personas, ' + p.roles.length + ' roles, ' + p.secciones.length + ' secciones.');
}
