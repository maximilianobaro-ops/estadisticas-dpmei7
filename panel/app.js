(function () {
'use strict';
var CLAVE = 'panelDpmei7Sesion', CLAVE_PLEGADO = 'panelDpmei7Plegado';
var lista = function (t) { return String(t || '').split(',').map(function (x) { return x.trim(); }).filter(String); };
var $ = function (id) { return document.getElementById(id); };
var perfil = null, datosU = null, vistaU = 'personas', filtroU = '', verBajas = false;
var datosH = null, vistaH = 'semana', lunesH = null, modoH = 'Todos', personaH = '', datosL = null, vistaL = 'lista', mesL = null, datosM = null;

var ICONOS = {
  imprimir: '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3"/><path d="M7 14h10v7H7z"/>',
  lapiz: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.5 6.5l4 4"/>',
  pjn: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  despacho: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  adjunto: '<path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.2-8.2a3.4 3.4 0 0 1 4.8 4.8l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5"/>',
  audiencias: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  mesa: '<path d="M4 13l3-8h10l3 8v6H4z"/><path d="M4 13h5l1 3h4l1-3h5"/>',
  homeoffice: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
  licencias: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6 1.500 0 2.800.300 4 .800M16 18l2 2 4-4"/>',
  biblioteca: '<path d="M5 4h4v16H5zM9 4h4v16H9z"/><path d="M14.500 5l3.800-1 3.700 15-3.800 1z"/>',
  firma: '<path d="M4 20h16M5 16l1-4 9-9 3 3-9 9zM13 5l3 3"/>',
  estadisticas: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
  usuarios: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 010 8M18 15c2.500.700 4 2.600 4 6"/>',
  mas: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  plegar: '<path d="M14 6l-6 6 6 6"/>',
  claro: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',
  oscuro: '<path d="M20 14.500A8 8 0 019.500 4 8 8 0 1020 14.500z"/>',
  auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 010 16z" fill="currentColor"/>'
};
// El nombre coincide con la columna "Sección" de la solapa Permisos.
var SECCIONES = [
  { id: 'inicio', nombre: 'Inicio' },
  { id: 'despacho', nombre: 'Despacho', desc: 'Pendientes, vencidos y rendimiento por despachante.', lista: true },
  { id: 'firma', nombre: 'Firma y visado', corto: 'Firma', desc: 'A la firma, observados, recibidos y firmados por día.', lista: true },
  { id: 'audiencias', nombre: 'Audiencias', desc: 'Agenda, reparto, fichas y enlaces de conexión.', lista: true },
  { id: 'mesa', nombre: 'Mesa de Entradas', corto: 'Mesa', desc: 'Ingresos para revisar y aprobar.', lista: true },
  { id: 'biblioteca', nombre: 'Biblioteca', desc: 'Modelos para los dictámenes, fallos y doctrina.', lista: true },
  { id: 'homeoffice', nombre: 'Home office y turnos', corto: 'Home office', desc: 'Quién trabaja en forma remota y semanas de turno.', lista: true },
  { id: 'licencias', nombre: 'Licencias', desc: 'Licencias vigentes y próximas.', lista: true },
  { id: 'estadisticas', nombre: 'Estadísticas', desc: 'Resumen de gestión, ingresos y pendientes.', lista: true },
  { id: 'usuarios', nombre: 'Usuarios y permisos', corto: 'Usuarios', desc: 'Altas, bajas, roles y accesos.', lista: true }
];

/* ===== Utilidades ===== */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function icono(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + ICONOS[n] + '</svg>'; }
/** Botón "Actualizar": mientras lee la planilla gira la flecha y lo recorre un brillo. */
var ACTUALIZAR = '<svg class="vuelta" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 2.8v5h-5"/></svg><span>Actualizar</span>';
function actualizando(b, si) { b.disabled = si; b.classList.toggle('girando', si); b.setAttribute('aria-busy', si); b.lastElementChild.textContent = si ? 'Actualizando…' : 'Actualizar'; }
function guardado(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; }
}

/* ===== Cada sección recuerda cómo la dejó la persona, en este navegador =====
 * Filtros, solapas y períodos quedan siempre. Búsquedas, fechas a la vista y correos sin tildar, solo por el día: al siguiente se arranca en hoy y con la lista entera. */
var CLAVE_ESTADO = 'panelEstado:', recuerdo = null, estadoGuardado = '', relojE;
function algunos(o, claves) { var r = {}; claves.forEach(function (k) { r[k] = o[k]; }); return r; }
function primerDiaA() { var h = hoyIso(), s = new Date(h + 'T00:00:00Z').getUTCDay(); return s === 0 || s === 6 || new Date().getHours() >= 16 ? habilA(h, 1) : h; }
function estadoSiempre() {
  return { vistaU: vistaU, verBajas: verBajas, vistaH: vistaH, modoH: modoH, personaH: personaH, vistaL: vistaL, vistaA: vistaA, enCompacta: enCompacta, filtroA: filtroA, b: algunos(bib, ['solapa', 'estado', 'ramas']), m: algunos(m, ['filtro', 'juz', 'dias', 'solapa']), x: algunos(x, ['estado', 'cols', 'orden', 'juzS']) };
}
function estadoDelDia() {
  return { dia: hoyIso(), filtroU: filtroU, lunesH: lunesH === lunesDe(hoyIso()) ? null : lunesH, mesL: mesL, diaA: diaA === primerDiaA() ? null : diaA, b: algunos(bib, ['buscar', 'abierto']), m: algunos(m, ['buscar', 'correo', 'sinTildar']), x: algunos(x, ['buscar', 'buscarS', 'verS', 'buscarC', 'abiertoC']) };
}
function guardarEstado() {
  if (!perfil || !recuerdo) return;
  recuerdo.siempre = estadoSiempre(); recuerdo.delDia = estadoDelDia();
  var t = JSON.stringify(recuerdo); if (t !== estadoGuardado) { estadoGuardado = t; guardado(CLAVE_ESTADO + perfil.usuario.id, t); }
}
var deFabrica = null;
function recordarEstado() {
  if (!deFabrica) deFabrica = JSON.stringify([estadoSiempre(), estadoDelDia()]);
  try { recuerdo = JSON.parse(guardado(CLAVE_ESTADO + perfil.usuario.id)); } catch (e) { recuerdo = null; }
  recuerdo = recuerdo || {}; recuerdo.marco = recuerdo.marco || {};
  var f = JSON.parse(deFabrica), s = Object.assign(f[0], recuerdo.siempre), d = recuerdo.delDia && recuerdo.delDia.dia === hoyIso() ? recuerdo.delDia : f[1];
  x = nuevaX(); bib = nuevaB();
  vistaU = s.vistaU; verBajas = s.verBajas; vistaH = s.vistaH; modoH = s.modoH; personaH = s.personaH; vistaL = s.vistaL; vistaA = s.vistaA; enCompacta = s.enCompacta; filtroA = s.filtroA; Object.assign(bib, s.b); Object.assign(m, s.m); Object.assign(x, s.x);
  filtroU = d.filtroU; lunesH = d.lunesH; mesL = d.mesL; diaA = d.diaA; Object.assign(bib, d.b); Object.assign(m, d.m); Object.assign(x, d.x);
}
['click', 'change', 'input'].forEach(function (t) { document.addEventListener(t, function () { clearTimeout(relojE); relojE = setTimeout(guardarEstado, 400); }); });
window.addEventListener('pagehide', guardarEstado);
/** Lo mismo para las secciones que van en un marco: sin valor, lo lee. */
window.panelEstado = function (id, v) {
  if (!recuerdo) return null;
  if (v === undefined) return recuerdo.marco[id] || null;
  recuerdo.marco[id] = v; guardarEstado();
};
function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
var relojNota;
function avisar(t) { $('nota').textContent = t; $('nota').hidden = false; clearTimeout(relojNota); relojNota = setTimeout(function () { $('nota').hidden = true; }, 3500); }

/** Aviso con un botón: queda a la vista más tiempo. */
function avisarCon(t, boton, fn) {
  avisar(t); clearTimeout(relojNota); var b = document.createElement('button'); b.type = 'button'; b.className = 'lnk'; b.textContent = boton;
  b.onclick = function () { $('nota').hidden = true; fn(); }; $('nota').append(' ', b); relojNota = setTimeout(function () { $('nota').hidden = true; }, 12000);
}

/* ===== Servidor ===== */
/* Mientras se guarda: cartel abajo, línea en movimiento arriba y ruedita en lo que se tocó. Las que ya muestran su propio avance no están en la lista. */
var GUARDAN = { firmar: 1, enviar: 1, subir: 1, guardarPersona: 1, guardarPermiso: 1, guardarRol: 1, guardarEquipo: 1, borrarRol: 1, guardarExpediente: 1, cargarExpediente: 1, guardarCambio: 1, guardarDias: 1, agregarFecha: 1, borrarFecha: 1, adjuntarResolucion: 1, quitarResolucion: 1, guardarLicencia: 1, borrarLicencia: 1, audienciasAsignar: 1, audienciasGuardar: 1, audienciasResultado: 1, bibliotecaGuardar: 1, bibliotecaEstado: 1, bibliotecaVerificar: 1, bibliotecaArchivo: 1 };
var guardandose = 0, relojG, tocado = null;
document.addEventListener('click', function (e) { tocado = e.target.closest && e.target.closest('button'); }, true);
document.addEventListener('change', function (e) { tocado = e.target; }, true);
function empiezaGuardar(texto) {
  guardandose++;
  var c = $('guardando'), f = !$('capa').hidden && $('capa').querySelector('[type=submit]'), b = f && !(tocado && tocado.isConnected && tocado.closest('#capa .pie')) ? f : tocado;
  if (b && b.isConnected && b.tagName === 'SELECT') b = b.closest('.va') || b;
  if (b && b.isConnected) b.classList.add('guarda');
  c.lastChild.textContent = texto || 'Guardando…'; c.hidden = false; $('nota').hidden = true; document.body.classList.add('guardando');
  clearTimeout(relojG); relojG = setTimeout(function () { c.lastChild.textContent = 'Sigue guardando. Esperá un momento…'; }, 6000);
  return function () {
    if (b) b.classList.remove('guarda');
    if (--guardandose) return;
    clearTimeout(relojG); c.hidden = true; document.body.classList.remove('guardando');
  };
}
function pedir(accion, datos, texto) {
  if (!GUARDAN[accion]) return mandarPedido(accion, datos);
  var termina = empiezaGuardar(texto);
  return mandarPedido(accion, datos).then(function (d) { termina(); return d; }, function (e) { termina(); throw e; });
}
function mandarPedido(accion, datos) {
  var cuerpo = Object.assign({ accion: accion }, datos || {});
  if (!cuerpo.token) cuerpo.sesion = guardado(CLAVE);
  return fetch(window.PANEL.API_URL, { method: 'POST', body: JSON.stringify(cuerpo) })
    .then(function (r) { return r.text(); }, function () { throw new Error('No hay conexión con el servidor. Revisá internet y probá de nuevo.'); })
    .then(function (t) {
      var d; try { d = JSON.parse(t); } catch (e) { throw new Error('El servidor dio una respuesta inesperada. Probá de nuevo en un momento.'); }
      if (d.error) {
        var er = new Error(d.error); er.conflicto = d.conflicto; er.repetido = d.repetido;
        if (d.reingresar) { er.reingresar = true; cerrar(d.error); }
        throw er;
      }
      if (d.sesion && (perfil || accion === 'entrar')) guardado(CLAVE, d.sesion); // si salió mientras tanto, no se lo vuelve a ingresar
      return d;
    });
}

/* ===== Ingreso ===== */
function mostrarIngreso(aviso) {
  $('app').hidden = true; $('capa').hidden = true; $('ingreso').hidden = false; $('botonGoogle').hidden = false;
  $('ingresoTxt').textContent = 'Ingresá con tu cuenta de Google.';
  $('ingresoAviso').hidden = !aviso; $('ingresoAviso').textContent = aviso || '';
  prepararGoogle();
}
var googleListo = false;
function prepararGoogle() {
  if (!(window.google && google.accounts && google.accounts.id)) { setTimeout(prepararGoogle, 200); return; }
  if (googleListo) return;
  googleListo = true;
  google.accounts.id.initialize({ client_id: window.PANEL.CLIENT_ID, use_fedcm_for_prompt: true, itp_support: true, callback: function (r) { entrar(r.credential); } });
  google.accounts.id.renderButton($('botonGoogle'), { theme: 'filled_blue', size: 'large', text: 'continue_with', locale: 'es' });
}
function entrar(token) {
  $('ingreso').hidden = false; $('botonGoogle').hidden = true; $('ingresoAviso').hidden = true;
  $('ingresoTxt').textContent = 'Ingresando…';
  pedir('entrar', token ? { token: token } : {}).then(function (d) {
    guardarEstado(); perfil = d; recordarEstado(); $('ingreso').hidden = true; $('app').hidden = false;
    var u = d.usuario;
    $('usuario').innerHTML = '<b>' + esc(u.nombre + ' ' + u.apellido) + '</b><span class="cargo"> · ' + esc(u.cargo) + '</span>';
    dibujarMenu(); ir();
  }).catch(function (e) { if (!e.reingresar) mostrarIngreso(e.message); });
}
function cerrar(aviso) {
  salirGente();
  guardarEstado(); guardado(CLAVE, null); perfil = null; recuerdo = null; datosU = null; datosH = null; lunesH = null; modoH = 'Todos'; personaH = ''; datosL = null; datosM = null; datosX = null; x = nuevaX(); datosB = null; bib = nuevaB(); llenadoB = {}; sinCitaB = {}; audX = null; leidaAudX = 0; m.solapa = 'ingresos'; datosA = null; datosD = {}; mesaLeida = 0; leidoD = {}; pedidoD = 0; avisosVistos = ''; clearInterval(relojM); m.avance = null; m.abierto = false; m.sinTildar = {}; $('cuerpo').innerHTML = '';
  mostrarIngreso(aviso);
}

/* ===== Menú ===== */
function permiso(id) {
  var s = SECCIONES.filter(function (x) { return x.id === id; })[0];
  return s && perfil.secciones.filter(function (p) { return p.seccion === s.nombre; })[0];
}
function visibles() { return SECCIONES.filter(function (s) { return s.id === 'inicio' || permiso(s.id); }); }
/** Aviso de turno para el menú: esta semana, la próxima o ninguno. */
function avisoTurno() {
  if (!permiso('homeoffice')) return null;
  var l = datosH ? datosH.fechas.filter(function (f) { return f.tipo === 'Turno'; }) : perfil.turnos || [], lunes = lunesDe(hoyIso());
  function hay(a) { var b = mas(a, 4); return l.some(function (f) { return f.desde <= b && f.hasta >= a; }); }
  return hay(lunes) ? { clase: 'ya', texto: 'Esta semana de turno' } : hay(mas(lunes, 7)) ? { clase: 'prox', texto: 'Turno la próxima semana' } : null;
}
/** Aviso de licencias para el menú: las que empiezan o terminan entre hoy y los próximos 7 días. */
function avisoLicencias() {
  if (!permiso('licencias')) return null;
  var hoy = hoyIso(), fin = mas(hoy, 7), l = [];
  (datosL ? datosL.licencias : perfil.licencias || []).forEach(function (x) {
    if (x.Desde >= hoy && x.Desde <= fin) l.push({ f: x.Desde, t: (x.Hasta === x.Desde ? x.alias + ', el ' : 'Empieza ' + x.alias + ' el ') });
    else if (x.Desde < hoy && x.Hasta >= hoy && x.Hasta <= fin) l.push({ f: x.Hasta, t: 'Termina ' + x.alias + ' el ' });
  });
  if (!l.length) return null;
  return { clase: l.some(function (x) { return x.f === hoy; }) ? 'ya' : 'prox', texto: l.length > 1 ? l.length + ' novedades en 7 días' : l[0].t + (+l[0].f.slice(8)) + '/' + (+l[0].f.slice(5, 7)) };
}
/** Aviso de Mesa de Entradas: lo que falta aprobar y lo que falta subir al PJN, según el permiso. Lleno si hay algo urgente. */
function avisoMesa() {
  if (!permiso('mesa')) return null;
  var p = datosM ? datosM.filas.filter(function (f) { return f.pendiente; }) : [], u = p.filter(urgenteM).length, s = nivelSubir() && leidoD.mesa ? leidoD.mesa.subir : 0;
  return p.length || s ? { clase: u ? 'ya' : 'prox', partes: partes([p.length && [cuantos(p.length, 'pendiente'), 'pend'], u && [cuantos(u, 'urgente'), 'urg', 1], s && [s + ' para subir', 'subir']]) } : null;
}
/** Aviso de Firma y visado: lo que tiene a la firma quien ingresó. Lleno si algo venció o vence hoy. */
var leidoD = {}, pedidoD = 0, pantallaD = 0, pantallaS = 0, relojD;
/** Los datos de un aviso, [texto, qué lista abre, si apura]. En Inicio cada uno se toca por separado; en el menú van en una línea. */
function partes(l) { return l.filter(Boolean); }
function avisoFirma() {
  var a = leidoD.firma; if (!permiso('firma') || !a || !a.total) return null;
  return { clase: a.vencidos || a.hoy ? 'ya' : 'prox', partes: partes([[a.total + ' a tu firma', 'tufirma'], a.vencidos ? [cuantos(a.vencidos, 'vencido'), 'tuvencidos', 1] : a.hoy && [cuantos(a.hoy, 'vence hoy', 'vencen hoy'), 'tuhoy', 1]]) };
}
/** Aviso de Despacho: lo pendiente de quien ingresó (sin despachar, observados y sin destino), cuánto de eso es para corregir, cuánto venció y, aparte, lo que falta subir al PJN. Lleno si algo venció, vence hoy o hay que corregirlo. */
function avisoDespacho() {
  var a = leidoD.despacho; if (!permiso('despacho') || !a || !a.total && !a.corregir && !a.subir) return null;
  return { clase: a.vencidos || a.hoy || a.corregir ? 'ya' : 'prox', partes: partes([a.total + a.corregir && [cuantos(a.total + a.corregir, 'pendiente'), 'todos'], a.corregir && [a.corregir + ' a corregir', 'corregir', 1], a.vencidos ? [cuantos(a.vencidos, 'vencido'), 'vencidos', 1] : a.hoy && [cuantos(a.hoy, 'vence hoy', 'vencen hoy'), 'hoy', 1], a.subir && [a.subir + ' para subir', 'subir']]) };
}
/** La llama la página del marco cada vez que lee la lista o se marca algo: así las alertas no esperan. a: { firma, despacho }, solo lo que esa página conoce completo. */
window.panelAvisos = function (a) { if (perfil) { pantallaD = Date.now(); Object.keys(a).forEach(function (k) { leidoD[k] = a[k]; }); if (a.firma && a.despacho && !(permiso('mesa') && nivelSubir())) pedidoD = pantallaD; avisos(); } };
/** Sin una lista abierta se consulta cada 5 minutos. Si mientras tanto la página del marco informó algo, vale lo suyo. */
function vigilarFirma() {
  if (!perfil || !permiso('firma') && !permiso('despacho') && !(permiso('mesa') && nivelSubir()) || document.hidden || Date.now() - pedidoD < 290000) return;
  var u = perfil.usuario.id, desde = pedidoD = Date.now();
  pedir('avisosDespacho').then(function (r) {
    if (!perfil || perfil.usuario.id !== u) return;
    if (pantallaD >= desde) ['firma', 'despacho'].forEach(function (k) { r[k] = leidoD[k]; });
    if (pantallaS >= desde) r.mesa = leidoD.mesa;
    leidoD = r; avisos();
  }).catch(function () {});
}
function avisoDe(id) { var a = avisoSeccion(id); if (a && a.partes) a.texto = a.partes.map(function (p) { return p[0]; }).join(', '); return a; }
/** Desde Inicio, un dato abre su sección mostrando solo esos expedientes. Las secciones con marco lo retiran al cargar los datos. */
var pedido = null;
window.panelPedido = function (id) { var q = pedido && pedido.id === id ? pedido.que : ''; pedido = null; return q; };
function irA(id, que) {
  pedido = null;
  if (id !== 'mesa') pedido = { id: id, que: que };
  else if (que === 'subir') { m.solapa = 'subir'; x.verS = 'subir'; x.juzS = x.buscarS = ''; }
  else { m.solapa = 'ingresos'; m.filtro = que; m.juz = m.buscar = ''; m.abierto = false; }
  location.hash = id;
}
function avisoSeccion(id) { return id === 'firma' ? avisoFirma() : id === 'despacho' ? avisoDespacho() : id === 'audiencias' ? avisoAudiencias() : id === 'homeoffice' ? avisoTurno() : id === 'licencias' ? avisoLicencias() : id === 'mesa' ? avisoMesa() : id === 'biblioteca' ? avisoBiblioteca() : null; }
/** Vuelve a dibujar los avisos del menú y de Inicio si cambiaron. */
var avisosVistos = '';
function avisos() {
  pintarSubir();
  var t = JSON.stringify(visibles().map(function (s) { return avisoDe(s.id); }).concat(lecturaActiva()));
  if (t === avisosVistos) return;
  avisosVistos = t; dibujarMenu(); if (actual() === 'inicio') inicio();
}
/** Los pendientes de Mesa se consultan también desde las otras secciones, cada 5 minutos y al volver a Inicio. */
function vigilarMesa(siPasaron) {
  if (perfil && permiso('mesa') && actual() !== 'mesa' && !m.ocupado && !document.hidden && Date.now() - mesaLeida > siPasaron) { mesaLeida = Date.now(); pedirMesa(true); }
}
setInterval(function () { vigilarMesa(290000); vigilarFirma(); avisarGente(); }, 60000);

/* ===== Quién está conectado =====
 * Una vez por minuto el panel avisa que está abierto y en qué sección, y recibe quiénes más lo están. Con media hora sin uso sigue figurando, en gris; quien lo cierra desaparece. */
var gente = [], relojP, avisoP = 0, quietoP = false, usoP = Date.now(), USOS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
function usando(e) {
  usoP = Date.now();
  if (e.type === 'pointerdown' && $('genteL') && !e.target.closest('#genteL,#gente')) cerrarGente();
  if (perfil && (quietoP || usoP - avisoP > 90000)) avisarGente(); // volvió después de un rato
}
USOS.forEach(function (t) { document.addEventListener(t, usando, { passive: true, capture: true }); });
function avisarGente() {
  if (!perfil) return;
  quietoP = Date.now() - usoP > 1800000;
  var u = perfil.usuario.id; avisoP = Date.now();
  pedir('presentes', { seccion: actual(), quieto: quietoP ? 1 : 0 }).then(function (r) {
    if (!perfil || perfil.usuario.id !== u) return;
    var o = function (p) { return p.id === u ? 2 : p.quieto ? 1 : 0; };
    gente = r.presentes.sort(function (a, b) { return o(a) - o(b) || (a.nombre + a.apellido).localeCompare(b.nombre + b.apellido, 'es'); }); pintarGente();
  }).catch(function () { gente = []; pintarGente(); });
}
/** Al cerrar la página o salir, avisa para desaparecer enseguida. */
function salirGente() {
  var s = guardado(CLAVE); clearTimeout(relojP); gente = []; pintarGente();
  if (perfil && s && navigator.sendBeacon) navigator.sendBeacon(window.PANEL.API_URL, JSON.stringify({ accion: 'presentes', sale: 1, sesion: s }));
}
addEventListener('pagehide', salirGente);
addEventListener('pageshow', function (e) { if (e.persisted) avisarGente(); });
function inicialesP(p) { return (p.nombre.charAt(0) + p.apellido.charAt(0)).toUpperCase(); }
function dondeP(p) { var s = SECCIONES.filter(function (x) { return x.id === p.seccion; })[0]; return (s ? s.nombre : '') + (p.quieto ? ' · sin usarlo hace más de media hora' : ''); }
function caraP(p) { return '<span class="ini-g' + (p.quieto ? ' quieto' : '') + '">' + esc(inicialesP(p)) + (p.foto && !sinFoto[p.foto] ? '<img src="' + esc(p.foto) + '" alt="" referrerpolicy="no-referrer" draggable="false">' : '') + '</span>'; }
/** Si una foto no carga, quedan las iniciales, que están debajo. */
var sinFoto = {};
document.addEventListener('error', function (e) { if (e.target.matches && e.target.matches('.ini-g img')) { sinFoto[e.target.getAttribute('src')] = 1; e.target.remove(); } }, true);
function quienP(p) { return p.id === perfil.usuario.id ? 'Vos' : p.nombre + ' ' + p.apellido; }
function pintarGente() {
  var b = $('gente'), n = gente.length, tope = n > 5 ? 4 : 5, t = gente.map(function (p) { return quienP(p) + ', en ' + dondeP(p); }).join('\n');
  b.hidden = !n; if (!n) { cerrarGente(); return; }
  b.classList.toggle('solo-g', n === 1 && gente[0].id === perfil.usuario.id); // en el celular no ocupa lugar si no hay nadie más
  b.title = t; b.setAttribute('aria-label', cuantos(n, 'conectado') + ': ' + t.replace(/\n/g, '; '));
  b.innerHTML = gente.slice(0, tope).map(caraP).join('') + (n > tope ? '<span class="ini-g mas-g">+' + (n - tope) + '</span>' : '') + '<span class="cuantos-g"><i></i>' + n + '</span>';
  if ($('genteL')) abrirGente();
}
function abrirGente() {
  cerrarGente();
  var d = document.createElement('div'), r = $('gente').getBoundingClientRect();
  d.id = 'genteL'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Conectados al panel');
  d.innerHTML = '<b class="tit-g">Conectados ahora</b>' + gente.map(function (p) { return '<div' + (p.quieto ? ' class="quieto"' : '') + '>' + caraP(p) + '<span><b>' + esc(quienP(p)) + '</b><small>' + esc(dondeP(p)) + '</small></span></div>'; }).join('');
  d.style.top = r.bottom + 8 + 'px'; d.style.right = Math.max(8, Math.min(innerWidth - r.right, innerWidth - 268)) + 'px';
  document.body.appendChild(d); $('gente').setAttribute('aria-expanded', 'true');
}
function cerrarGente() { if ($('genteL')) $('genteL').remove(); $('gente').setAttribute('aria-expanded', 'false'); }
$('gente').onclick = function () { if ($('genteL')) cerrarGente(); else abrirGente(); };
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('genteL')) { cerrarGente(); $('gente').focus(); } });
/** Lectura del correo en esta PC: 'bien' si está encendida y funcionando, 'mal' si está encendida pero no puede leer, '' si está apagada o no hay extensión. */
function lecturaActiva() {
  var l, d = document.documentElement.dataset; if (!d.mesaEntradas || !permiso('mesa')) return '';
  try { l = JSON.parse(d.mesaLectura); } catch (e) { return ''; }
  return !l.carga ? '' : l.corriendo || l.webmail && !l.error ? 'bien' : 'mal';
}
var DICE_LECTURA = { bien: 'Lectura del correo activa en esta PC', mal: 'Lectura del correo encendida, pero sin funcionar: revisá el webmail' };
function luz(id) { var x = id === 'mesa' && lecturaActiva(); return x ? '<span class="luz ' + x + '" role="img" aria-label="' + DICE_LECTURA[x] + '"></span>' : ''; }
function punto(a) { return a ? '<span class="punto ' + a.clase + '"></span>' : ''; }
function opcion(s, corto) {
  var on = s.id === actual(), a = avisoDe(s.id);
  return '<a class="op' + (on ? ' on' : '') + '" href="#' + s.id + '"' + (on ? ' aria-current="page"' : '') + ' title="' + esc(s.nombre + (a ? ' · ' + a.texto : '') + (s.id === 'mesa' && lecturaActiva() ? ' · ' + DICE_LECTURA[lecturaActiva()] : '')) + '"><span class="ic">' + icono(s.id) + punto(a) + luz(s.id) + '</span><span class="t">' + esc(corto && s.corto || s.nombre) + (a ? '<small class="' + a.clase + '">' + esc(a.texto) + '</small>' : '') + '</span></a>';
}
function dibujarMenu() {
  var v = visibles(), plegado = guardado(CLAVE_PLEGADO) === '1';
  $('app').classList.toggle('plegado', plegado);
  $('menu').innerHTML = v.map(function (s) { return opcion(s); }).join('');
  $('plegar').innerHTML = icono('plegar') + '<span class="t">Plegar menú</span>';
  $('plegar').setAttribute('aria-label', plegado ? 'Desplegar menú' : 'Plegar menú');
  $('plegar').title = plegado ? 'Desplegar menú' : '';
  var directas = v.length > 5 ? v.slice(0, 4) : v, resto = v.slice(directas.length);
  $('abajo').innerHTML = directas.map(function (s) { return opcion(s, true); }).join('') +
    (resto.length ? '<button type="button" id="mas" class="op' + (resto.some(function (s) { return s.id === actual(); }) ? ' on' : '') + '"><span class="ic">' + icono('mas') + punto(resto.map(function (s) { return avisoDe(s.id); }).filter(Boolean).sort(function (a) { return a.clase === 'ya' ? -1 : 1; })[0]) + '</span><span class="t">Más</span></button>' : '');
  if (resto.length) $('mas').onclick = function () { abrirCapa('<div class="hoja" role="dialog" aria-label="Más secciones">' + resto.map(function (s) { return opcion(s); }).join('') + '</div>'); };
}
function actual() {
  var id = location.hash.slice(1);
  return visibles().some(function (s) { return s.id === id; }) ? id : 'inicio';
}
function ir() {
  if (!perfil) return;
  cerrarCapa(); dibujarMenu(); $('cuerpo').classList.remove('con-marco');
  vigilarMesa(290000); vigilarFirma(); clearTimeout(relojP); relojP = setTimeout(avisarGente, 1500);
  var id = actual(), s = SECCIONES.filter(function (x) { return x.id === id; })[0];
  $('titulo').textContent = s.nombre; document.title = s.nombre + ' · DPMEI N° 7'; $('cuerpo').scrollTop = 0;
  if (id === 'inicio') inicio();
  else if (id === 'usuarios') usuarios();
  else if (id === 'homeoffice') homeoffice();
  else if (id === 'licencias') licencias();
  else if (id === 'mesa') mesa();
  else if (id === 'audiencias') audiencias();
  else if (id === 'biblioteca') biblioteca();
  else if (EN_MARCO[id]) enMarco(id);
  else $('cuerpo').innerHTML = '<div class="vacio"><b>Sección en preparación</b><p>' + esc(s.desc) + ' Todavía no está conectada a los datos.</p></div>';
}

/* ===== Despacho, Firma y visado y Estadísticas =====
 * Son las vistas de la página de Estadísticas, en un marco. No piden otro ingreso: los datos los pide el panel, según los permisos de cada sección. */
var EN_MARCO = { despacho: 1, firma: 1, estadisticas: 1 }, datosD = {};
function enMarco(id) {
  $('cuerpo').classList.add('con-marco');
  $('cuerpo').innerHTML = '<iframe title="' + esc($('titulo').textContent) + '" src="../index.html?panel=' + id + '&v=151"></iframe>';
  $('cuerpo').firstChild.onload = function () { var d = this.contentDocument; if (d) USOS.forEach(function (t) { d.addEventListener(t, usando, { passive: true, capture: true }); }); };
}
/** La usa la página del marco. Quien ve todo recibe los mismos datos en las tres secciones, así que se leen una sola vez. */
window.panelDatos = function (id, releer) {
  var n = permiso(id), clave = n && NIVELES_TODO.indexOf(n.nivel) >= 0 ? 'todo' : id, d = datosD[clave];
  if (d && !releer && Date.now() - d.leido < d.segundos * 1000) return Promise.resolve(d);
  return pedir('despacho', { seccion: n ? n.seccion : '' }).then(function (r) { r.leido = Date.now(); if (perfil) datosD[clave] = r; return r; });
};
/** Carátulas de lo que ya salió al PJN, para "Despachados". */
window.panelCaratulas = function () { return pedir('caratulas', {}); };
/** Audiencias para la solapa de Estadísticas. */
window.panelAudiencias = function () { return pedir('audienciasNumeros', {}); };
window.panelAviso = function (t, boton, fn) { if (boton) avisarCon(t, boton, fn); else avisar(t); };
/** Mi vista de Estadísticas: sin nada, la lista guardada; con un cambio, lo guarda. Van de a uno, en orden. El marco ya lo mostró: por eso no aparece "Guardando…". */
var colaV = Promise.resolve();
window.panelMiVista = function (x) {
  if (!x) return (perfil && perfil.miVista || []).slice();
  var p = colaV.then(function () { return pedir('miVista', x); }).then(function (r) { if (perfil) perfil.miVista = r.lista; });
  colaV = p.catch(function () {}); return p;
};
/** Lo que se marca en una sección cambia las otras: las que guardan su propia copia vuelven a leer la planilla al abrirlas. */
function marcada(p) {
  tocado = null; var aca = actual();
  // Las alertas de las otras secciones se vuelven a contar; si se marcan varios seguidos, una sola vez al terminar.
  clearTimeout(relojD);
  return p().then(function (r) { clearTimeout(relojD); relojD = setTimeout(function () { pedidoD = 0; vigilarFirma(); }, 3000); Object.keys(datosD).forEach(function (k) { if (aca === 'mesa' || k !== 'todo' && k !== aca) delete datosD[k]; }); if (aca !== 'mesa') leidaX = 0; return r; });
}
/** Marca un expediente como firmado u observado, o lo deshace. */
window.panelFirmar = function (x, texto) { return marcada(function () { return pedir('firmar', x, texto); }); };
/** Marca un dictamen como subido al PJN, o lo deshace. */
window.panelSubir = function (x, texto) { return marcada(function () { return pedir('subir', x, texto); }); };
/** Pasa un expediente a la firma, o lo deshace. */
window.panelEnviar = function (x, texto) { return marcada(function () { return pedir('enviar', x, texto); }); };
/** Crea el Word del dictamen y lo descarga. Una página no puede abrir Word: se abre solo si en Chrome se marcó "Abrir siempre archivos de este tipo". */
window.panelDictamen = function (x) { return pedir('dictamen', x).then(function (d) { bajarArchivo(d); return d; }); };
/** Si esa persona está hoy de licencia, hasta cuándo ("" = hasta nuevo aviso); si no, null. */
window.panelDeLicencia = function (alias) {
  var hoy = hoyIso(), l = (perfil && perfil.licencias || []).filter(function (x) { return x.alias === alias && x.Desde <= hoy && (!x.Hasta || x.Hasta >= hoy); })[0];
  return l ? l.Hasta || '' : null;
};
/** Pasa de una sección a otra desde el marco, si la persona tiene acceso. */
window.panelIr = function (id) { if (permiso(id)) location.hash = id; };
var NIVELES_TODO = ['Ver todo', 'Ver y editar'];

function inicio() {
  vigilarMesa(60000);
  var u = perfil.usuario, h = new Date().getHours();
  var fecha = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var secs = visibles().slice(1);
  $('cuerpo').innerHTML =
    (perfil.enPrueba ? '<div class="franja">Panel en prueba: por ahora solo ingresan los administradores.</div>' : '') +
    '<p class="saludo">' + (h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches') + ', ' + esc(u.alias || u.nombre) + '</p>' +
    '<p class="sub">' + esc(fecha.charAt(0).toUpperCase() + fecha.slice(1)) + '</p>' +
    (secs.length ? '<div class="accesos">' + secs.map(function (s) {
      var a = avisoDe(s.id);
      return '<div class="acceso"><span class="ic">' + icono(s.id) + punto(a) + luz(s.id) + '</span><span><a href="#' + s.id + '"><b>' + esc(s.nombre) + '</b></a><span class="d">' + esc(s.desc) + '</span>' + (a && a.partes ? '<span class="datos">' + a.partes.map(function (p) { return '<button type="button" class="pill ' + (p[2] ? 'fuerte' : 'warn') + '" data-de="' + s.id + '" data-que="' + p[1] + '" title="Ver solo estos">' + esc(p[0]) + '</button>'; }).join('') + '</span>' : a ? '<span class="pill ' + (a.clase === 'ya' ? 'fuerte' : 'warn') + '">' + esc(a.texto) + '</span>' : s.lista ? '' : '<span class="pill">En preparación</span>') + '</span></div>';
    }).join('') + '</div>' : '<div class="vacio"><b>Todavía no tenés secciones asignadas</b><p>Pedile al administrador del panel que te asigne un rol.</p></div>') + respaldo();
  $('cuerpo').querySelectorAll('[data-que]').forEach(function (b) { b.onclick = function () { irA(b.dataset.de, b.dataset.que); }; });
}
/** Solo llega a quien administra: fecha de la última copia automática de las planillas. */
function respaldo() {
  var r = perfil.respaldo; if (!r) return '';
  var u = r.ultima ? r.ultima.slice(8, 10) + '/' + r.ultima.slice(5, 7) + ' a las ' + r.ultima.slice(11) : '';
  if (r.error || r.atrasada) return '<p class="aviso-v chico respaldo">La copia de respaldo ' + (r.error ? 'falló el ' + r.error.slice(8, 10) + '/' + r.error.slice(5, 7) : 'está atrasada') + '. ' + (u ? 'La última completa es del ' + esc(u) + '.' : 'Todavía no hay ninguna completa.') + '</p>';
  return '<p class="gris chico respaldo">Última copia de respaldo: ' + esc(u) + '.</p>';
}

/* ===== Ventanas ===== */
var foco = null;
function abrirCapa(html) {
  foco = document.activeElement; $('capa').innerHTML = html; $('capa').hidden = false;
  var f = $('capa').querySelector('input,select,a,button'); if (f) f.focus();
}
function cerrarCapa() { if ($('capa').hidden) return; $('capa').hidden = true; $('capa').innerHTML = ''; if (foco && foco.isConnected) foco.focus(); }

/* ===== Usuarios y permisos ===== */
function puedeEditar() { return permiso('usuarios').nivel === 'Ver y editar'; }
function usuarios() {
  if (datosU) dibujarUsuarios(); else $('cuerpo').innerHTML = '<p class="gris">Cargando usuarios…</p>';
  pedir('usuarios').then(function (d) { datosU = d; if (actual() === 'usuarios' && $('capa').hidden) dibujarUsuarios(); })
    .catch(function (e) { if (!e.reingresar && actual() === 'usuarios') $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudieron cargar los usuarios</b><p>' + esc(e.message) + '</p></div>'; });
}
function dibujarUsuarios() {
  var tabs = [['personas', 'Personas'], ['permisos', 'Roles'], ['equipos', 'Equipos'], ['registro', 'Registro']];
  $('cuerpo').innerHTML = '<div class="tabs" role="tablist">' + tabs.map(function (t) {
    return '<button type="button" class="tab" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === vistaU) + '">' + t[1] + '</button>';
  }).join('') + '</div><div id="vistaU"></div>';
  $('cuerpo').querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { vistaU = b.dataset.t; dibujarUsuarios(); }; });
  ({ personas: verPersonas, permisos: verPermisos, equipos: verEquipos, registro: verRegistro })[vistaU]();
}
function verPersonas() {
  $('vistaU').innerHTML = '<div class="fila-h"><input type="search" id="buscarU" placeholder="Buscar por nombre, cargo o rol" aria-label="Buscar persona" value="' + esc(filtroU) + '">' +
    '<label class="chk"><input type="checkbox" id="bajasU"' + (verBajas ? ' checked' : '') + '> Ver inactivos</label>' +
    (puedeEditar() ? '<button type="button" class="btn pri der" id="altaU">Agregar persona</button>' : '') + '</div><div class="tabla" id="tablaU"></div>';
  $('buscarU').oninput = function () { filtroU = this.value; filasPersonas(); };
  $('bajasU').onchange = function () { verBajas = this.checked; filasPersonas(); };
  if (puedeEditar()) $('altaU').onclick = function () { ficha(null); };
  filasPersonas();
}
function filasPersonas() {
  var q = norm(filtroU);
  var l = datosU.personas.filter(function (p) {
    return (verBajas || p.Estado === 'Activo') && (!q || norm([p.Apellido, p.Nombres, p.Alias, p.Cargo, p.Roles, p['Va a audiencias'] && 'Va a audiencias'].join(' ')).indexOf(q) >= 0);
  });
  $('tablaU').innerHTML = l.length ? '<table class="personas"><thead><tr><th>Persona</th><th>Cargo</th><th>Roles</th><th>Cuenta de Google</th></tr></thead><tbody>' + l.map(function (p) {
    var nom = esc(p.Apellido + ', ' + p.Nombres);
    return '<tr class="' + (p.Estado === 'Activo' ? '' : 'baja') + '"><td>' + (puedeEditar() ? '<button type="button" class="lnk" data-id="' + esc(p.ID) + '">' + nom + '</button>' : '<b>' + nom + '</b>') +
      (p.Alias ? ' <span class="gris">(' + esc(p.Alias) + ')</span>' : '') + (p.Estado === 'Activo' ? '' : ' <span class="pill">Inactivo</span>') + (p['Va a audiencias'] ? ' <span class="pill good">Va a audiencias</span>' : '') + '</td><td>' + esc(p.Cargo) + '</td><td>' +
      (lista(p.Roles).map(function (r) { return '<span class="pill info">' + esc(r) + '</span>'; }).join('') || '<span class="pill warn">Sin rol</span>') +
      '</td><td class="gris">' + (esc(p['Cuenta de Google']) || 'Sin cuenta') + '</td></tr>';
  }).join('') + '</tbody></table>' : '<p class="gris" style="padding:4px 14px">Nadie coincide con la búsqueda.</p>';
  $('tablaU').querySelectorAll('.lnk').forEach(function (b) { b.onclick = function () { ficha(datosU.personas.filter(function (p) { return p.ID === b.dataset.id; })[0]); }; });
}
function ficha(p) {
  var campos = [['Apellido'], ['Nombres'], ['Alias'], ['Estado'], ['Cargo', 1], ['Roles', 1], ['Cuenta de Google', 1, 'email'], ['Correo MPD', 1, 'email'], ['Nick Despacho'], ['Nick Firma'], ['Iniciales'], ['Va a audiencias', 1], ['A confirmar', 1]];
  var v = p || { Estado: 'Activo' };
  abrirCapa('<form class="ficha" role="dialog" aria-label="Datos de la persona" novalidate><h2>' + (p ? esc(p.Nombres + ' ' + p.Apellido) : 'Agregar persona') + '</h2><div class="campos">' +
    campos.map(function (c) {
      var n = c[0], cl = 'c' + (c[1] ? ' ancho' : '');
      if (n === 'Roles') return '<fieldset class="ancho"><legend>Roles</legend>' + datosU.roles.map(function (r) { return '<label class="chk"><input type="checkbox" data-rol value="' + esc(r.nombre) + '"' + (lista(v.Roles).indexOf(r.nombre) >= 0 ? ' checked' : '') + '> ' + esc(r.nombre) + '</label>'; }).join('') + '<span class="gris chico ancho">Los accesos se suman. Sin ningún rol, no puede entrar.</span></fieldset>';
      if (n === 'Va a audiencias') return '<fieldset class="ancho"><legend>Audiencias</legend><label class="chk"><input type="checkbox" data-va' + (v[n] ? ' checked' : '') + '> Va a audiencias</label><span class="gris chico ancho">El reparto solo propone y ofrece a las personas marcadas.</span></fieldset>';
      var op = n === 'Estado' ? ['Activo', 'Inactivo'] : null;
      if (op) return '<label class="' + cl + '">' + n + '<select name="' + n + '">' + op.map(function (o) { return '<option value="' + esc(o) + '"' + (o === (v[n] || '') ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
      return '<label class="' + cl + '">' + n + '<input type="' + (c[2] || 'text') + '" name="' + n + '" autocomplete="off" maxlength="300" value="' + esc(v[n]) + '"></label>';
    }).join('') + '</div><div class="pie"><div class="err" role="alert" hidden></div><button type="button" class="btn" data-x>Cancelar</button><button type="submit" class="btn pri">Guardar</button></div></form>');
  var f = $('capa').firstChild, err = f.querySelector('.err'), ok = f.querySelector('[type=submit]');
  f.querySelector('[data-x]').onclick = cerrarCapa;
  f.onsubmit = function (ev) {
    ev.preventDefault();
    var cambios = {}, antes = {};
    f.querySelectorAll('[name]').forEach(function (i) {
      var nuevo = i.value.trim(), viejo = v[i.name] || '';
      if (nuevo !== viejo || (!p && nuevo)) { cambios[i.name] = nuevo; antes[i.name] = viejo; }
    });
    var marcados = Array.prototype.map.call(f.querySelectorAll('[data-rol]:checked'), function (i) { return i.value; }).join(', ');
    if (marcados !== lista(v.Roles).join(', ')) { cambios.Roles = marcados; antes.Roles = v.Roles || ''; }
    var va = f.querySelector('[data-va]').checked ? 'Sí' : '', iba = v['Va a audiencias'] || '';
    if (va !== iba) { cambios['Va a audiencias'] = va; antes['Va a audiencias'] = iba; }
    if (p && !Object.keys(cambios).length) { cerrarCapa(); return; }
    ok.disabled = true; ok.textContent = 'Guardando…'; err.hidden = true;
    pedir('guardarPersona', { id: p ? p.ID : '', antes: p ? antes : {}, cambios: cambios }).then(function (d) {
      datosU = d; cerrarCapa(); dibujarUsuarios(); avisar(p ? 'Cambios guardados' : 'Persona agregada');
      if (p && p.ID === perfil.usuario.id) entrar();
    }).catch(function (e) { err.textContent = e.message; err.hidden = false; ok.disabled = false; ok.textContent = 'Guardar'; });
  };
}
function verPermisos() {
  var ed = puedeEditar();
  $('vistaU').innerHTML = '<div class="fila-h"><span class="gris">' + (ed ? 'Elegí qué puede hacer cada rol en cada sección. Los cambios se guardan al elegirlos. Si una persona tiene varios roles, los accesos se suman.' : 'Qué puede hacer cada rol en cada sección.') + '</span>' +
    (ed ? '<button type="button" class="btn pri der" id="altaR">Crear rol</button>' : '') + '</div><div class="tabla"><table class="perm"><thead><tr><th>Rol</th>' +
    datosU.secciones.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '</tr></thead><tbody>' + datosU.roles.map(function (r) {
      var n = datosU.personas.filter(function (p) { return lista(p.Roles).indexOf(r.nombre) >= 0 && p.Estado === 'Activo'; }).length;
      return '<tr><td>' + (ed && r.nombre !== datosU.rolFijo ? '<button type="button" class="lnk" data-rol="' + esc(r.nombre) + '">' + esc(r.nombre) + '</button>' : esc(r.nombre)) + '<div class="gris chico">' + (n === 1 ? '1 persona' : n + ' personas') + '</div></td>' + datosU.secciones.map(function (s) {
        var fijo = !ed || (s === 'Usuarios y permisos' && r.nombre === datosU.rolFijo);
        return '<td data-t="' + esc(s) + '"><select aria-label="' + esc(r.nombre + ', ' + s) + '" data-s="' + esc(s) + '" data-r="' + esc(r.nombre) + '"' + (fijo ? ' disabled' : '') + '>' + datosU.niveles.filter(function (x) { return s !== SUBIR || x === r.niveles[s] || ['Solo ausencias', 'Ver todo'].indexOf(x) < 0; }).map(function (x) { return '<option' + (x === r.niveles[s] ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
  if (ed) $('altaR').onclick = function () { fichaRol(null); };
  $('vistaU').querySelectorAll('.lnk').forEach(function (b) { b.onclick = function () { fichaRol(b.dataset.rol); }; });
  $('vistaU').querySelectorAll('select').forEach(function (x) {
    x.onchange = function () {
      var antes = datosU.roles.filter(function (r) { return r.nombre === x.dataset.r; })[0].niveles[x.dataset.s];
      $('vistaU').querySelectorAll('select').forEach(function (y) { y.disabled = true; });
      pedir('guardarPermiso', { seccion: x.dataset.s, rol: x.dataset.r, antes: antes, nivel: x.value }).then(function (d) {
        datosU = d; avisar('Permiso guardado');
        datosD = {}; datosX = null; return pedir('entrar').then(function (q) { perfil = q; dibujarMenu(); });
      }).catch(function (e) { if (!e.reingresar) avisar(e.message); }).then(function () { if (perfil && actual() === 'usuarios') dibujarUsuarios(); });
    };
  });
}
/** A quién le envía cada despachante lo de mero trámite y lo de fondo. */
function nombreU(id) { var p = datosU.personas.filter(function (x) { return x.ID === id; })[0]; return p ? p.Alias || p.Nombres : ''; }
function verEquipos() {
  var ed = puedeEditar();
  function regla(e, r) {
    return !r.partes.length ? '<span class="pill warn">Sin definir</span>' : '<div class="regla">' + r.partes.map(function (x) {
      return '<span class="pill ' + (x.id === e.id ? 'good' : 'info') + '">' + (x.id === e.id ? 'Lo visa ' : '') + esc(nombreU(x.id)) + (r.modo ? ' <b>' + esc(x.num) + '</b>' : '') + '</span>'; }).join('') + (r.modo ? '<span class="gris chico">según el ' + esc(r.modo) + ' número</span>' : '') + '</div>';
  }
  $('vistaU').innerHTML = '<div class="fila-h"><span class="gris">A quién le envía cada despachante, según sea de mero trámite o de fondo.' + (ed ? ' Tocá un nombre para cambiarlo.' : '') + '</span></div>' +
    '<div class="tabla"><table class="equipos"><thead><tr><th>Despachante</th><th>Mero trámite</th><th>Fondo</th></tr></thead><tbody>' + (datosU.equipos || []).map(function (e) {
      return '<tr><td>' + (ed ? '<button type="button" class="lnk" data-id="' + esc(e.id) + '">' + esc(nombreU(e.id)) + '</button>' : '<b>' + esc(nombreU(e.id)) + '</b>') + '</td><td data-t="Mero trámite">' + regla(e, e.mero) + '</td><td data-t="Fondo">' + regla(e, e.fondo) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  $('vistaU').querySelectorAll('.lnk').forEach(function (b) { b.onclick = function () { fichaEquipo(datosU.equipos.filter(function (e) { return e.id === b.dataset.id; })[0]); }; });
}
function fichaEquipo(e) {
  var visan = datosU.personas.filter(function (p) { return p.Estado === 'Activo' && p.ID !== e.id && /^(defensor|secretari[oa]\b)/i.test(p.Cargo); }), tope = visan.length + 1;
  var partes = { mero: null, fondo: null };
  ['mero', 'fondo'].forEach(function (k) { partes[k] = { modo: e[k].modo || 'último', l: e[k].partes.length ? e[k].partes.map(function (x) { return { id: x.id, num: x.num }; }) : [{ id: '', num: '' }] }; });
  var f = ventanaM('Equipo de ' + nombreU(e.id), ['mero', 'fondo'].map(function (k) { return '<fieldset class="ancho eq" data-k="' + k + '"><legend>' + (k === 'mero' ? 'Mero trámite' : 'Fondo (complejo o de criterio)') + '</legend><div></div></fieldset>'; }).join(''), 'Guardar', function () {
    var n = { id: e.id, antes: { mero: e.mero, fondo: e.fondo } };
    ['mero', 'fondo'].forEach(function (k) { n[k] = { modo: partes[k].l.length > 1 ? partes[k].modo : '', partes: partes[k].l }; });
    if (n.mero.partes.concat(n.fondo.partes).some(function (x) { return !x.id; })) return 'Falta elegir una persona.';
    var ok = f.querySelector('[type=submit]'), err = f.querySelector('.err'); ok.disabled = true; ok.textContent = 'Guardando…'; err.hidden = true;
    pedir('guardarEquipo', n).then(function (d) { datosU = d; cerrarCapa(); if (actual() === 'usuarios') dibujarUsuarios(); avisar('Equipo de ' + nombreU(e.id) + ' guardado'); })
      .catch(function (x) { if (x.reingresar) return; ok.disabled = false; ok.textContent = 'Guardar'; err.textContent = x.message; err.hidden = false; if (x.conflicto) usuarios(); });
  });
  function dibujar(k) {
    var p = partes[k], varios = p.l.length > 1, c = f.querySelector('[data-k=' + k + '] div');
    c.innerHTML = p.l.map(function (x, i) {
      return '<div class="eq-l"><select data-i="' + i + '" aria-label="Persona">' + (x.id ? '' : '<option value="">Elegí a quién</option>') + visan.map(function (v) { return '<option value="' + esc(v.ID) + '"' + (v.ID === x.id ? ' selected' : '') + '>' + esc(v.Alias || v.Nombres) + '</option>'; }).join('') +
        '<option value="' + esc(e.id) + '"' + (e.id === x.id ? ' selected' : '') + '>Lo visa ' + esc(nombreU(e.id)) + '</option></select>' +
        (varios ? '<input type="text" data-i="' + i + '" value="' + esc(x.num) + '" placeholder="0-4 o 0,1,2" aria-label="Números" maxlength="30" autocomplete="off"><button type="button" class="btn" data-q="' + i + '" aria-label="Quitar" title="Quitar">✕</button>' : '') + '</div>'; }).join('') +
      (varios ? '<label class="eq-m">Según el <select data-m><option value="último">último número</option><option value="anteúltimo">anteúltimo número</option></select></label>' : '') +
      (p.l.length < tope ? '<button type="button" class="lnk" data-mas>' + (varios ? 'Agregar otra persona' : 'Repartir entre varias personas') + '</button>' : '');
    if (varios) { c.querySelector('[data-m]').value = p.modo; c.querySelector('[data-m]').onchange = function () { p.modo = this.value; }; }
    c.querySelectorAll('select[data-i]').forEach(function (s) { s.onchange = function () { p.l[+s.dataset.i].id = s.value; }; });
    c.querySelectorAll('input').forEach(function (s) { s.oninput = function () { p.l[+s.dataset.i].num = s.value; }; });
    c.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { p.l.splice(+b.dataset.q, 1); dibujar(k); }; });
    if (c.querySelector('[data-mas]')) c.querySelector('[data-mas]').onclick = function () { p.l.push({ id: '', num: '' }); dibujar(k); c.querySelectorAll('select[data-i]')[p.l.length - 1].focus(); };
  }
  dibujar('mero'); dibujar('fondo');
}
function fichaRol(rol) {
  abrirCapa('<form class="ficha" role="dialog" aria-label="' + (rol ? 'Editar rol' : 'Crear rol') + '" novalidate><h2>' + (rol ? 'Editar rol' : 'Crear rol') + '</h2><div class="campos">' +
    '<label class="c ancho">Nombre<input type="text" name="nombre" autocomplete="off" maxlength="40" value="' + esc(rol || '') + '"></label>' +
    (rol ? '' : '<label class="c ancho">Empezar con los accesos de<select name="copiar"><option value="">Ninguno</option>' + datosU.roles.map(function (r) { return '<option value="' + esc(r.nombre) + '">' + esc(r.nombre) + '</option>'; }).join('') + '</select></label><p class="gris ancho" style="margin:0">Después podés cambiar cada acceso en la tabla. El de Usuarios y permisos no se copia.</p>') +
    '</div><div class="pie"><div class="err" role="alert" hidden></div>' + (rol ? '<button type="button" class="btn borrar" data-b>Borrar rol</button>' : '') + '<button type="button" class="btn" data-x>Cancelar</button><button type="submit" class="btn pri">Guardar</button></div></form>');
  var f = $('capa').firstChild, err = f.querySelector('.err'), botones = f.querySelectorAll('.pie button'), b = f.querySelector('[data-b]');
  function mandar(accion, datos, ok) {
    botones.forEach(function (x) { x.disabled = true; }); err.hidden = true;
    pedir(accion, datos).then(function (d) {
      datosU = d; avisar(ok);
      return pedir('entrar').then(function (q) { perfil = q; cerrarCapa(); dibujarMenu(); dibujarUsuarios(); });
    }).catch(function (e) { err.textContent = e.message; err.hidden = false; botones.forEach(function (x) { x.disabled = false; }); });
  }
  f.querySelector('[data-x]').onclick = cerrarCapa;
  // Primer toque: pide confirmación en el mismo botón.
  if (b) b.onclick = function () { if (b.dataset.si) mandar('borrarRol', { rol: rol }, 'Rol borrado'); else { b.dataset.si = 1; b.textContent = 'Confirmar borrado'; } };
  f.onsubmit = function (ev) { ev.preventDefault(); mandar('guardarRol', { rol: rol || '', nombre: f.nombre.value, copiar: rol ? '' : f.copiar.value }, rol ? 'Rol guardado' : 'Rol creado'); };
}
function verRegistro() {
  $('vistaU').innerHTML = '<p class="gris" style="margin-top:0">Últimos 100 cambios, del más nuevo al más viejo.</p><div class="tabla"><table><thead><tr><th>Fecha</th><th>Quién</th><th>Acción</th><th>Persona o rol</th><th>Antes</th><th>Después</th></tr></thead><tbody>' +
    datosU.registro.map(function (f) { return '<tr>' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<td>' + esc(f[i]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}

/* ===== Imprimir =====
   Sale lo que se ve, con sus filtros, en fondo claro. También con Ctrl+P. Las secciones en un marco las imprime su propia página. */
var TOPE_HOJA = 700; // filas que se imprimen como mucho
function imprimir() {
  var marco = document.querySelector('.con-marco iframe'), v = marco && marco.contentWindow;
  if (!marco) { print(); return; }
  if (v.imprimirPanel) v.imprimirPanel($('titulo').textContent, selloHoja()); else avisar('Esperá a que termine de cargar.');
}
function selloHoja() {
  var d = new Date(), p = function (n) { return ('0' + n).slice(-2); };
  return 'Impreso el ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' a las ' + d.getHours() + ':' + p(d.getMinutes()) + ' por ' + $('usuario').textContent.split(' · ')[0];
}
/** Los filtros puestos, en palabras. */
function filtrosHoja(id) {
  function t(l) { return l.filter(Boolean).join(' · '); }
  if (id === 'mesa' && m.solapa === 'subir') return t([x.verS === 'subir' ? 'Para subir' : 'Subidos hoy', x.juzS && 'Jdo. ' + x.juzS, x.buscarS.trim() && 'búsqueda "' + x.buscarS.trim() + '"']);
  if (id === 'mesa' && m.solapa === 'consulta') return t(['Consulta', x.buscarC.trim() && 'búsqueda "' + x.buscarC.trim() + '"']);
  if (id === 'mesa' && m.solapa === 'planilla') return t(['Planilla', (ESTADOS_X.filter(function (e) { return e[0] === x.estado && x.estado; })[0] || [])[1]].concat(COLS_X.filter(function (c) { return (x.cols[c.k] || []).length; }).map(function (c) { return c.t + ': ' + (x.cols[c.k].length > 4 ? x.cols[c.k].length + ' elegidos' : x.cols[c.k].map(function (v) { return dichoX(c, v); }).join(', ')); }), [x.buscar.trim() && 'búsqueda "' + x.buscar.trim() + '"']));
  if (id === 'mesa') return t(['Ingresos', (FILTROS_M.filter(function (f) { return f[0] === m.filtro; })[0] || [])[1], m.juz && 'Jdo. ' + m.juz, m.buscar.trim() && 'búsqueda "' + m.buscar.trim() + '"', m.dias ? 'últimos ' + m.dias + ' días' : 'todo el semestre']);
  if (id === 'audiencias' && datosA) { var p = filtroA.persona && personaA(filtroA.persona); return t([p && p.alias || filtroA.persona && 'filtradas por quien asiste', filtroA.juz && 'Jdo. ' + filtroA.juz]); }
  if (id === 'homeoffice' && datosH) { var q = datosH.personas.filter(function (y) { return y.id === personaH; })[0]; return t([q && (q.alias || q.nombre), modoH !== 'Todos' && modoH]); }
  return '';
}
/** Ingresos se ve de a un correo; en papel va la lista completa de lo filtrado. */
function tablaHojaM() {
  var f = FILTROS_M.filter(function (y) { return y[0] === m.filtro; })[0], l = [];
  correosM().forEach(function (c) { c.filas.forEach(function (r) { if ((!f || f[2](r)) && (!m.juz || r.juz === m.juz)) l.push(r); }); });
  return '<p class="gris">' + cuantos(l.length, 'expediente') + (l.length > TOPE_HOJA ? '. Se imprimen los primeros ' + TOPE_HOJA + ': filtrá para imprimir el resto.' : '.') + (datosM.prueba ? ' Datos de la planilla de prueba.' : '') + '</p><table><thead><tr><th>Recibido</th><th>Juz.</th><th>Nro.</th><th>Carátula</th><th>Urg.</th><th>Despacha</th><th>Vence</th><th>Estado</th></tr></thead><tbody>' + l.slice(0, TOPE_HOJA).map(function (r) {
    return '<tr><td>' + dm(r.recibido) + ' ' + esc(r.recibido.slice(11)) + '</td><td>' + esc(r.juz) + '</td><td><b>' + esc(r.nro) + '</b></td><td class="h-car">' + esc(r.caratula) + '</td><td>' + (urgenteM(r) ? 'Sí' : '') + '</td><td>' + esc(r.despacha) + '</td><td>' + dm(r.vence) + '</td><td>' + esc(r.estado) + '</td></tr>';
  }).join('') + '</tbody></table>';
}
var hojaX = null;
addEventListener('beforeprint', function () {
  if (!perfil || $('hoja')) return;
  var id = actual(), h = document.createElement('div'), extra = '', total;
  document.documentElement.dataset.tema = 'claro';
  if (enExpedientes() && datosX && $('listaX')) {
    hojaX = x.limite; x.limite = TOPE_HOJA; listaX(); total = $('masX'); if (total) extra = '<p class="gris">Se imprimen los primeros ' + TOPE_HOJA + ': filtrá para imprimir el resto.</p>';
  } else if (enIngresosM() && datosM) { extra = tablaHojaM(); document.body.classList.add('hoja-tabla'); }
  var f = filtrosHoja(id);
  h.id = 'hoja'; h.innerHTML = '<div class="hoja-cab"><img src="logo.png" alt=""><div><span>Defensoría Pública de Menores e Incapaces N° 7</span><h1>' + esc($('titulo').textContent) + '</h1>' + (f ? '<p>' + esc(f) + '</p>' : '') + '</div><small>' + esc(selloHoja()) + '</small></div>' + extra;
  document.body.prepend(h);
});
addEventListener('afterprint', function () {
  if (!$('hoja')) return;
  $('hoja').remove(); document.body.classList.remove('hoja-tabla'); tema();
  if (hojaX !== null) { x.limite = hojaX; hojaX = null; if (enExpedientes() && $('listaX')) listaX(); }
});

/* ===== Mesa de Entradas ===== */
var FILTROS_M = [
  ['pend', 'Pendientes', function (f) { return f.pendiente; }, 'No quedan expedientes pendientes.'],
  ['urg', 'Urgentes', function (f) { return f.pendiente && urgenteM(f); }, 'No hay urgentes pendientes.'],
  ['rev', 'A revisar', function (f) { return f.pendiente && faltan(f).length > 0; }, 'No hay expedientes con datos incompletos.'],
  ['hoy', 'Recibidos hoy', function (f) { return f.recibido.slice(0, 10) === datosM.hoy; }, 'Hoy no ingresó ningún expediente.'],
  ['apr', 'Aprobados hoy', function (f) { return f.estado === 'Aprobado' && (f.pasado || '').slice(0, 10) === datosM.hoy; }, 'Hoy no se aprobó ningún expediente.'],
  ['rech', 'Rechazados', function (f) { return f.estado === 'Rechazado'; }, 'No hay expedientes rechazados.']
];
var m = { filtro: 'pend', buscar: '', juz: '', dias: 7, correo: null, abierto: false, sinTildar: {}, ocupado: false, solapa: 'ingresos' }, relojM = null, mesaLeida = 0;
function urgenteM(f) { return /^s[ií]/i.test(f.urgente); }
function faltan(f) { return [['juz', 'juzgado'], ['nro', 'número'], ['caratula', 'carátula'], ['despacha', 'despachante']].filter(function (c) { return !f[c[0]].trim(); }).map(function (c) { return c[1]; }); }
function aprobable(f) { return f.pendiente && f.juz && f.nro && f.despacha; }
function dm(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
function estadoM(e) { return '<span class="pill est ' + ({ Pendiente: 'warn', Aprobado: 'good', Parcial: 'info' }[e] || '') + '">' + esc(e) + '</span>'; }
function chipM(j) { return j ? '<span class="juz">Jdo. ' + esc(j) + '</span>' : '<span class="mal">sin juzgado</span>'; }
function cuantos(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios || uno + 's'); }
function editaM() { return permiso('mesa').nivel === 'Ver y editar'; }
/* Solapas: Ingresos (la Bandeja, para aprobar), Para subir (los firmados que faltan subir al PJN, si tiene el permiso "Subir al PJN"), Consulta (para responder por un expediente: todos, de toda la oficina)
 * y Planilla (Ingresos y Egresos como en el Excel, para quien tiene "Ver todo" o "Ver y editar" en Mesa). */
var SUBIR = 'Subir al PJN';
function nivelSubir() { var s = perfil.secciones.filter(function (p) { return p.seccion === SUBIR; })[0]; return s ? s.nivel : ''; }
function vePlanilla() { return NIVELES_TODO.indexOf(permiso('mesa').nivel) >= 0; }
function solapasM() {
  return '<div class="tabs" role="tablist">' + [['ingresos', 'Ingresos']].concat(nivelSubir() ? [['subir', 'Para subir']] : [], [['consulta', 'Consulta']], vePlanilla() ? [['planilla', 'Planilla']] : []).map(function (t) {
    return '<button type="button" class="tab" role="tab" data-sm="' + t[0] + '" aria-selected="' + (t[0] === m.solapa) + '">' + t[1] + (t[0] === 'subir' ? '<span class="cuantos"></span>' : '') + '</button>';
  }).join('') + '</div>';
}
function clicsSolapasM() { pintarSubir(); $('cuerpo').querySelectorAll('[data-sm]').forEach(function (b) { b.onclick = function () { if (m.solapa === b.dataset.sm) return; m.solapa = b.dataset.sm; mesa(); $('cuerpo').querySelector('[data-sm="' + m.solapa + '"]').focus(); }; }); }
/** La solapa "Para subir" queda en dorado, con la cantidad, mientras haya algo; brilla una vez al entrar a Mesa y cuando se suma uno. */
var brilloS = 0;
function pintarSubir() {
  if (!perfil || actual() !== 'mesa') { brilloS = 0; return; }
  var b = $('cuerpo').querySelector('[data-sm=subir]'), n = nivelSubir() && leidoD.mesa ? leidoD.mesa.subir : 0; if (!b) return;
  b.classList.toggle('hay', n > 0); b.querySelector('.cuantos').textContent = n || '';
  if (n > brilloS) { b.classList.remove('brilla'); void b.offsetWidth; b.classList.add('brilla'); }
  brilloS = n;
}
window.addEventListener('hashchange', pintarSubir);
function enIngresosM() { return actual() === 'mesa' && m.solapa === 'ingresos'; }
function mesa() {
  if (m.solapa === 'subir' && !nivelSubir()) m.solapa = 'ingresos';
  if (m.solapa === 'expedientes') m.solapa = 'planilla'; // como se llamaba antes
  if (m.solapa === 'planilla' && !vePlanilla()) m.solapa = 'consulta';
  if (m.solapa !== 'ingresos') { expedientes(); return; }
  if (datosM) dibujarMesa(); else { $('cuerpo').innerHTML = solapasM() + '<p class="gris">Cargando los ingresos…</p>'; clicsSolapasM(); }
  pedirMesa(); clearInterval(relojM);
  relojM = setInterval(function () {
    if (!perfil || !enIngresosM()) clearInterval(relojM);
    else if (!m.ocupado && !document.hidden && $('capa').hidden) pedirMesa(true);
  }, 60000);
}
function pedirMesa(callado) {
  return pedir('mesa', { dias: m.dias }).then(function (d) {
    if (d.dias !== m.dias) return;
    if (!perfil) return;
    datosM = d; mesaLeida = Date.now(); agruparM(); avisos(); if (enIngresosM()) dibujarMesa();
  }).catch(function (e) {
    if (e.reingresar || !enIngresosM() || callado) return;
    if (datosM) { avisar(e.message); dibujarMesa(); }
    else { $('cuerpo').innerHTML = solapasM() + '<div class="vacio"><b>No se pudieron cargar los ingresos</b><p>' + esc(e.message) + '</p></div>'; clicsSolapasM(); }
  });
}
/** Cada correo con sus expedientes, del más nuevo al más viejo. */
function agruparM() {
  datosM.correos.forEach(function (c) { c.filas = []; });
  datosM.filas.forEach(function (f) { f.correo = datosM.correos[f.correo]; f.correo.filas.push(f); });
  datosM.correos.forEach(function (c) {
    var j = {}; c.filas.forEach(function (f) { if (f.juz) j[f.juz] = 1; });
    c.juzgados = Object.keys(j); c.recibido = c.filas.map(function (f) { return f.recibido; }).sort()[0];
    c.pendientes = c.filas.filter(function (f) { return f.pendiente; });
    c.estado = c.filas.every(function (f) { return f.estado === c.filas[0].estado; }) ? c.filas[0].estado : 'Parcial';
    c.texto = norm([c.asunto].concat(c.filas.map(function (f) { return [f.nro, f.caratula, f.despacha, f.nota].join(' '); })).join(' '));
  });
  datosM.correos.sort(function (a, b) { return a.recibido < b.recibido ? 1 : a.recibido > b.recibido ? -1 : 0; });
}
function correosM() {
  var f = FILTROS_M.filter(function (x) { return x[0] === m.filtro; })[0], q = norm(m.buscar.trim());
  return datosM.correos.filter(function (c) { return (!f || c.filas.some(f[2])) && (!m.juz || c.juzgados.indexOf(m.juz) >= 0) && (!q || c.texto.indexOf(q) >= 0); });
}
/** Expedientes de los correos tildados que se ven en la lista. Los pendientes vienen tildados. */
function elegidosM() {
  var r = []; correosM().forEach(function (c) { if (!m.sinTildar[c.id]) r = r.concat(c.pendientes); }); return r;
}
function dibujarMesa() {
  var solo = ['Lo propio', 'Solo ausencias'].indexOf(permiso('mesa').nivel) >= 0, foco = document.activeElement && document.activeElement.id === 'buscarM' ? $('buscarM').selectionStart : null;
  var y = $('correosM') ? $('correosM').scrollTop : 0, juz = {};
  datosM.correos.forEach(function (c) { c.juzgados.forEach(function (j) { juz[j] = 1; }); });
  if (!juz[m.juz]) m.juz = '';
  function op(v, t, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  $('cuerpo').innerHTML = '<div class="pag-m">' + solapasM() + (datosM.prueba ? '<div class="franja">Datos de la planilla de prueba de 2027. No son los ingresos que hoy usa la oficina.</div>' : '') +
    '<div id="lecturaM" class="banda" hidden></div><div id="extM" class="cartel aviso-ext" hidden></div>' +
    '<div class="kpis" role="group" aria-label="Mostrar">' + FILTROS_M.map(function (x) {
      return '<button type="button" class="kpi ' + x[0] + '" data-f="' + x[0] + '" aria-pressed="' + (x[0] === m.filtro) + '"><b>' + datosM.filas.filter(x[2]).length + '</b><span>' + x[1] + '</span></button>';
    }).join('') + '</div><div id="avanceM" class="cartel" role="status" hidden></div>' +
    '<div class="mesa' + (m.abierto ? ' abierto' : '') + '"><section class="lista-m" aria-label="Correos"><div class="filtros-m"><input type="search" id="buscarM" placeholder="Buscar número, carátula o asunto" aria-label="Buscar" value="' + esc(m.buscar) + '">' +
    '<select id="juzM" aria-label="Juzgado">' + op('', 'Juzgado: todos') + Object.keys(juz).sort(function (a, b) { return a.replace(/\D/g, '') - b.replace(/\D/g, ''); }).map(function (j) { return op(j, 'Jdo. ' + j, j === m.juz); }).join('') + '</select>' +
    '<select id="diasM" aria-label="Período">' + [[7, 'Últimos 7 días'], [30, 'Últimos 30 días'], [0, 'Todo el semestre']].map(function (d) { return op(d[0], d[1], d[0] === m.dias); }).join('') + '</select>' +
    '<div class="ult"><span class="gris chico">' + (solo ? 'Los que despachás vos. ' : '') + (datosM.ultimo ? 'Último correo: ' + dm(datosM.ultimo) + ' ' + datosM.ultimo.slice(11) : 'Todavía no hay correos cargados.') + '</span><button type="button" class="btn mini act" id="actM">' + ACTUALIZAR + '</button></div></div>' +
    '<div id="tildesM" class="tildes"></div><div id="procM"></div><div id="correosM" class="correos"></div></section><div id="divM" class="divisor" title="Arrastrá para cambiar el ancho. Con doble clic vuelve al original."></div><section id="detalleM" class="detalle" aria-label="Expedientes del correo"></section></div></div>';
  divisorM(); clicsSolapasM();
  $('cuerpo').querySelectorAll('.kpi').forEach(function (b) { b.onclick = function () { m.filtro = m.filtro === b.dataset.f ? '' : b.dataset.f; m.abierto = false; dibujarMesa(); $('cuerpo').querySelector('.kpi.' + b.dataset.f).focus(); }; });
  $('actM').onclick = function () { actualizando($('actM'), true); pedirMesa(); };
  $('buscarM').oninput = function () { m.buscar = this.value; listaM(); };
  $('juzM').onchange = function () { m.juz = this.value; listaM(); };
  $('diasM').onchange = function () { m.dias = +this.value; this.disabled = true; pedirMesa(); };
  if (foco !== null) { $('buscarM').focus(); $('buscarM').setSelectionRange(foco, foco); }
  listaM(); $('correosM').scrollTop = y; lecturaM(); avanceM();
}
/* ===== Consulta, Planilla y Para subir salen de Ingresos y Egresos. Se lee una vez y se busca en el navegador; se actualiza cada 5 minutos mientras está a la vista. ===== */
function nuevaX() { return { buscar: '', estado: '', cols: {}, orden: { k: 'ing', d: -1 }, limite: 100, buscarC: '', abiertoC: '', buscarS: '', juzS: '', verS: 'subir' }; }
var datosX = null, leidaX = 0, relojX = null, x = nuevaX(), ESTADOS_X = [['', 'Todos'], ['sin', 'Sin despachar'], ['firma', 'A la firma'], ['obs', 'Observados'], ['mesa', 'Pase a Mesa'], ['egr', 'Egresados']];
function expedientes() {
  clearInterval(relojM); clearInterval(relojX);
  if (datosX || m.solapa === 'consulta') pintarX(); else { $('cuerpo').innerHTML = solapasM() + '<p class="gris">Cargando los expedientes…</p>'; clicsSolapasM(); }
  if (!datosX || Date.now() - leidaX > 300000) pedirX();
  relojX = setInterval(function () { if (!enExpedientes()) clearInterval(relojX); else if (!document.hidden && Date.now() - leidaX > 300000) pedirX(true); }, 30000);
}
function enExpedientes() { return !!perfil && actual() === 'mesa' && m.solapa !== 'ingresos'; }
function pintarX() {
  if (m.solapa === 'subir') { if ($('listaS')) { cabeceraS(); listaS(); } else dibujarS(); }
  else if (m.solapa === 'consulta') { if ($('listaC')) { cabeceraC(); listaC(); } else dibujarC(); }
  else if ($('listaX')) { cabeceraX(); listaX(); } else dibujarX();
}
function pedirX(callado) {
  leidaX = Date.now();
  return pedir('expedientes').then(function (d) {
    if (!perfil) return;
    prepararX(d); if (!enExpedientes()) return;
    pintarX();
  }).catch(function (e) {
    leidaX = 0; if (e.reingresar || !enExpedientes() || callado) return;
    if (datosX) { avisar(e.message); pintarX(); }
    else if ($('listaC')) { actualizando($('actC'), false); $('listaC').innerHTML = '<div class="vacio"><b>No se pudieron cargar los expedientes</b><p>' + esc(e.message) + '</p></div>'; }
    else { $('cuerpo').innerHTML = solapasM() + '<div class="vacio"><b>No se pudieron cargar los expedientes</b><p>' + esc(e.message) + '</p></div>'; clicsSolapasM(); }
  });
}
/** Número sin ceros a la izquierda ni espacios y con el año completo, para juntar los ingresos de un mismo expediente. Los incidentes (/1, /CA001) son aparte. */
var totalX = 0; // cuántos hay con los filtros puestos, dibujados o no
function partesNro(n) {
  var p = String(n || '').toUpperCase().replace(/\s+/g, '').match(/^0*(\d+)\/(\d{4}|\d{2})(\/.*)?$/);
  return p ? { num: p[1], anio: p[2].length === 2 ? (+p[2] > 40 ? '19' : '20') + p[2] : p[2], resto: p[3] || '' } : null;
}
function prepararX(d) {
  var base = Date.parse(d.base + 'T00:00:00Z'), hoy = Math.round((Date.parse(d.hoy + 'T00:00:00Z') - base) / 86400000), grupos = {}, juz = {}, prox = hoy + 1, finde;
  while ((finde = new Date(base + prox * 86400000).getUTCDay()) === 0 || finde === 6) prox++; // hasta el próximo día hábil, como "Por vencer" en Estadísticas
  function f(n) { return n === null ? '' : aIso(new Date(base + n * 86400000)); }
  var l = d.filas.map(function (r, i) {
    var o = { i: i, ing: r[0], juz: r[1], nro: r[2], car: r[3], desp: d.despachantes[r[4]] || '', vence: r[5], firma: r[6], textos: (d.textos || {})[i] || {}, destino: (d.destinos[r[7]] || '').replace(/\s*->\s*/g, ' → '), pase: r[8], pjn: r[9], fila: r[10], subir: (d.subir || {})[i], desubir: (d.desubir || {})[i], nota: (d.notas || {})[i] };
    o.fIng = f(r[0]); o.fVence = f(r[5]); o.fFirma = f(r[6]); o.fPase = r[8] >= 0 && r[8] !== null ? f(r[8]) : ''; o.fPjn = f(r[9]);
    o.estado = o.pjn !== null ? 'egr' : o.pase === -1 ? 'obs' : o.pase !== null ? 'mesa' : r[6] !== null && o.destino ? 'firma' : 'sin';
    o.vencido = o.pjn === null && o.vence !== null && o.vence < hoy;
    o.porVencer = o.pjn === null && o.vence !== null && o.vence >= hoy && o.vence <= prox;
    o.p = partesNro(o.nro); o.quien = norm(o.nro.replace(/\s+/g, '') + ' ' + o.car); o.texto = norm([o.nro.replace(/\s+/g, ''), o.car, o.desp, o.destino].join(' ')); juz[o.juz] = 1;
    o.clave = o.p ? o.p.num + '/' + o.p.anio + o.p.resto : 'fila ' + i; (grupos[o.clave] = grupos[o.clave] || []).push(o);
    return o;
  });
  function nuevos(a, b) { return b.ing - a.ing || b.i - a.i; }
  l.sort(nuevos); Object.keys(grupos).forEach(function (k) { grupos[k].sort(nuevos); });
  datosX = { filas: l, grupos: grupos, juz: Object.keys(juz).filter(Boolean).sort(function (a, b) { return a.replace(/\D/g, '') - b.replace(/\D/g, '') || (a < b ? -1 : 1); }), nHoy: hoy, hoy: d.hoy, hora: d.hora, todos: d.todos, editar: d.editar };
  contarS();
}
/** Cada palabra tiene que estar. "1234/26" y "001234/2026" son lo mismo; solo dígitos busca por el comienzo del número; "jdo 83" busca ese juzgado. */
function buscadorX(q, campo) {
  campo = campo || 'texto';
  var juz = null, pals = norm(q).replace(/\b(?:jdo|juz|juzgado)\b\.?\s*(t?\s*\d+)/, function (t, j) { juz = j.replace(/\s+/g, ''); return ' '; }).trim().split(/\s+/).filter(Boolean).map(function (w) {
    var n = w.match(/^0*(\d+)\/(\d*)(\/.*)?$/), d = w.match(/^0*(\d+)$/);
    if (n) return function (f) { return f.p ? f.p.num === n[1] && (f.p.anio.indexOf(n[2]) === 0 || n[2].length < 3 && f.p.anio.slice(2).indexOf(n[2]) === 0) && (!n[3] || f.p.resto.toLowerCase().indexOf(n[3]) === 0) : f[campo].indexOf(w) >= 0; };
    if (d) return function (f) { return f.p ? f.p.num.indexOf(d[1]) === 0 : f[campo].indexOf(w) >= 0; };
    return function (f) { return f[campo].indexOf(w) >= 0; };
  });
  return function (f) { return (juz === null || norm(f.juz).replace(/\s+/g, '') === juz) && pals.every(function (p) { return p(f); }); };
}
/* ----- Planilla: las columnas del Excel, en el mismo orden, con sus colores. Cada título ordena y filtra. ----- */
var MESES_X = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], NADA_X = '(vacías)';
/** k: columna; t: título; v: grupo al que pertenece cada registro en el filtro (sin "v", solo se ordena); o: por qué se ordena. */
var COLS_X = [
  { k: 'ing', t: 'Ingreso', v: function (f) { return f.fIng.slice(0, 7); }, o: function (f) { return f.ing; } },
  { k: 'juz', t: 'Juz.', v: function (f) { return f.juz || NADA_X; }, o: function (f) { return +f.juz.replace(/\D/g, '') || 0; } },
  { k: 'nro', t: 'Nro.', o: function (f) { return f.p ? f.p.anio * 1e6 + +f.p.num : null; } },
  { k: 'car', t: 'Carátula', o: function (f) { return norm(f.car); } },
  { k: 'des', t: 'Despacha', v: function (f) { return f.desp || NADA_X; }, o: function (f) { return norm(f.desp); } },
  { k: 'ven', t: 'Vence', v: function (f) { return f.pjn !== null ? 'Ya egresados' : f.vencido ? 'Vencidos' : f.porVencer ? 'Por vencer' : f.vence === null ? NADA_X : 'En plazo'; }, o: function (f) { return f.vence; }, l: ['Vencidos', 'Por vencer', 'En plazo', 'Ya egresados', NADA_X] },
  { k: 'fir', t: 'A firmar', v: function (f) { return f.fFirma ? f.fFirma.slice(0, 7) : f.textos[6] ? 'Otro texto' : NADA_X; }, o: function (f) { return f.firma; } },
  { k: 'dst', t: 'Destino', v: function (f) { return f.destino || NADA_X; }, o: function (f) { return norm(f.destino); } },
  { k: 'pas', t: 'Pase a Mesa', v: function (f) { return f.pase === -1 ? 'Observado' : f.fPase ? f.fPase.slice(0, 7) : f.pase === -2 ? 'Otro texto' : NADA_X; }, o: function (f) { return f.pase; } },
  { k: 'pjn', t: 'PJN', v: function (f) { return f.fPjn ? f.fPjn.slice(0, 7) : f.textos[9] ? 'Otro texto' : NADA_X; }, o: function (f) { return f.pjn; } }
];
function colX(k) { return COLS_X.filter(function (c) { return c.k === k; })[0]; }
function dichoX(c, v) { return /^\d{4}-\d\d$/.test(v) ? MESES_X[+v.slice(5) - 1] + ' ' + v.slice(0, 4) : c.k === 'juz' && v !== NADA_X ? 'Jdo. ' + v : v; }
function fechaX(f) { return f ? dm(f) + '/' + f.slice(0, 4) : ''; }
/** Los registros que pasan la búsqueda y los filtros de columna. "menos": sin contar el de esa columna, para armar su propia lista. */
function filtradosX(menos) {
  var va = buscadorX(x.buscar), cs = COLS_X.filter(function (c) { return c.v && c.k !== menos && (x.cols[c.k] || []).length; });
  return datosX.filas.filter(function (f) { return cs.every(function (c) { return x.cols[c.k].indexOf(c.v(f)) >= 0; }) && va(f); });
}
function dibujarX() {
  $('cuerpo').innerHTML = '<div class="pag-x">' + solapasM() + '<div class="barra-x"><input type="search" id="buscarX" placeholder="Buscar por número, carátula o despachante" aria-label="Buscar en la planilla" autocomplete="off" value="' + esc(x.buscar) + '">' +
    '<select id="juzX" aria-label="Juzgado"></select><button type="button" class="lnk" id="limpiarX" hidden>Quitar filtros</button><span class="der gris chico" id="datosX"></span><button type="button" class="btn mini act" id="actX">' + ACTUALIZAR + '</button>' + (permiso('mesa').nivel === 'Ver y editar' ? '<button type="button" class="btn pri" id="nuevoX">+ Nuevo registro</button>' : '') + '</div><div class="chips-x" id="chipsX" role="group" aria-label="Estado"></div><div id="listaX"></div></div>';
  clicsSolapasM(); cabeceraX(); listaX();
  var espera; $('buscarX').oninput = function () { var v = this.value; clearTimeout(espera); espera = setTimeout(function () { x.buscar = v; x.limite = 100; if ($('listaX')) listaX(); }, 150); };
  $('juzX').onchange = function () { x.cols.juz = this.value ? [this.value] : []; x.limite = 100; listaX(); };
  $('limpiarX').onclick = function () { x.cols = {}; x.estado = ''; x.buscar = $('buscarX').value = ''; x.limite = 100; cabeceraX(); listaX(); $('buscarX').focus(); };
  $('actX').onclick = function () { actualizando($('actX'), true); pedirX(); };
  if ($('nuevoX')) $('nuevoX').onclick = function () { nuevoX(this); };
  $('chipsX').onclick = function (e) { var b = e.target.closest('[data-e]'); if (!b) return; x.estado = b.dataset.e; x.limite = 100; listaX(); $('chipsX').querySelector('[aria-pressed="true"]').focus(); };
  $('listaX').onclick = function (e) {
    var t = e.target.closest('tr[data-i]'), col = e.target.closest('[data-col]'), f = t && datosX.filas.filter(function (y) { return String(y.i) === t.dataset.i; })[0];
    if (col) { menuX(col.dataset.col); return; }
    if (clicComunX(e)) return;
    if (e.target.closest('#masX')) { x.limite += 200; listaX(); return; }
    if (f) { if (e.target.closest('[data-rec]')) verRecorrido(f); else if (datosX.editar) editarX(f, t); else mirarX(f); }
  };
  if (matchMedia('(hover:hover)').matches) $('buscarX').focus();
}
/** Copiar y abrir en el PJN funcionan igual en Consulta y en Planilla. */
function clicComunX(e) {
  var c = e.target.closest('[data-c]'), v = e.target.closest('[data-vistas]');
  if (c) copiarA(c.dataset.c, 'Número copiado');
  else if (v) { v.parentNode.classList.add('todas'); v.remove(); }
  return !!(c || v || e.target.closest('a'));
}
function cabeceraX() {
  $('juzX').innerHTML = '<option value="">Juzgado: todos</option>' + datosX.juz.map(function (j) { return '<option value="' + esc(j) + '">Jdo. ' + esc(j) + '</option>'; }).join('');
  $('datosX').textContent = 'Datos al ' + dm(datosX.hoy) + ' ' + datosX.hora;
  actualizando($('actX'), false);
}
/** Menú de un título: ordenar y, si la columna tiene grupos, tildar cuáles se ven. Sin tildes, todos. */
function menuX(k) {
  var b = $('listaX').querySelector('[data-col="' + k + '"]'), c = colX(k), abierto = $('menuX'), n = {}, l = [], r = b.getBoundingClientRect(), d = document.createElement('div');
  if (abierto) { var era = abierto.dataset.k; cerrarMenuX(); if (era === k) return; }
  if (c.v) {
    filtradosX(k).forEach(function (f) { if (!x.estado || f.estado === x.estado) { var v = c.v(f); n[v] = (n[v] || 0) + 1; } });
    (x.cols[k] || []).forEach(function (v) { n[v] = n[v] || 0; });
    l = c.l ? c.l.filter(function (v) { return n[v] !== undefined; }) : Object.keys(n).sort(function (p, q) {
      function peso(v) { return v === NADA_X ? 3 : v === 'Otro texto' ? 2 : v === 'Observado' ? 0 : 1; }
      var fecha = /^\d{4}-/.test(p) && /^\d{4}-/.test(q);
      return peso(p) - peso(q) || (fecha ? (p < q ? 1 : -1) : k === 'juz' ? p.replace(/\D/g, '') - q.replace(/\D/g, '') || p.localeCompare(q) : p.localeCompare(q, 'es'));
    });
  }
  var texto = ['car', 'des', 'dst'].indexOf(k) >= 0, num = k === 'juz' || k === 'nro';
  d.id = 'menuX'; d.dataset.k = k; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Ordenar y filtrar ' + c.t);
  d.innerHTML = [1, -1].map(function (s) { return '<button type="button" class="ord-x" data-d="' + s + '" aria-pressed="' + (x.orden.k === k && x.orden.d === s) + '">' + (s > 0 ? '↑ ' : '↓ ') + (texto ? (s > 0 ? 'De la A a la Z' : 'De la Z a la A') : num ? (s > 0 ? 'De menor a mayor' : 'De mayor a menor') : s > 0 ? 'Más antiguos primero' : 'Más nuevos primero') + '</button>'; }).join('') +
    (l.length ? '<div class="op-x">' + l.map(function (v) { return '<label><input type="checkbox" value="' + esc(v) + '"' + ((x.cols[k] || []).indexOf(v) >= 0 ? ' checked' : '') + '><span>' + esc(dichoX(c, v)) + '</span><i>' + n[v].toLocaleString('es-AR') + '</i></label>'; }).join('') + '</div><button type="button" class="lnk" data-todos>Ver todos</button>' : '');
  document.body.appendChild(d);
  d.style.left = Math.max(8, Math.min(r.left, innerWidth - d.offsetWidth - 8)) + 'px'; d.style.top = r.bottom + 4 + 'px'; d.style.maxHeight = Math.max(180, innerHeight - r.bottom - 16) + 'px';
  function poner(l) { if (l.length) x.cols[k] = l; else delete x.cols[k]; x.limite = 100; listaX(); $('cuerpo').scrollTop = 0; }
  d.onclick = function (e) {
    var o = e.target.closest('[data-d]'); if (o) { x.orden = { k: k, d: +o.dataset.d }; cerrarMenuX(); listaX(); $('listaX').querySelector('[data-col="' + k + '"]').focus({ preventScroll: true }); }
    if (e.target.closest('[data-todos]')) { d.querySelectorAll('input').forEach(function (i) { i.checked = false; }); poner([]); }
  };
  d.onchange = function () { poner([].map.call(d.querySelectorAll('input:checked'), function (i) { return i.value; })); };
  (d.querySelector('input:checked') || d.querySelector('input,button')).focus({ preventScroll: true });
}
function cerrarMenuX() { if ($('menuX')) $('menuX').remove(); }
document.addEventListener('pointerdown', function (e) { if ($('menuX') && !e.target.closest('#menuX,[data-col]')) cerrarMenuX(); });
document.addEventListener('keydown', function (e) { var a = $('menuX'); if (a && e.key === 'Escape') { var k = a.dataset.k, b; cerrarMenuX(); if ($('listaX') && (b = $('listaX').querySelector('[data-col="' + k + '"]'))) b.focus(); } });
window.addEventListener('hashchange', cerrarMenuX); window.addEventListener('resize', cerrarMenuX);
function estadoX(f) {
  return f.estado === 'egr' ? '<span class="pill">Egresado ' + dm(f.fPjn) + '</span>' : f.estado === 'mesa' ? '<span class="pill good">Pase a Mesa ' + dm(f.fPase) + '</span>' :
    f.estado === 'obs' ? '<span class="pill warn">Observado' + (f.destino ? ' · ' + esc(f.destino) : '') + '</span>' : f.estado === 'firma' ? '<span class="pill info">A la firma · ' + esc(f.destino) + '</span>' : '<span class="pill ' + (f.fFirma ? 'warn">Sin destino' : 'crit">Sin despachar') + '</span>';
}
function linkPJN(f) {
  if (!f.p) return '';
  var j = f.juz.trim(), c = /^\d+$/.test(j) ? 1 : /^t\s*\d+$/i.test(j) ? 7 : /com|^c\s*\d+$/i.test(j) ? 10 : /^cc\s*\d+$/i.test(j) ? 9 : 0; // Civil, Trabajo, Comercial o Criminal y Correccional, igual que en Despacho
  return '<a class="pjn-x" href="https://scw-beta.pjn.gov.ar/consulta?t=0' + (c ? '&amp;c=' + c : '') + '&amp;n=' + f.p.num + '&amp;a=' + f.p.anio + '" target="_blank" rel="noopener noreferrer" title="Abrir en el PJN" aria-label="Abrir ' + esc(f.nro) + ' en el PJN">' + icono('pjn') + '</a>';
}
function listaX() {
  var l = filtradosX(), n = {}, c = colX(x.orden.k) || COLS_X[0], hay = COLS_X.filter(function (y) { return (x.cols[y.k] || []).length; });
  l.forEach(function (f) { n[f.estado] = (n[f.estado] || 0) + 1; }); n[''] = l.length;
  $('chipsX').innerHTML = ESTADOS_X.map(function (e) { return '<button type="button" data-e="' + e[0] + '" aria-pressed="' + (e[0] === x.estado) + '">' + e[1] + ' <span>' + (n[e[0]] || 0).toLocaleString('es-AR') + '</span></button>'; }).join('');
  $('limpiarX').hidden = !hay.length && !x.estado; $('juzX').value = (x.cols.juz || []).length === 1 ? x.cols.juz[0] : '';
  if (x.estado) l = l.filter(function (f) { return f.estado === x.estado; });
  if (c.k !== 'ing' || x.orden.d > 0) { // las vacías, siempre al final
    var v = l.map(function (f, i) { var o = c.o(f); return { f: f, o: o === null || o === '' ? null : o, i: i }; });
    v.sort(function (a, b) { return a.o === b.o ? a.i - b.i : a.o === null ? 1 : b.o === null ? -1 : (a.o < b.o ? -1 : 1) * x.orden.d; }); l = v.map(function (y) { return y.f; });
  }
  totalX = l.length;
  function cel(k, v, clase, f, i) { return '<td class="p-' + k + (clase ? ' ' + clase : '') + '">' + (v || (f && f.textos[i] ? '<span class="txt-x" title="' + esc('La planilla dice "' + f.textos[i] + '" en lugar de una fecha') + '">' + esc(f.textos[i]) + '</span>' : '')) + '</td>'; }
  $('listaX').innerHTML = '<div class="caja-x plan-x"><table class="reg-x"><thead><tr><th class="x-pjn"></th>' + COLS_X.map(function (y) {
    var on = (x.cols[y.k] || []).length, or = x.orden.k === y.k;
    return '<th class="p-' + y.k + (on ? ' con' : '') + '"' + (or ? ' aria-sort="' + (x.orden.d > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" data-col="' + y.k + '" title="Ordenar' + (y.v ? ' y filtrar' : '') + '">' + y.t + '<i>' + (or ? (x.orden.d > 0 ? '↑' : '↓') : '') + (on ? '●' : '▾') + '</i></button></th>';
  }).join('') + '<th class="x-est">Estado</th></tr></thead><tbody>' + l.slice(0, x.limite).map(function (f) {
    var g = datosX.grupos[f.clave];
    return '<tr data-i="' + f.i + '"><td class="x-pjn">' + linkPJN(f) + '</td>' + cel('ing', fechaX(f.fIng)) + cel('juz x-juz', esc(f.juz)) + '<td class="p-nro x-nro"><button type="button" class="abrir-x" title="' + (datosX.editar ? 'Editar' : 'Ver') + ' este registro">' + (esc(f.nro) || 'sin número') + '</button>' +
      (f.nro ? '<button type="button" class="copiar-x" data-c="' + esc(f.nro.replace(/\s+/g, '')) + '" title="Copiar el número" aria-label="Copiar ' + esc(f.nro) + '">' + icono('copiar') + '</button>' : '') + '</td><td class="p-car x-car" title="' + esc(f.car) + '"><div class="cc"><span>' + esc(f.car) + '</span>' + (g.length > 1 ? ' <button type="button" class="pill veces" data-rec title="Ver el recorrido de los ' + g.length + '">' + g.length + ' ingresos</button>' : '') + '</div></td>' +
      cel('des x-des', esc(f.desp)) + cel('ven x-ven', fechaX(f.fVence), f.vencido ? 'mal' : f.porVencer ? 'cerca' : '', f, 5) + cel('fir', fechaX(f.fFirma), '', f, 6) + cel('dst', esc(f.destino)) + cel('pas', f.pase === -1 ? 'Observado' : fechaX(f.fPase), f.pase === -1 && f.pjn === null ? 'obs' : '', f, 8) + cel('pjn', fechaX(f.fPjn), f.pjn !== null ? 'bien' : '', f, 9) + '<td class="x-est">' + estadoX(f) + '</td></tr>';
  }).join('') + (l.length ? '' : '<tr class="nada-x"><td class="x-pjn"></td><td colspan="10"><div class="vacio"><b>No hay expedientes con esa búsqueda</b><p>Probá con el número sin el año, con un apellido, o quitá los filtros.</p></div></td></tr>') + '</tbody></table></div>' + (l.length > x.limite ? '<button type="button" class="btn" id="masX">Mostrar más (' + (l.length - x.limite).toLocaleString('es-AR') + ' restantes)</button>' : '');
}
/* ----- Recorrido: los cuatro pasos de cada ingreso, con quién y cuánto tardó. La planilla guarda solo la última fecha de cada paso. ----- */
function dias(n) { return n === 1 ? '1 día' : n + ' días'; }
function haceX(n) { n = datosX.nHoy - n; return n === 0 ? 'hoy' : n === 1 ? 'ayer' : 'hace ' + n + ' días'; }
function cortaX(f) { return dm(f) + (f.slice(0, 4) === datosX.hoy.slice(0, 4) ? '' : '/' + f.slice(0, 4)); }
function pasosX(f) {
  var fin = f.pjn !== null, obs = f.estado === 'obs', paso = f.pase !== null && f.pase !== -1, l = [], previo = f.ing;
  function tardo(n) { if (n === null) return ''; var d = n - previo; previo = n; return d < 0 ? '' : d === 0 ? 'el mismo día' : dias(d) + ' después'; }
  l.push({ t: 'Ingresó', f: cortaX(f.fIng), s: f.desp ? 'Despacha ' + f.desp : 'Sin despachante', e: 'hecho' });
  l.push(f.firma !== null ? { t: 'A la firma', f: cortaX(f.fFirma), s: [f.destino || (fin ? '' : 'Falta el destino'), tardo(f.firma)].filter(Boolean).join(' · '), e: 'hecho' } : { t: 'A la firma', f: f.textos[6] || '', s: fin || paso ? 'Sin fecha' : '', e: fin || paso ? 'salto' : 'falta' });
  l.push(obs ? { t: 'Observado', f: '', s: 'Volvió a ' + (f.desp || 'despacho') + ' para corregir', e: 'vuelve' } : paso ? { t: 'Firmado', f: f.fPase ? cortaX(f.fPase) : f.textos[8] || '', s: f.pase >= 0 ? tardo(f.pase) : 'Sin fecha', e: 'hecho' } : { t: 'Firmado', f: '', s: fin ? 'Sin fecha' : '', e: fin ? 'salto' : 'falta' });
  l.push(fin ? { t: 'PJN', f: cortaX(f.fPjn), s: tardo(f.pjn), e: 'hecho' } : { t: 'PJN', f: f.textos[9] || '', s: '', e: 'falta' });
  if (!fin && !obs) { // dónde está ahora: el último paso cumplido
    var n = paso ? 2 : f.firma !== null ? 1 : 0, desde = [f.ing, f.firma, f.pase >= 0 ? f.pase : null][n]; l[n].e = 'aca'; if (desde !== null && desde <= datosX.nHoy) l[n].h = haceX(desde);
  }
  return '<ol class="pasos-x">' + l.map(function (p) { return '<li class="' + p.e + '"><b>' + p.t + (p.f ? ' <span>' + esc(p.f) + '</span>' : '') + '</b>' + (p.s ? '<small>' + esc(p.s) + '</small>' : '') + (p.h ? '<small class="h">' + p.h + '</small>' : '') + '</li>'; }).join('') + '</ol>';
}
/** Todas las vistas del expediente, la más nueva arriba. Con más de tres, las anteriores se piden. */
var NO_EDITA_X = 'Para editar el registro hace falta el permiso «Ver y editar» en Mesa de Entradas.';
function recorridosX(g) {
  var si = window.panelPuedeEditar();
  return '<div class="rec">' + (g.length > 1 ? '<b class="rec-t">' + g.length + ' ingresos de ' + esc(g[0].nro) + '</b>' : '') + g.map(function (y, i) {
    return '<div class="vista-x' + (i >= 3 ? ' mas' : '') + '">' + (g.length > 1 ? '<div class="vista-c"><span class="rec-est">' + estadoX(y) + '</span><span class="gris">Jdo. ' + esc(y.juz) + (y.fVence && y.pjn === null ? ' · Vence ' + cortaX(y.fVence) : '') + '</span></div>' : '') + pasosX(y) + '<button type="button" class="edi-c" data-edi="' + y.i + '"' + (si ? '' : ' aria-disabled="true"') + ' title="' + (si ? 'Editar este registro' : NO_EDITA_X) + '" aria-label="Editar el ingreso del ' + cortaX(y.fIng) + '">' + icono('lapiz') + '</button></div>';
  }).join('') + (g.length > 3 ? '<button type="button" class="lnk" data-vistas>Ver los ' + (g.length - 3) + ' anteriores</button>' : '') + '</div>';
}
/** Lleva un expediente a la Consulta, con todas sus vistas. */
function verRecorrido(f) {
  cerrarCapa(); x.buscarC = f.nro.replace(/\s+/g, '') || f.car.split(/\s+/).slice(0, 3).join(' '); x.abiertoC = f.clave;
  if (m.solapa === 'consulta' && $('buscarC')) { $('buscarC').value = x.buscarC; listaC(); } else { m.solapa = 'consulta'; mesa(); }
  $('cuerpo').scrollTop = 0; var h = $('listaC').querySelector('h2'); if (h) h.focus();
}
/* ----- Consulta: alguien llama o viene a preguntar por un expediente. Se escribe el número o el apellido y se lee la respuesta. ----- */
var TOPE_C = 30;
function deX(d) { return /^dra\.?$/i.test(d) ? 'la Dra.' : d; }
/** Dónde está un ingreso, en palabras. */
function fraseX(f) {
  var q = f.desp || 'el despachante', plazo = f.pjn !== null || f.vence === null ? '' : f.vencido ? ' Venció el ' + cortaX(f.fVence) + '.' : f.vence === datosX.nHoy ? ' Vence hoy.' : ' Vence el ' + cortaX(f.fVence) + '.';
  if (f.estado === 'egr') return 'Salió al PJN el ' + cortaX(f.fPjn) + '.';
  if (f.estado === 'mesa') return 'Ya está firmado' + (f.fPase ? ' desde el ' + cortaX(f.fPase) : '') + ' y falta subirlo al PJN.' + (f.desp ? ' Lo despachó ' + f.desp + '.' : '') + plazo;
  if (f.estado === 'obs') return 'Lo tiene ' + q + ' para corregir' + (f.destino ? ': lo observó ' + deX(f.destino) : '') + '.' + plazo;
  if (f.estado === 'firma') return 'Está a la firma de ' + deX(f.destino) + ' desde el ' + cortaX(f.fFirma) + ' (' + haceX(f.firma) + ').' + (f.desp ? ' Lo despachó ' + f.desp + '.' : '') + plazo;
  return (f.desp ? 'Lo tiene ' + f.desp + (f.fFirma ? ': falta indicar quién lo firma.' : ' para despachar.') : 'Todavía no tiene despachante.') + plazo;
}
/** La respuesta por el expediente entero: lo que sigue pendiente o, si no queda nada, lo último que salió. */
function respuestaX(g) {
  var p = g.filter(function (f) { return f.pjn === null; });
  if (!p.length) return 'No tiene nada pendiente. Ingresó el ' + cortaX(g[0].fIng) + '. ' + fraseX(g[0]);
  if (p.length === 1) return 'Ingresó el ' + cortaX(p[0].fIng) + '. ' + fraseX(p[0]);
  return 'Tiene ' + p.length + ' vistas pendientes. La última ingresó el ' + cortaX(p[0].fIng) + '. ' + fraseX(p[0]);
}
function dibujarC() {
  $('cuerpo').innerHTML = '<div class="pag-x pag-c">' + solapasM() + '<div class="busca-c"><input type="search" id="buscarC" placeholder="Número o apellido" aria-label="Buscar un expediente por número o apellido" autocomplete="off" value="' + esc(x.buscarC) + '"><span class="act-c"><span class="gris chico" id="datosC"></span><button type="button" class="btn mini act" id="actC">' + ACTUALIZAR + '</button></span></div><div id="listaC" aria-live="polite"></div><p class="gris chico" id="notaC">Busca en todos los expedientes de la Defensoría.</p></div>';
  clicsSolapasM(); cabeceraC(); listaC();
  $('actC').onclick = function () { actualizando($('actC'), true); leidaAudX = 0; pedirX(); };
  var espera; $('buscarC').oninput = function () { var v = this.value; clearTimeout(espera); espera = setTimeout(function () { x.buscarC = v; x.abiertoC = ''; if ($('listaC')) listaC(); }, 150); };
  $('listaC').onclick = function (e) {
    if (clicComunX(e)) return;
    var edi = e.target.closest('[data-edi]'); if (edi) { if (edi.getAttribute('aria-disabled')) avisar(NO_EDITA_X); else editarX(datosX.filas.filter(function (y) { return y.i === +edi.dataset.edi; })[0], edi); return; }
    var fic = e.target.closest('[data-fic]'); if (fic) { abrirArchivo('abrirFichaAud', fic.dataset.fic, fic.dataset.arch, 'Ficha', fic); return; }
    var rel = e.target.closest('[data-rel]'); if (rel) { verRecorrido(datosX.grupos[rel.dataset.rel][0]); return; }
    var b = e.target.closest('[data-g]'); if (b) { x.abiertoC = b.dataset.g; listaC(); $('cuerpo').scrollTop = 0; $('listaC').querySelector('h2').focus(); }
    if (e.target.closest('#volverC')) { var k = x.abiertoC, r; x.abiertoC = ''; listaC(); if (r = [].filter.call($('listaC').querySelectorAll('[data-g]'), function (y) { return y.dataset.g === k; })[0]) r.focus(); }
  };
  if (matchMedia('(hover:hover)').matches) { $('buscarC').focus(); $('buscarC').select(); }
}
function cabeceraC() { $('datosC').textContent = datosX ? 'Datos al ' + dm(datosX.hoy) + ' ' + datosX.hora : ''; actualizando($('actC'), !datosX); }
/* La columna de al lado: números, cuándo entró, audiencias y relacionados. Nada por persona: la ve toda la oficina. */
var audX = null, leidaAudX = 0;
function pedirAudX() {
  if (Date.now() - leidaAudX < 600000) return; leidaAudX = Date.now();
  pedir('audienciasExptes').then(function (r) {
    audX = {}; r.filas.forEach(function (f) { var p = partesNro(f[0]), k = p && p.num + '/' + p.anio; if (k) (audX[k] = audX[k] || []).push({ dia: f[1], hora: f[2], mod: f[3], va: f[4], id: f[5], ficha: f[6], archivos: (f[7] || []).map(function (y, i) { return { nombre: y[0], enlace: y[1], n: i }; }), paso: f[8], res: f[9] }); });
    pintarAudX();
  }).catch(function (e) { leidaAudX = 0; if (e.reingresar) return; var z = $('audC'); if (z && !audX) z.innerHTML = '<p class="gris">No se pudieron leer. Volvé a buscarlo.</p>'; });
}
function pintarAudX() {
  var z = $('audC'), l; if (!z || !audX) return;
  l = (audX[z.dataset.k] || []).slice().sort(function (a, b) { return a.dia + a.hora < b.dia + b.hora ? 1 : -1; });
  var prox = l.filter(function (a) { return a.dia >= datosX.hoy; }).reverse(), ya = l.filter(function (a) { return a.dia < datosX.hoy; });
  z.innerHTML = l.length ? '<ul>' + prox.concat(ya).slice(0, 5).map(function (a) {
    var fut = a.dia >= datosX.hoy && !a.paso; return '<li' + (fut ? ' class="prox"' : '') + '><b>' + (a.dia === datosX.hoy ? 'Hoy' : cortaX(a.dia)) + (a.hora ? ' ' + esc(a.hora) : '') + '</b> <span class="t-au">' + esc([a.mod, a.va === 'NO' ? 'No se asiste' : a.va ? (fut ? 'Va ' : 'Fue ') + a.va : fut ? 'Sin asignar' : ''].filter(Boolean).join(' · ')) + '</span>' + fichasX(a, fut) + (a.paso ? '<p class="res-x">' + pasoA(a.paso) + (a.res ? ' ' + esc(a.res) : '') + '</p>' : '') + '</li>';
  }).join('') + '</ul>' + (l.length > 5 ? '<p class="gris chico">Y ' + (l.length - 5) + ' anteriores.</p>' : '') : '<p class="gris">No tiene audiencias cargadas.</p>';
}
/** Las fichas de una audiencia: se abren por el servidor, así no hace falta tener permiso en Drive. */
function fichasX(a, fut) {
  var l = rotulosA(a.archivos).map(function (o) {
    var n = /^Ver/.test(o.t) ? '' : '<small>' + o.t.replace(/\D+/g, '') + '</small>', at = ' class="fic" title="' + o.t + ': ' + esc(o.x.nombre) + '" aria-label="' + o.t + '"', t = icono('adjunto') + n; // el número distingue los anexos
    return o.x.enlace ? '<a' + at + ' target="_blank" rel="noopener" href="' + esc(/^https:\/\//.test(o.x.enlace) ? o.x.enlace : '#') + '">' + t + '</a>' : '<button type="button"' + at + ' data-fic="' + esc(a.id + ':' + o.x.n) + '" data-arch="' + esc(o.x.nombre) + '">' + t + '</button>'; }).join('') || (fut && a.ficha === 'Pendiente' ? '<span class="pill crit">Ficha pendiente</span>' : '');
  return l && '<div class="fic-x">' + l + '</div>';
}
function partesX(car) { return norm(car).replace(/\s+s\s*\/.*$/, '').replace(/[^a-z0-9ñ]+/g, ' ').trim(); }
function relacionadosX(g) {
  var f = g[0], q = partesX(f.car), l = [], ya = {}; ya[f.clave] = 1;
  datosX.filas.forEach(function (y) {
    if (ya[y.clave]) return; var inc = f.p && y.p && y.p.num === f.p.num && y.p.anio === f.p.anio;
    if (inc || q.length > 7 && partesX(y.car) === q) { ya[y.clave] = 1; l.push({ f: datosX.grupos[y.clave][0], inc: inc }); }
  });
  return l.sort(function (a, b) { return !!b.inc - !!a.inc; });
}
function medianaX(l) { l = l.slice().sort(function (a, b) { return a - b; }); var n = l.length; return n ? Math.round((l[(n - 1) >> 1] + l[n >> 1]) / 2) : null; }
function tardanzasX(l) { return l.filter(function (y) { return y.pjn !== null && y.pjn >= y.ing; }).map(function (y) { return y.pjn - y.ing; }); }
function ladoC(g) {
  var f = g[0], sal = tardanzasX(g), med = medianaX(sal), pend = g.filter(function (y) { return y.pjn === null; }), ult = g.filter(function (y) { return y.pjn !== null; }).sort(function (a, b) { return b.pjn - a.pjn; })[0], k = f.p ? f.p.num + '/' + f.p.anio : '', rel = relacionadosX(g);
  if (datosX.enSalir === undefined) datosX.enSalir = medianaX(tardanzasX(datosX.filas.filter(function (y) { return y.pjn !== null && y.pjn > datosX.nHoy - 60; })));
  function tarda(n) { return n === 0 ? 'el mismo día' : dias(n); }
  setTimeout(function () { pintarAudX(); pedirAudX(); }, 0);
  return '<section><h3>En números</h3><dl class="num-c"><div><dt>Vistas en el semestre</dt><dd>' + g.length + '</dd></div>' + (sal.length > 1 ? '<div><dt>Suele salir en</dt><dd>' + tarda(med) + '</dd></div>' : '') + (ult ? '<div><dt>Última salida al PJN</dt><dd>' + cortaX(ult.fPjn) + '</dd></div>' : '') + (datosX.enSalir !== null ? '<div><dt>En la oficina, lo habitual</dt><dd>' + tarda(datosX.enSalir) + '</dd></div>' : '') + '</dl></section>' +
    '<section><h3>Cuándo entró</h3>' + lineaC(g) + '</section>' + (k ? '<section><h3 class="con-i">' + icono('audiencias') + 'Audiencias</h3><div id="audC" data-k="' + esc(k) + '"><p class="gris">Buscando…</p></div></section>' : '') +
    (rel.length ? '<section><h3>Relacionados</h3><div class="rel-c">' + rel.slice(0, 6).map(function (r) { return '<button type="button" data-rel="' + esc(r.f.clave) + '"><b>' + (esc(r.f.nro) || 'Sin número') + '</b><span>' + (r.inc ? 'Mismo expediente' : 'Misma carátula') + ' · Jdo. ' + esc(r.f.juz) + '</span></button>'; }).join('') + '</div>' + (rel.length > 6 ? '<p class="gris chico">Y ' + (rel.length - 6) + ' más.</p>' : '') + '</section>' : '');
}
/** Todas las vistas sobre el semestre: cada barra va desde que ingresó hasta que salió (o hasta hoy). */
function lineaC(g) {
  if (datosX.desde === undefined) datosX.desde = Math.min.apply(null, datosX.filas.map(function (y) { return y.ing; }).filter(function (n) { return n > datosX.nHoy - 210; }).concat(datosX.nHoy - 30));
  var ini = datosX.desde, largo = Math.max(1, datosX.nHoy - ini), filas = [], mes = '', base = Date.parse(datosX.hoy + 'T00:00:00Z') - datosX.nHoy * 86400000;
  function pc(n) { return Math.max(0, Math.min(100, (n - ini) / largo * 100)); }
  var barras = g.filter(function (y) { return y.pjn === null || y.pjn >= ini; }).slice().reverse().map(function (y) {
    var a = Math.max(ini, Math.min(y.ing, datosX.nHoy)), b = y.pjn === null ? datosX.nHoy : Math.max(a, y.pjn), n = 0;
    while (filas[n] !== undefined && filas[n] >= a - largo / 60) n++; filas[n] = b;
    var t = 'Ingresó ' + cortaX(y.fIng) + (y.pjn === null ? ', pendiente' : ', salió ' + cortaX(y.fPjn));
    return '<i class="' + (y.pjn === null ? 'pend' : '') + '" style="left:min(' + pc(a).toFixed(1) + '%,100% - 7px);width:max(7px,' + (pc(b) - pc(a)).toFixed(1) + '%);top:' + n * 14 + 'px" title="' + esc(t) + '"></i>';
  }).join('');
  for (var n = ini, u = -9; n <= datosX.nHoy; n++) { var d = new Date(base + n * 86400000); if ((d.getUTCDate() === 1 || n === ini) && pc(n) - u > 9 && pc(n) < 95) { u = pc(n); mes += '<span style="left:' + u.toFixed(1) + '%">' + MESES_X[d.getUTCMonth()] + '</span>'; } }
  var hayPend = g.some(function (y) { return y.pjn === null; }), hayFin = g.some(function (y) { return y.pjn !== null; });
  return '<div class="lin-c" role="img" aria-label="' + g.length + (g.length === 1 ? ' vista' : ' vistas') + ' desde ' + MESES_X[new Date(base + ini * 86400000).getUTCMonth()] + '"><div class="b" style="height:' + (filas.length * 14 - 4) + 'px">' + barras + '</div><div class="m">' + mes + '</div></div><p class="gris chico ley-c">' + (hayFin ? '<i></i>Del ingreso a la salida ' : '') + (hayPend ? '<i class="pend"></i>Pendiente' : '') + '</p>';
}
function listaC() {
  var q = x.buscarC.trim(), z = $('listaC'), solo = /^0*(\d+)$/.exec(q), g = [], ya = {};
  if (q.replace(/[^0-9a-zñáéíóúü]/gi, '').length < 2) { z.innerHTML = '<p class="guia-c gris">Escribí el número (1234/2026, o solo 1234) o el apellido, y te digo dónde está.</p>'; return; }
  if (!datosX) { z.innerHTML = '<p class="guia-c gris">Buscando…</p>'; return; }
  datosX.filas.filter(buscadorX(q, 'quien')).forEach(function (f) { if (!ya[f.clave]) { ya[f.clave] = 1; g.push(datosX.grupos[f.clave]); } });
  if (solo) g = g.filter(function (y) { return y[0].p && y[0].p.num === solo[1]; }).concat(g.filter(function (y) { return !y[0].p || y[0].p.num !== solo[1]; })); // primero el número exacto
  var a = g.length === 1 ? g[0] : g.filter(function (y) { return y[0].clave === x.abiertoC; })[0];
  if (!g.length) { z.innerHTML = '<div class="vacio"><b>No encontré ese expediente</b><p>Probá con el número sin el año, o con otro apellido de la carátula. Si ingresó hoy, puede no estar cargado todavía.</p></div>'; return; }
  if (a) {
    var f = a[0];
    z.innerHTML = (g.length > 1 ? '<button type="button" class="lnk" id="volverC">← Volver a los ' + g.length + ' resultados</button>' : '') + '<article class="ficha-c"><header><h2 tabindex="-1">' + (esc(f.nro) || 'Sin número') + (f.nro ? '<button type="button" class="copiar-x" data-c="' + esc(f.nro.replace(/\s+/g, '')) + '" title="Copiar el número" aria-label="Copiar ' + esc(f.nro) + '">' + icono('copiar') + '</button>' : '') + '</h2><span class="gris">Juzgado ' + esc(f.juz) + '</span>' +
      linkPJN(f).replace('class="pjn-x"', 'class="btn pjn-c"').replace('</a>', 'Abrir en el PJN</a>') + '</header><p class="car-c">' + esc(f.car) + '</p><p class="resp-c">' + esc(respuestaX(a)) + '</p>' + '<div class="cols-c">' + recorridosX(a) + '<aside class="lado-c">' + ladoC(a) + '</aside></div></article>';
    return;
  }
  z.innerHTML = '<p class="gris cuenta-c">' + g.length.toLocaleString('es-AR') + ' expedientes' + (g.length > TOPE_C ? '. Van los primeros ' + TOPE_C + ': agregá otro apellido o el número.' : '. Tocá el que buscás.') + '</p><div class="res-c">' + g.slice(0, TOPE_C).map(function (y) {
    var f = y[0], p = y.filter(function (v) { return v.pjn === null; })[0] || f;
    return '<button type="button" data-g="' + esc(f.clave) + '"><b>' + (esc(f.nro) || 'Sin número') + '</b><span class="gris">Jdo. ' + esc(f.juz) + '</span><span class="c">' + esc(f.car) + '</span>' + estadoX(p) + '</button>';
  }).join('') + '</div>';
}
/* ===== Para subir: los firmados sin fecha en PJN, primero los que vencen antes. "Subido" pone la fecha del día. Es la misma lista que cada despachante tiene en Despacho. ===== */
var subiendo = false;
function grupoS(ver) {
  var todos = nivelSubir() === 'Ver y editar' && datosX.todos; // si no, solo lo propio
  return datosX.filas.filter(function (f) { return !todos && !f.subir && !f.desubir ? false : ver === 'subir' ? f.estado === 'mesa' : f.fPjn === datosX.hoy; }).sort(function (a, b) { return (a.vence === null ? 1e9 : a.vence) - (b.vence === null ? 1e9 : b.vence) || a.ing - b.ing || a.i - b.i; });
}
/** La lista a la vista manda sobre lo último que se leyó para la alerta. */
function contarS() { if (!nivelSubir()) return; pantallaS = Date.now(); leidoD.mesa = { subir: grupoS('subir').length }; avisos(); }
function dibujarS() {
  $('cuerpo').innerHTML = '<div class="pag-x">' + solapasM() + '<div class="barra-x"><input type="search" id="buscarS" placeholder="Buscar por número, carátula o despachante" aria-label="Buscar expediente" autocomplete="off" value="' + esc(x.buscarS) + '">' +
    '<select id="juzS" aria-label="Juzgado"></select><span class="der gris chico" id="datosS"></span><button type="button" class="btn mini act" id="actS">' + ACTUALIZAR + '</button></div><div class="chips-x" id="chipsS" role="group" aria-label="Mostrar"></div><div id="listaS"></div></div>';
  clicsSolapasM(); cabeceraS(); listaS();
  $('buscarS').oninput = function () { x.buscarS = this.value; listaS(); };
  $('juzS').onchange = function () { x.juzS = this.value; listaS(); };
  $('actS').onclick = function () { actualizando($('actS'), true); pedirX(); };
  $('chipsS').onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; x.verS = b.dataset.v; listaS(); $('chipsS').querySelector('[aria-pressed="true"]').focus(); };
  $('listaS').onclick = function (e) {
    var c = e.target.closest('[data-c]'), b = e.target.closest('[data-s]');
    if (c) copiarA(c.dataset.c, 'Número copiado');
    if (b) { var f = datosX.filas.filter(function (y) { return String(y.i) === b.dataset.s; })[0]; if (f) marcarS(f, !!f.desubir); }
  };
}
function cabeceraS() {
  var juz = {}; grupoS(x.verS).forEach(function (f) { juz[f.juz] = 1; }); if (x.juzS) juz[x.juzS] = 1;
  $('juzS').innerHTML = '<option value="">Juzgado: todos</option>' + datosX.juz.filter(function (j) { return juz[j]; }).map(function (j) { return '<option value="' + esc(j) + '"' + (j === x.juzS ? ' selected' : '') + '>Jdo. ' + esc(j) + '</option>'; }).join('');
  $('datosS').textContent = (datosX.todos && nivelSubir() === 'Ver y editar' ? '' : 'Los que despachás vos. ') + 'Datos al ' + dm(datosX.hoy) + ' ' + datosX.hora;
  actualizando($('actS'), false);
}
function listaS() {
  var va = buscadorX(x.buscarS), sub = x.verS === 'subir', l, puede;
  function pasa(f) { return (!x.juzS || f.juz === x.juzS) && va(f); }
  function fecha(f) { return f ? dm(f) + '/' + f.slice(0, 4) : '–'; }
  $('chipsS').innerHTML = [['subir', 'Para subir'], ['subidos', 'Subidos hoy']].map(function (e) { return '<button type="button" data-v="' + e[0] + '" aria-pressed="' + (e[0] === x.verS) + '">' + e[1] + ' <span>' + grupoS(e[0]).filter(pasa).length + '</span></button>'; }).join('');
  l = grupoS(x.verS).filter(pasa); puede = l.some(function (f) { return f.subir || f.desubir; });
  if (!l.length) { $('listaS').innerHTML = '<div class="vacio"><b>' + (x.buscarS.trim() || x.juzS ? 'No hay expedientes con esa búsqueda' : sub ? 'No queda nada para subir' : 'Hoy no se subió ninguno') + '</b></div>'; return; }
  $('listaS').innerHTML = '<div class="caja-x"><table class="reg-x reg-s"><thead><tr><th></th><th>Juz.</th><th>Nro.</th><th>Carátula</th><th>Despacha</th><th>Vence</th><th>Pase a Mesa</th>' + (puede ? '<th class="s-bot"></th>' : '') + '</tr></thead><tbody>' + l.map(function (f) {
    return '<tr data-i="' + f.i + '"><td class="x-pjn">' + linkPJN(f) + '</td><td class="x-juz">' + esc(f.juz) + '</td><td class="x-nro"><b>' + (esc(f.nro) || 'sin número') + '</b>' +
      (f.nro ? '<button type="button" class="copiar-x" data-c="' + esc(f.nro.replace(/\s+/g, '')) + '" title="Copiar el número" aria-label="Copiar ' + esc(f.nro) + '">' + icono('copiar') + '</button>' : '') + '</td><td class="x-car">' + esc(f.car) + '</td><td class="x-des">' + esc(f.desp) + '</td>' +
      '<td class="x-ven' + (f.vencido ? ' mal' : '') + '">' + fecha(f.fVence) + '</td><td class="x-est"><span class="pill ' + (f.fPase ? 'good">' + dm(f.fPase) : 'warn" title="Dice esto en Pase a Mesa, en lugar de la fecha">' + esc(f.nota || 'sin fecha')) + (f.destino ? ' · ' + esc(f.destino) : '') + '</span></td>' +
      (puede ? '<td class="s-bot">' + (f.subir ? '<button type="button" class="btn mini sube" data-s="' + f.i + '" title="Ya está en el PJN: poner la fecha de hoy" aria-label="Marcar subido ' + esc(f.nro) + '">Subido</button>' : f.desubir ? '<button type="button" class="btn mini" data-s="' + f.i + '" title="Vaciar la fecha de PJN" aria-label="Deshacer ' + esc(f.nro) + '">Deshacer</button>' : '') + '</td>' : '') + '</tr>';
  }).join('') + '</tbody></table></div>';
}
function marcarS(f, des) {
  if (subiendo) return; subiendo = true;
  var y = des ? { fila: f.fila, clave: f.desubir[0], deshacer: f.desubir[1] } : { fila: f.fila, clave: f.subir }, tr = $('listaS') && $('listaS').querySelector('tr[data-i="' + f.i + '"]'); if (tr) tr.classList.add('ab');
  marcada(function () { tocado = tr && tr.querySelector('[data-s]'); return pedir('subir', y, (des ? 'Deshaciendo' : 'Guardando subido') + ': ' + f.nro + '…'); }).then(function (r) {
    subiendo = false; if (!perfil) return;
    f.fila = r.fila; f.subir = des ? r.clave : undefined; f.desubir = des ? undefined : [r.clave, r.deshacer]; f.fPjn = des ? '' : r.hoy; f.estado = des ? 'mesa' : 'egr';
    f.pjn = des ? null : Math.round((Date.parse(r.hoy) - Date.parse(f.fIng)) / 86400000) + f.ing; f.vencido = f.pjn === null && f.fVence !== '' && f.fVence < datosX.hoy;
    contarS(); if ($('listaS')) { cabeceraS(); listaS(); }
    if (des) avisar(f.nro + ' volvió a Para subir.'); else avisarCon(f.nro + ' subido. PJN: ' + dm(r.hoy) + '.', 'Deshacer', function () { marcarS(f, true); });
  }).catch(function (e) { subiendo = false; if (e.reingresar) return; avisar(e.message); if ($('listaS')) listaS(); if (e.conflicto) pedirX(true); });
}
/* Botón flotante de Planilla: baja al final del listado y, estando abajo, vuelve arriba. Igual que en Despacho y en Firma y visado. */
var TOPE_X = 1000; // con más que esto no se dibuja todo de una vez: baja hasta "Mostrar más"
(function () {
  var b = document.createElement('button'), m = $('cuerpo'); b.type = 'button'; b.id = 'alFinalX'; b.className = 'al-final'; b.hidden = true;
  b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12M6 11l6 6 6-6M6 21h12"/></svg>';
  document.body.appendChild(b);
  function ver() {
    var alto = m.scrollHeight - m.clientHeight; b.hidden = !m.querySelector('.reg-x') || alto < 200; if (b.hidden) return;
    var fin = m.scrollTop >= alto - 4, r = m.getBoundingClientRect(), t = fin ? 'Volver arriba' : 'Ir al final del listado';
    b.classList.toggle('sube', fin); b.title = t; b.setAttribute('aria-label', t); b.style.bottom = (innerHeight - r.bottom + 18) + 'px'; b.style.right = (innerWidth - r.left - m.clientWidth + 18) + 'px';
  }
  b.onclick = function () {
    var como = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
    if (b.classList.contains('sube')) { m.scrollTo({ top: 0, behavior: como }); return; }
    if ($('masX') && totalX <= TOPE_X) { x.limite = totalX; listaX(); }
    m.scrollTo({ top: m.scrollHeight, behavior: como });
  };
  m.addEventListener('scroll', ver, { passive: true }); window.addEventListener('resize', ver); new MutationObserver(ver).observe(m, { childList: true, subtree: true });
})();
/** Editar un registro. Primero se trae como está ahora en la planilla; antes de guardar se muestra qué cambia. */
var CAMPOS_X = ['Ingreso', 'Juzgado', 'Número', 'Carátula', 'Despacha', 'Vence', 'A firmar', 'Destino', 'Pase a Mesa', 'PJN'];
var abriendoX = false;
function editarX(f, renglon) {
  if (abriendoX) return; abriendoX = true; renglon.classList.add('ab');
  pedir('expediente', { fila: f.fila, ingreso: f.fIng, juz: f.juz, nro: f.nro }).then(function (d) { if (enExpedientes()) formularioX(d, m.solapa === 'consulta' ? null : f); }).catch(function (e) { if (!e.reingresar) avisar(e.message); }).then(function () { abriendoX = false; renglon.classList.remove('ab'); });
}
/** Despacho: ¿puede editar registros? Lo dice el permiso de Mesa de Entradas. */
window.panelPuedeEditar = function () { var n = permiso('mesa'); return !!n && n.nivel === 'Ver y editar'; };
/** El mismo formulario, abierto desde Despacho. x: { fila, ingreso, juz, nro }; al guardar o deshacer, el marco vuelve a leer la planilla. */
window.panelEditar = function (x, releer) {
  if (abriendoX) return Promise.resolve(); abriendoX = true;
  var marco = $('cuerpo').querySelector('iframe');
  return pedir('expediente', x).then(function (d) {
    abriendoX = false; if (!perfil || !marco.isConnected) return;
    formularioX(d, null, function () { datosD = {}; leidaX = pedidoD = 0; vigilarFirma(); if (marco.isConnected) releer(); });
  }, function (e) { abriendoX = false; throw e; });
};
/** El enlace que llevan las dos ventanas de un registro. */
function enlaceRec(f) { var n = datosX.grupos[f.clave].length; return '<p class="ancho" style="margin:0"><button type="button" class="lnk" id="recX">Ver recorrido' + (n > 1 ? ' (' + n + ' ingresos)' : '') + '</button></p>'; }
/** Con "Ver todo": el registro completo, sin poder cambiarlo. */
function mirarX(f) {
  var v = [fechaX(f.fIng), f.juz, f.nro, f.car, f.desp, fechaX(f.fVence) || f.textos[5], fechaX(f.fFirma) || f.textos[6], f.destino, f.pase === -1 ? 'Observado' : fechaX(f.fPase) || f.textos[8], fechaX(f.fPjn) || f.textos[9]];
  var w = ventanaM(f.nro || 'Registro', '<dl class="mira-x ancho">' + CAMPOS_X.map(function (c, i) { return '<div' + (i === 3 ? ' class="ancho"' : '') + '><dt>' + c + '</dt><dd>' + (esc(v[i] || '') || '<span class="gris">vacío</span>') + '</dd></div>'; }).join('') + '</dl>' + enlaceRec(f), 'Cerrar', function () { cerrarCapa(); });
  w.querySelector('[data-x]').remove(); $('recX').onclick = function () { verRecorrido(f); }; w.querySelector('[type=submit]').focus();
}
/** Vencimiento, como lo calcula la planilla: cinco días hábiles desde el ingreso. */
function venceX(ingreso, noLab) {
  if (!noLab || !/^20\d\d-/.test(ingreso)) return '';
  for (var d = ingreso, n = 0; n < 5;) { d = mas(d, 1); var s = new Date(d + 'T00:00:00Z').getUTCDay(); if (s && s !== 6 && noLab.indexOf(d) < 0) n++; }
  return d;
}
/** reg: el registro de la lista de Mesa; desde Despacho no hay. tras: qué hacer después de guardar o deshacer. */
function formularioX(d, reg, tras) {
  tras = tras || function () { pedirX(true); };
  var v = d.valores, otroPase = v[8] && !d.fechas[8] && v[8] !== 'Observado';
  function txt(i, ay) { return '<label class="c">' + CAMPOS_X[i] + (ay ? ' <span class="ayuda">' + ay + '</span>' : '') + '<input type="text" name="x' + i + '" autocomplete="off" value="' + esc(v[i]) + '"></label>'; }
  function fecha(i) { return '<label class="c">' + CAMPOS_X[i] + (v[i] && !d.fechas[i] ? ' <span class="ayuda">en la planilla dice "' + esc(v[i]) + '"</span>' : '') + '<input type="date" name="x' + i + '" min="2020-01-01" max="' + (i === 5 ? '2035-12-31' : hoyIso()) + '" value="' + d.fechas[i] + '"></label>'; }
  function lista(i, l, vacio) {
    if (v[i] && l.indexOf(v[i]) < 0) l = [v[i]].concat(l);
    return '<label class="c">' + CAMPOS_X[i] + '<select name="x' + i + '">' + (vacio || !v[i] ? '<option value="">' + (vacio || 'Elegí…') + '</option>' : '') + l.map(function (o) { return '<option' + (o === v[i] ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
  }
  var pase = [['', 'Sin pase'], ['fecha', 'Con fecha'], ['Observado', 'Observado']].concat(otroPase ? [['otro', 'Dice "' + v[8] + '"']] : []), hay = otroPase ? 'otro' : d.fechas[8] ? 'fecha' : v[8];
  var f = ventanaM('Editar ' + (v[2] || 'el registro'), '<div class="x-datos">' + fecha(0) + fecha(5) + txt(1) + txt(2, '/año') + '<label class="c ancho">Carátula<textarea name="x3" rows="3" maxlength="1000">' + esc(v[3]) + '</textarea></label>' + lista(4, d.despachantes) + lista(7, d.destinos, 'Sin destino') + fecha(6) + fecha(9) +
    '<label class="c">Pase a Mesa<select name="pase">' + pase.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === hay ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label><label class="c" id="fechaPase">Fecha del pase<input type="date" name="x8" min="2020-01-01" max="' + hoyIso() + '" value="' + d.fechas[8] + '"></label>' +
    (reg ? enlaceRec(reg) : '') + (d.deshacer ? '<p class="ancho" style="margin:0"><button type="button" class="lnk" id="deshacerX">' + (d.deshacer === 'nuevo' ? 'Quitar este registro (lo cargaste hoy)' : 'Deshacer lo último que cambiaste hoy acá') + '</button></p>' : '') + '</div><div class="x-resumen ancho" tabindex="-1" hidden></div>', 'Ver cambios', function () {
    err.hidden = true; if (!cambios) return revisar();
    guardar(); return '';
  });
  var cambios = null, datos = f.querySelector('.x-datos'), res = f.querySelector('.x-resumen'), ok = f.querySelector('[type=submit]'), no = f.querySelector('[data-x]'), err = f.querySelector('.err');
  function verPase() { $('fechaPase').hidden = f.pase.value !== 'fecha'; } f.pase.onchange = function () { verPase(); if (f.pase.value === 'fecha' && !f.x8.value) f.x8.value = hoyIso(); }; verPase();
  // Al corregir el ingreso, el vencimiento se recalcula solo, salvo que la persona lo haya escrito.
  var aMano = false; f.x5.oninput = function () { aMano = true; };
  f.x0.oninput = function () { if (aMano) return; f.x5.value = f.x0.value === d.fechas[0] ? d.fechas[5] : venceX(f.x0.value, d.noLaborables) || f.x5.value; };
  no.onclick = function () { if (!cambios) { cerrarCapa(); return; } cambios = null; datos.hidden = false; res.hidden = true; ok.textContent = 'Ver cambios'; no.textContent = 'Cancelar'; err.hidden = true; ok.focus(); };
  if (reg) $('recX').onclick = function () { verRecorrido(reg); };
  function dia(t) { return /^\d{4}-/.test(t) ? dm(t) + '/' + t.slice(0, 4) : t; }
  function revisar() {
    var c = {}, y = v.map(function (o, i) { return i === 8 ? d.fechas[8] || o : [0, 5, 6, 9].indexOf(i) >= 0 ? d.fechas[i] : o; }), n = y.map(function (o, i) { return i === 8 ? { fecha: f.x8.value || '?', otro: o }[f.pase.value] || f.pase.value : f.elements['x' + i].value.trim(); }), mal = '';
    n.forEach(function (o, i) { if (o !== y[i]) c[i] = o; if (f.elements['x' + i].validity.badInput) mal = CAMPOS_X[i] + ': completá la fecha.'; });
    if (mal) return mal;
    if (n[8] === '?') return 'Indicá la fecha del pase a Mesa.';
    if (!Object.keys(c).length) return 'No cambiaste nada.';
    if (!n[0]) return 'Indicá la fecha de ingreso.';
    if (c[1] !== undefined && !JUZGADO_OK.test(n[1])) return 'Usá el número del juzgado, o T73 si es laboral.';
    if (c[2] !== undefined && !/^[1-9]\d{0,5}\/(19|20)\d{2}(\/(\d+|CA\d{3}))*$/i.test(n[2])) return 'El número va como 1234/2026, sin ceros adelante. Si es un incidente, agregá /1 o /CA001.';
    if (c[3] === '') return 'Completá la carátula.';
    for (var i of [0, 6, 8, 9]) if (c[i] && /^\d/.test(c[i]) && c[i] > hoyIso()) return CAMPOS_X[i] + ': la fecha no puede ser futura.';
    var ojo = [];
    if (n[6] && n[6] < n[0]) ojo.push('"A firmar" queda antes del ingreso.');
    if (n[5] && n[5] < n[0]) ojo.push('"Vence" queda antes del ingreso.');
    var toca = c[0] === undefined ? '' : venceX(n[0], d.noLaborables);
    if (c[0] !== undefined && !toca) ojo.push('No pude calcular el vencimiento: revisalo.');
    if (toca && n[5] !== toca) ojo.push('Por la fecha de ingreso, vencería el ' + dia(toca) + '.');
    if (n[6] && !n[7]) ojo.push('Tiene fecha "A firmar" pero no destino: no le llega a nadie.');
    if (n[7] && !n[6]) ojo.push('Tiene destino pero no fecha "A firmar".');
    if (c[8] !== undefined && v[8]) ojo.push('Estás cambiando lo que marcó quien firma.');
    res.innerHTML = '<p class="gris">Se guarda en la planilla operativa:</p><dl>' + Object.keys(c).map(function (k) { return '<dt>' + CAMPOS_X[k] + '</dt><dd><s>' + esc(v[k] || 'vacío') + '</s> → <b>' + esc(dia(c[k]) || 'vacío') + '</b>' + (+k === 5 && toca && c[5] === toca ? ' <span class="gris">(calculado: cinco días hábiles)</span>' : '') + '</dd>'; }).join('') + '</dl>' + ojo.map(function (t) { return '<p class="aviso-v">' + esc(t) + '</p>'; }).join('');
    cambios = c; datos.hidden = true; res.hidden = false; ok.textContent = 'Guardar'; no.textContent = 'Volver'; res.focus(); return '';
  }
  function mandar(b, texto, listo) {
    ok.disabled = no.disabled = true; ok.textContent = texto; if ($('deshacerX')) $('deshacerX').disabled = true;
    pedir('guardarExpediente', b).then(function (r) { if (f.isConnected) cerrarCapa(); if (perfil) { tras(); listo(r); } }).catch(function (e) {
      if (e.reingresar || !f.isConnected) return;
      ok.disabled = no.disabled = false; ok.textContent = cambios ? 'Guardar' : 'Ver cambios'; if ($('deshacerX')) $('deshacerX').disabled = false; err.textContent = e.message; err.hidden = false;
    });
  }
  function guardar() {
    mandar({ fila: d.fila, id: d.id, antes: v, cambios: cambios }, 'Guardando…', function (r) {
      avisarCon('Guardado en la planilla.', 'Deshacer', function () {
        pedir('guardarExpediente', { fila: r.fila, id: r.id, valores: r.valores, deshacer: true }, 'Deshaciendo…').then(function () { avisar('Listo, quedó como estaba.'); if (perfil) tras(); }).catch(function (e) { if (!e.reingresar) avisar(e.message); });
      });
    });
  }
  if (d.deshacer) $('deshacerX').onclick = function () { err.hidden = true; mandar({ fila: d.fila, id: d.id, valores: v, deshacer: true }, 'Deshaciendo…', function (r) { avisar(r.quitado ? 'Listo, se quitó el registro.' : 'Listo, quedó como estaba.'); }); };
}
/* ----- Nuevo registro: lo que no llega por correo ----- */
function nuevoX(boton) {
  if (boton.disabled) return; boton.disabled = true; boton.textContent = 'Abriendo…';
  pedir('registroNuevo').then(function (d) { if (enExpedientes()) formularioNuevo(d); }).catch(function (e) { if (!e.reingresar) avisar(e.message); }).then(function () { boton.disabled = false; boton.textContent = '+ Nuevo registro'; });
}
/** A quién le toca, según la hoja "Despachantes" de la planilla: primero el número exacto, después lo que diga la carátula (gana el texto más largo) y, si no, la última cifra. */
function leTocaX(p, car, reglas) {
  var c = ' ' + norm(car).replace(/[^a-z0-9ñ]+/g, ' ') + ' ', clave = p ? p.num + '/' + p.anio : '', r, t;
  if (r = clave && reglas.filter(function (y) { var q = partesNro(y[0]); return q && q.num + '/' + q.anio === clave; })[0]) return { d: r[2], por: 'por estar asignado ese número' };
  reglas.forEach(function (y) { var w = y[0] ? '' : norm(y[1]).replace(/[^a-z0-9ñ]+/g, ' ').trim(); if (w.length > 2 && c.indexOf(' ' + w + ' ') >= 0 && (!t || w.length > t.w.length)) t = { w: w, d: y[2], por: 'porque la carátula dice "' + y[1] + '"' }; });
  if (t) return t;
  r = p && reglas.filter(function (y) { return y[0] === p.num.slice(-1) && !y[1]; })[0];
  return r ? { d: r[2], por: 'por terminar en ' + r[0] } : null;
}
function formularioNuevo(d) {
  var aMano = {}, igual = false, w = ventanaM('Nuevo registro', '<div class="x-datos"><label class="c">Número <span class="ayuda">/año</span><input type="text" name="nro" inputmode="text" autocomplete="off" placeholder="1234/2026"></label><label class="c">Juzgado<input type="text" name="juz" autocomplete="off"></label>' +
    '<div class="ancho antes-x" id="antesX" aria-live="polite" hidden></div><label class="c ancho">Carátula<textarea name="car" rows="2" maxlength="1000"></textarea></label>' +
    '<label class="c">Ingreso<input type="date" name="ing" min="2020-01-01" max="' + d.hoy + '" value="' + d.hoy + '"></label><label class="c">Vence <span class="ayuda">cinco días hábiles</span><input type="date" name="ven" min="2020-01-01" max="2035-12-31"></label>' +
    '<label class="c">Despacha<select name="des"><option value="">Elegí…</option>' + d.despachantes.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select></label><label class="c">Conexos <span class="ayuda">opcional</span><input type="text" name="con" maxlength="200" list="conexosX" autocomplete="off" placeholder="Ingreso de oficio, cédula…"><datalist id="conexosX"><option>ingreso de oficio</option><option>cédula PJN</option><option>papel</option></datalist></label>' +
    '<div class="ancho" id="tocaX" aria-live="polite"></div></div>', 'Cargar', cargar);
  var err = w.querySelector('.err'), ok = w.querySelector('[type=submit]'), no = w.querySelector('[data-x]'), previo = null;
  function repetido() { igual = false; ok.textContent = 'Cargar'; }
  function vence() { if (!aMano.ven) w.ven.value = venceX(w.ing.value, d.noLaborables); }
  function toca() {
    var t = leTocaX(partesNro(w.nro.value), w.car.value, d.reglas), h = '';
    if (!aMano.des) w.des.value = t ? t.d : '';
    if (t && w.des.value === t.d) h = '<p class="gris chico" style="margin:0">Le toca a ' + esc(t.d) + ' ' + esc(t.por) + '.</p>';
    if (w.des.value in d.licencias) { var l = d.licencias[w.des.value]; h += '<p class="aviso-v" style="margin:6px 0 0">' + esc(w.des.value) + ' está de licencia' + (l ? ' hasta el ' + dm(l) + '/' + l.slice(0, 4) : '') + '.</p>'; }
    $('tocaX').innerHTML = h;
  }
  function antecedentes() {
    var p = partesNro(w.nro.value), g = p && datosX.grupos[p.num + '/' + p.anio + p.resto], z = $('antesX'), f = g && g[0];
    if (!f) { if (previo) { if (!aMano.juz) w.juz.value = ''; if (!aMano.car) w.car.value = ''; } previo = null; z.hidden = true; z.innerHTML = ''; return; }
    if (previo === g) return; previo = g;
    if (!aMano.juz) w.juz.value = f.juz; if (!aMano.car) w.car.value = f.car;
    var pend = g.filter(function (y) { return y.pjn === null; })[0];
    z.hidden = false; z.innerHTML = '<p>Ya tuvo ' + (g.length === 1 ? 'un ingreso' : g.length + ' ingresos') + '. El último, el ' + cortaX(f.fIng) + (f.desp ? ', lo despachó <b>' + esc(f.desp) + '</b>' : '') + '.' + (pend ? ' <b>Todavía tiene una vista pendiente.</b>' : '') + '</p>' + (f.desp && d.despachantes.indexOf(f.desp) >= 0 ? '<button type="button" class="btn mini" id="mismoX">Que lo despache ' + esc(f.desp) + '</button>' : '');
    if ($('mismoX')) $('mismoX').onclick = function () { aMano.des = true; w.des.value = f.desp; toca(); };
  }
  w.nro.oninput = function () { repetido(); antecedentes(); toca(); };
  w.nro.onchange = function () { var p = partesNro(w.nro.value); if (p) w.nro.value = p.num + '/' + p.anio + p.resto; };
  w.car.oninput = function () { aMano.car = !!w.car.value.trim(); toca(); }; w.juz.oninput = function () { aMano.juz = !!w.juz.value.trim(); };
  w.ing.oninput = function () { repetido(); vence(); }; w.ven.oninput = function () { aMano.ven = !!w.ven.value; }; w.des.onchange = function () { aMano.des = !!w.des.value; toca(); };
  w.oninput = function () { err.hidden = true; };
  vence(); toca();
  function cargar() {
    err.hidden = true; w.nro.onchange(); var n = w.nro.value.trim(), p = partesNro(n), g = p && datosX.grupos[p.num + '/' + p.anio + p.resto];
    if (!/^[1-9]\d{0,5}\/(19|20)\d{2}(\/(\d+|CA\d{3}))*$/i.test(n)) return 'El número va como 1234/2026. Si es un incidente, agregá /1 o /CA001.';
    if (!JUZGADO_OK.test(w.juz.value.trim())) return 'Usá el número del juzgado, o T73 si es laboral.';
    if (!w.car.value.trim()) return 'Completá la carátula.';
    if (!w.ing.value) return 'Indicá la fecha de ingreso.'; if (w.ing.value > d.hoy) return 'El ingreso no puede ser futuro.';
    if (!w.ven.value) return 'Indicá el vencimiento.'; if (w.ven.value < w.ing.value) return 'El vencimiento queda antes del ingreso.';
    if (!w.des.value) return 'Elegí un despachante.';
    if (!igual && g && g.some(function (y) { return y.fIng === w.ing.value; })) return pedirIgual();
    ok.disabled = no.disabled = true; ok.textContent = 'Cargando…';
    pedir('cargarExpediente', { valores: [w.ing.value, w.juz.value.trim(), n, w.car.value, w.des.value, w.ven.value], conexos: w.con.value, igual: igual }, 'Cargando…').then(function (r) {
      if (w.isConnected) cerrarCapa(); if (!perfil) return; pedirX(true);
      avisarCon('Cargado: ' + r.valores[2] + ', para ' + r.valores[4] + '.', 'Deshacer', function () {
        pedir('guardarExpediente', { fila: r.fila, id: r.id, valores: r.valores, deshacer: true }, 'Deshaciendo…').then(function () { avisar('Listo, se quitó el registro.'); if (perfil) pedirX(true); }).catch(function (e) { if (!e.reingresar) avisar(e.message); });
      });
    }).catch(function (e) {
      if (e.reingresar || !w.isConnected) return;
      ok.disabled = no.disabled = false; ok.textContent = 'Cargar'; err.textContent = e.repetido ? pedirIgual() : e.message; err.hidden = false;
    });
    return '';
  }
  function pedirIgual() { igual = true; ok.textContent = 'Cargar igual'; return 'Ese expediente ya está cargado con ese día de ingreso. Si es otra vista, tocá "Cargar igual".'; }
}
/** Divisor entre la lista y el detalle. El ancho queda guardado en esta PC. */
function divisorM() {
  var d = $('divM'), caja = $('cuerpo').querySelector('.mesa'), CLAVE = 'panelDpmei7AnchoMesa';
  function fijar(w) { w = Math.round(Math.max(270, Math.min(w, caja.clientWidth - 420))); caja.style.setProperty('--ancho', w + 'px'); return w; }
  if (+guardado(CLAVE)) fijar(+guardado(CLAVE));
  d.onpointerdown = function (e) {
    var x0 = e.clientX, w0 = caja.firstChild.offsetWidth, w = w0; e.preventDefault(); d.setPointerCapture(e.pointerId);
    d.onpointermove = function (ev) { w = fijar(w0 + ev.clientX - x0); };
    d.onpointerup = d.onpointercancel = function () { d.onpointermove = d.onpointerup = d.onpointercancel = null; guardado(CLAVE, w); };
  };
  d.ondblclick = function () { guardado(CLAVE, null); caja.style.removeProperty('--ancho'); };
}
function listaM() {
  var l = correosM(), ed = editaM();
  if (!l.some(function (c) { return c.id === m.correo; })) { m.correo = l.length ? l[0].id : null; if (!m.buscar) m.abierto = false; }
  $('correosM').innerHTML = l.map(function (c) {
    var n = c.pendientes.length, otros = c.filas.length - n;
    return '<div class="correo' + (c.id === m.correo ? ' on' : '') + '">' + (ed && n ? '<input type="checkbox" data-id="' + esc(c.id) + '" aria-label="Elegir ' + esc(c.asunto || 'correo sin asunto') + '"' + (m.sinTildar[c.id] ? '' : ' checked') + '>' : '') +
      '<button type="button" data-id="' + esc(c.id) + '"' + (c.id === m.correo ? ' aria-current="true"' : '') + '><span class="l1"><b>' + dm(c.recibido) + ' ' + esc(c.recibido.slice(11)) + '</b>' + chipM(c.juzgados.join(', ')) + estadoM(c.estado) + '</span>' +
      '<span class="as">' + esc(c.asunto || '(sin asunto)') + '</span><span class="gris chico">' + cuantos(c.filas.length, 'expediente') + (n && otros ? ' · ' + cuantos(n, 'pendiente') : '') + '</span>' +
      (c.pendientes.some(urgenteM) ? '<b class="mal chico"> · urgente</b>' : '') + (c.pendientes.some(function (f) { return faltan(f).length; }) ? '<span class="alerta chico"> · a revisar</span>' : '') + '</button></div>';
  }).join('') || '<p class="gris nada">' + (m.buscar || m.juz || !m.filtro ? 'No hay correos con estos filtros.' : FILTROS_M.filter(function (x) { return x[0] === m.filtro; })[0][3]) + '</p>';
  $('correosM').querySelectorAll('button').forEach(function (b) { b.onclick = function () { m.correo = b.dataset.id; m.abierto = true; listaM(); $('cuerpo').querySelector('.mesa').classList.add('abierto'); if ($('volverM').offsetParent) { $('detalleM').scrollIntoView(); $('volverM').focus({ preventScroll: true }); } else $('correosM').querySelector('.on button').focus({ preventScroll: true }); }; });
  $('correosM').querySelectorAll('input').forEach(function (i) { i.onchange = function () { if (i.checked) delete m.sinTildar[i.dataset.id]; else m.sinTildar[i.dataset.id] = 1; tildesM(); }; });
  $('cuerpo').querySelector('.mesa').classList.toggle('abierto', m.abierto);
  tildesM(); detalleM();
}
function tildesM() {
  var con = correosM().filter(function (c) { return c.pendientes.length; }), si = con.filter(function (c) { return !m.sinTildar[c.id]; }), n = elegidosM().length;
  $('tildesM').hidden = !editaM() || !con.length;
  if ($('tildesM').hidden) return;
  $('tildesM').innerHTML = '<label class="chk"><input type="checkbox" id="todosM"' + (si.length === con.length ? ' checked' : '') + '> ' + cuantos(si.length, 'correo elegido', 'correos elegidos') + '</label><button type="button" class="btn ok der" id="aprobarM"' + (n && !m.ocupado ? '' : ' disabled') + '>✓ Aprobar (' + n + ')</button>';
  $('todosM').indeterminate = si.length > 0 && si.length < con.length;
  $('todosM').onchange = function () { var v = this.checked; con.forEach(function (c) { if (v) delete m.sinTildar[c.id]; else m.sinTildar[c.id] = 1; }); listaM(); };
  $('aprobarM').onclick = function () { aprobarM(elegidosM(), si.length); };
}
function detalleM() {
  var c = datosM.correos.filter(function (x) { return x.id === m.correo; })[0], ed = editaM(), dis = m.ocupado ? ' disabled' : '';
  if (!c) { $('detalleM').innerHTML = ''; return; }
  var n = c.pendientes.length, unico = c.juzgados.length === 1 ? c.juzgados[0] : '';
  function ico(a, f, signo, texto) { return '<button type="button" class="ico ' + a + '" data-a="' + a + '" data-n="' + f.fila + '" title="' + texto + '" aria-label="' + texto + ' ' + esc(f.nro || 'sin número') + '"' + dis + '>' + signo + '</button>'; }
  function falta(t) { return '<span class="mal">' + t + '</span>'; }
  $('detalleM').innerHTML = '<div class="det-cab"><button type="button" class="btn volver" id="volverM">' + icono('plegar') + 'Correos</button><h2>' + esc(c.asunto || '(sin asunto)') + '</h2>' +
    '<div class="det-meta"><i>Juzgado</i><span><b>' + (c.juzgados.length ? 'Jdo. ' + esc(c.juzgados.join(', ')) : falta('sin juzgado')) + '</b>' + (ed && n ? ' <button type="button" class="ico" data-a="juzgado" title="Cambiar el juzgado de los pendientes de este correo" aria-label="Cambiar juzgado"' + dis + '>✎</button>' : '') + '</span>' +
    '<i>Recibido</i><span><b>' + dm(c.recibido) + '/' + c.recibido.slice(0, 4) + ' ' + esc(c.recibido.slice(11)) + '</b></span><i>Adjuntos</i><span title="' + esc(c.adjuntos) + '">' + (esc(c.adjuntos) || '–') + '</span><i>Correo</i><span>' + (c.enlace ? '<a href="' + esc(c.enlace) + '" target="_blank" rel="noopener">Abrir en el webmail ↗</a>' : '–') + '</span></div>' +
    (ed && n ? '<div class="det-acc"><button type="button" class="btn ok" data-a="aprobar"' + dis + '>✓ Aprobar este correo (' + n + ')</button><button type="button" class="btn rech" data-a="rechazar"' + dis + '>✕ Rechazar correo</button><span class="gris chico">Se aprueban los que tienen juzgado, número y despachante. Los demás quedan para revisar.</span></div>' : '') + '</div>' +
    '<h3>Expedientes (' + c.filas.length + ')</h3><table class="exptes"><thead><tr><th>Estado</th><th>Nro.</th><th>Carátula</th><th>Urg.</th><th>Despacha</th><th>Vence</th><th></th></tr></thead><tbody>' + c.filas.map(function (f) {
      var b = '', extra = [f.alertas ? '<span class="alerta">⚠ ' + esc(f.alertas.split(' | ').map(function (x) { return x.replace(/^Lector:\s*/, '').replace(/^./, function (y) { return y.toUpperCase(); }); }).join('. ')) + '</span>' : '',
        f.nota ? 'Nota: ' + esc(f.nota) : '', f.motivo ? 'Asignación: ' + esc(f.motivo) : '', f.pasado ? 'Aprobado el ' + dm(f.pasado) + ' ' + esc(f.pasado.slice(11)) : ''].filter(String).join(' · ');
      if (ed && f.pendiente) b = ico('editar', f, '✎', 'Corregir') + ico('rechazar', f, '✕', 'Rechazar');
      else if (ed && f.estado === 'Rechazado' && !f.pasado) b = ico('reabrir', f, '↺', 'Volver a pendiente');
      return '<tr class="expte' + (f.pendiente && urgenteM(f) ? ' urg' : '') + (extra ? ' con' : '') + '"><td>' + estadoM(f.estado) + '</td><td class="nro">' + (esc(f.nro) || falta('falta')) + (f.juz && f.juz !== unico ? ' ' + chipM(f.juz) : '') + '</td><td class="cara">' + (esc(f.caratula) || falta('sin carátula')) + '</td>' +
        '<td data-t="Urgente">' + (urgenteM(f) ? '<b class="mal">Sí</b>' : 'No') + '</td><td data-t="Despacha">' + (esc(f.despacha) || falta('sin asignar')) + '</td><td data-t="Vence">' + (f.vence ? dm(f.vence) + '/' + f.vence.slice(0, 4) : '–') + '</td><td class="acc">' + b + '</td></tr>' + (extra ? '<tr class="extra"><td></td><td colspan="6">' + extra + '</td></tr>' : '');
    }).join('') + '</tbody></table>';
  $('volverM').onclick = function () { m.abierto = false; $('cuerpo').querySelector('.mesa').classList.remove('abierto'); var x = $('correosM').querySelector('.on button'); if (x) x.focus(); };
  $('detalleM').querySelectorAll('[data-a]').forEach(function (b) {
    b.onclick = function () {
      var f = b.dataset.n && c.filas.filter(function (x) { return x.fila === +b.dataset.n; })[0], a = b.dataset.a;
      if (a === 'aprobar') aprobarM(c.pendientes, 1);
      else if (a === 'juzgado') juzgadoM(c);
      else if (a === 'editar') corregirM(f);
      else if (a === 'rechazar') rechazarM(f ? [f] : c.pendientes);
      else accionM({ tarea: 'reabrir' }, [f], 'Volviendo a pendiente').catch(function () {});
    };
  });
}
/** El panel autoriza y firma la orden; el script de la planilla de ingresos la ejecuta con las mismas reglas de siempre. */
function accionM(datos, filas, texto) {
  var orden, sondeo, t0 = Date.now();
  function alScript(cuerpo) {
    return fetch(orden.url, { method: 'POST', body: JSON.stringify(cuerpo) }).then(function (r) { return r.text(); }).then(function (t) { return JSON.parse(t); });
  }
  m.ocupado = true; m.avance = { texto: texto, t0: t0 }; listaM(); avanceM();
  var tic = setInterval(avanceM, 1000);
  return pedir('mesaOrden', Object.assign({ filas: filas.map(function (f) { return { fila: f.fila, nro: f.nro, correo: f.correo.id }; }) }, datos)).then(function (d) {
    orden = d;
    if (filas.length > 1) sondeo = setInterval(function () {
      alScript({ orden: orden.orden, firma: orden.firma, ver: 'progreso' }).then(function (r) { if (m.avance && r.progreso) { m.avance.hecho = r.progreso.hecho; m.avance.total = r.progreso.total; avanceM(); } }, function () {});
    }, 2500);
    return alScript({ orden: orden.orden, firma: orden.firma }).catch(function () { throw new Error('Se cortó la conexión y no se sabe si terminó. Actualizá la lista antes de repetir.'); });
  }).then(function (r) {
    if (!r.ok) { var e = new Error(r.error || 'La planilla no pudo completar el pedido.'); e.conflicto = r.conflicto; throw e; }
    m.avance = { listo: r.mensaje || 'Listo.' };
  }).catch(function (e) { m.avance = { error: e.message }; m.fallo = e; }).then(function () {
    clearInterval(sondeo); clearInterval(tic); m.ocupado = false;
    var e = m.fallo; m.fallo = null;
    if (!perfil) return;
    if (enIngresosM()) { listaM(); avanceM(); }
    return pedirMesa(true).then(function () { if (e) throw e; });
  });
}
function avanceM() {
  var c = $('avanceM'), a = m.avance; if (!c) return;
  c.hidden = !a; if (!a) return;
  c.className = 'cartel' + (a.error ? ' mal' : a.listo ? ' bien' : '');
  if (a.listo || a.error) { c.innerHTML = '<span>' + esc(a.listo || a.error) + '</span><button type="button" class="lnk">Cerrar</button>'; c.querySelector('button').onclick = function () { m.avance = null; avanceM(); }; return; }
  var s = Math.floor((Date.now() - a.t0) / 1000);
  c.innerHTML = '<span>' + esc(a.texto) + '… ' + (a.total ? a.hecho + ' de ' + a.total + ' · ' : '') + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '</span><progress' + (a.total ? ' value="' + a.hecho + '" max="' + a.total + '"' : '') + '></progress>';
}
/** Ventana con un formulario. alEnviar devuelve un texto si hay algo para corregir. */
function ventanaM(titulo, html, boton, alEnviar) {
  abrirCapa('<form class="ficha" role="dialog" aria-label="' + esc(titulo) + '" novalidate><h2>' + esc(titulo) + '</h2><div class="campos">' + html + '</div><div class="pie"><div class="err" role="alert" hidden></div><button type="button" class="btn" data-x>Cancelar</button><button type="submit" class="btn pri">' + esc(boton) + '</button></div></form>');
  var f = $('capa').firstChild, err = f.querySelector('.err');
  f.querySelector('[data-x]').onclick = cerrarCapa;
  f.onsubmit = function (ev) { ev.preventDefault(); var x = alEnviar(f); if (x) { err.textContent = x; err.hidden = false; } };
  return f;
}
function aprobarM(filas, correos) {
  var no = filas.filter(function (f) { return !aprobable(f); }).length, car = filas.filter(function (f) { return aprobable(f) && !f.caratula; }).length, n = filas.length - no;
  var f = ventanaM('Aprobar', '<p class="ancho" style="margin:0">' + (n ? cuantos(n, 'expediente pasa', 'expedientes pasan') + ' a la planilla principal' + (correos > 1 ? ', de ' + correos + ' correos' : '') + '.' : 'Ninguno se puede aprobar todavía.') + '</p>' +
    (no ? '<p class="ancho aviso-v">' + cuantos(no, 'queda pendiente', 'quedan pendientes') + ' porque falta el juzgado, el número o el despachante.</p>' : '') +
    (car ? '<p class="ancho aviso-v">' + cuantos(car, 'no tiene', 'no tienen') + ' carátula y se ' + (car === 1 ? 'aprueba' : 'aprueban') + ' igual.</p>' : ''), 'Aprobar', function () {
    cerrarCapa(); accionM({ tarea: 'aprobar' }, filas.filter(aprobable), 'Aprobando ' + cuantos(n, 'expediente')).catch(function () {});
  });
  f.querySelector('[type=submit]').disabled = !n; if (n) f.querySelector('[type=submit]').focus();
}
function rechazarM(filas) {
  ventanaM('Rechazar', '<p class="ancho" style="margin:0">' + (filas.length === 1 ? esc((filas[0].nro || 'Sin número') + ' ' + filas[0].caratula) : 'Se rechazan los ' + filas.length + ' pendientes de este correo.') + '</p><label class="c ancho">Motivo<textarea name="motivo" rows="3" maxlength="500"></textarea></label>', 'Rechazar', function (f) {
    var t = f.motivo.value.trim(); if (t.length < 3) return 'Indicá el motivo.';
    cerrarCapa(); accionM({ tarea: 'rechazar', motivo: t }, filas, 'Rechazando').catch(function () {});
  });
}
var JUZGADO_OK = /^(T|C|CC)?\d{1,3}$/i;
function juzgadoM(c) {
  ventanaM('Cambiar juzgado', '<p class="ancho" style="margin:0">Se cambia en ' + (c.pendientes.length === 1 ? 'el pendiente' : 'los ' + c.pendientes.length + ' pendientes') + ' de este correo.</p><label class="c ancho">Juzgado <span class="ayuda">(número, o T73 si es laboral)</span><input type="text" name="juz" maxlength="6" autocomplete="off" value="' + esc(c.juzgados[0]) + '"></label>', 'Cambiar', function (f) {
    var j = f.juz.value.trim().toUpperCase(); if (!JUZGADO_OK.test(j)) return 'Usá el número del juzgado, o T73 si es laboral.';
    cerrarCapa(); accionM({ tarea: 'editar', todos: true, cambios: { juz: j } }, c.pendientes, 'Cambiando el juzgado').catch(function () {});
  });
}
function corregirM(x) {
  function campo(n, et, ay, cl) { return '<label class="c' + (cl || '') + '">' + et + (ay ? ' <span class="ayuda">' + ay + '</span>' : '') + '<input type="text" name="' + n + '" autocomplete="off" value="' + esc(x[n]) + '"></label>'; }
  function area(n, et) { return '<label class="c ancho">' + et + '<textarea name="' + n + '" rows="3" maxlength="1000">' + esc(x[n]) + '</textarea></label>'; }
  var desp = datosM.despachantes.indexOf(x.despacha) < 0 && x.despacha ? [x.despacha].concat(datosM.despachantes) : datosM.despachantes, urg = urgenteM(x) ? 'Sí' : 'No';
  ventanaM('Corregir expediente', campo('juz', 'Juzgado') + campo('nro', 'Número', '/año') + area('caratula', 'Carátula') +
    '<label class="c">Urgente<select name="urgente">' + ['No', 'Sí'].map(function (o) { return '<option' + (o === urg ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>' +
    '<label class="c">Despacha<select name="despacha"><option value="">' + (x.despacha ? '' : 'Lo propone la planilla') + '</option>' + desp.map(function (d) { return '<option' + (d === x.despacha ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></label>' +
    area('nota', 'Nota') + '<p class="gris chico ancho" style="margin:0">Si cambiás el número o la carátula y no elegís otro despachante, la planilla lo vuelve a proponer.</p>', 'Guardar', function (f) {
    var cambios = {}, antes = {};
    ['juz', 'nro', 'caratula', 'urgente', 'despacha', 'nota'].forEach(function (n) {
      var v = f.elements[n].value.trim(), viejo = n === 'urgente' ? urg : x[n].trim();
      if (v !== viejo) { cambios[n] = v; antes[n] = x[n]; }
    });
    if (!Object.keys(cambios).length) { cerrarCapa(); return; }
    if (cambios.juz !== undefined && !JUZGADO_OK.test(cambios.juz)) return 'Usá el número del juzgado, o T73 si es laboral.';
    if (cambios.nro !== undefined && !/^\d{1,6}\/(19|20)\d{2}(\/(\d+|CA\d{3}))*$/i.test(cambios.nro)) return 'El número va como 1234/2026. Si es un incidente, agregá /1 o /CA001.';
    if (cambios.despacha === '') return 'Elegí un despachante.';
    cerrarCapa(); accionM({ tarea: 'editar', antes: antes, cambios: cambios }, [x], 'Guardando').catch(function () {});
  });
}
/** Lectura del correo en esta PC. La extensión de Chrome informa su estado en data-mesa-lectura y escucha estos avisos. */
function aExtension(que, datos) {
  document.dispatchEvent(new CustomEvent(que, { detail: datos ? JSON.stringify(datos) : null }));
  if (!document.documentElement.dataset.mesaEntradas) { avisar('La extensión se actualizó. Recargá esta página.'); lecturaM(); }
}
var EXTENSION = '1.1.1'; // versión vigente de la extensión: subirla cuando se publica una nueva
var CLAVE_SIN_EXT = 'panelDpmei7SinExtension';
function esAnterior(a, b) {
  var x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (var i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
}
/** Aviso si falta la extensión o está desactualizada. Las anteriores a la 0.9.8 no se anuncian: para la página es como si no estuvieran. */
function avisoExtension() {
  var v = document.documentElement.dataset.mesaEntradas, c = $('extM');
  var falta = !v && !guardado(CLAVE_SIN_EXT) && !matchMedia('(max-width:760px)').matches, vieja = v && esAnterior(v, EXTENSION);
  c.hidden = !editaM() || !(falta || vieja); if (c.hidden) return;
  c.innerHTML = '<span>' + (vieja ? '<b>Actualizá la extensión de Chrome.</b> Esta PC tiene la ' + esc(v) + ' y la actual es la ' + EXTENSION + '. Después de instalarla, recargá esta página.'
    : '<b>Esta PC no puede leer el correo.</b> No tiene la extensión de Chrome, o tiene una anterior a la ' + EXTENSION + '. Para corregir y aprobar no hace falta.') + '</span>' + (vieja ? '' : '<button type="button" class="lnk">No avisar en esta PC</button>');
  if (!vieja) c.querySelector('button').onclick = function () { guardado(CLAVE_SIN_EXT, '1'); avisoExtension(); };
}
function lecturaM() {
  if ($('extM')) avisoExtension();
  var c = $('lecturaM'), l = null; if (!c) return;
  try { l = JSON.parse(document.documentElement.dataset.mesaLectura); } catch (e) { /* esta PC no tiene la extensión */ }
  c.hidden = !l || !editaM() || !document.documentElement.dataset.mesaEntradas;
  $('procM').innerHTML = c.hidden || !l.corriendo ? '' : procesandoM(l);
  if (c.hidden) { c.innerHTML = ''; return; }
  var mal = l.carga && (!l.webmail || l.error) && !l.corriendo, cada = l.cfg && l.cfg.minutos;
  var t = !l.carga ? 'En esta PC no se cargan correos.' : !l.webmail ? 'Abrí el webmail en esta PC para que cargue.' : l.corriendo ? 'Leyendo el correo' + (l.total ? ': ' + Math.min(l.hecho + 1, l.total) + ' de ' + l.total : '') + '…' : l.error ? 'No se pudo leer el correo: ' + l.error :
    (l.ultima ? 'Última revisión ' + l.ultima : 'Todavía no revisó') + (l.cfg ? cada > 0 ? ' · cada ' + cada + ' min' : ' · solo manual' : '') + (l.hoy ? ' · hoy ' + l.cargadas + ' cargadas' + (l.errores ? ', ' + l.errores + ' con error' : '') : '');
  c.innerHTML = '<label class="sw" title="Vale solo para esta PC"><input type="checkbox" role="switch" id="cargaM"' + (l.carga ? ' checked' : '') + (l.cfg ? '' : ' disabled') + '><span class="pista"></span><span>Carga desde el webmail: <b>' + (l.carga ? 'Encendida' : 'Apagada') + '</b></span></label>' +
    '<span class="est-b' + (mal ? ' err' : '') + '">' + esc(t) + '</span>' +
    '<button type="button" class="btn' + (l.corriendo ? ' det' : '') + '" id="revisarM"' + (l.carga && l.webmail ? '' : ' disabled') + '>' + (l.corriendo ? '■ Detener' : 'Revisar ahora') + '</button>' + (l.cfg ? '<button type="button" class="btn" id="cfgM" title="Configuración de la carga" aria-label="Configuración de la carga">⚙</button>' : '');
  $('cargaM').onchange = function () { aExtension('mesa-config', { carga: this.checked }); };
  $('revisarM').onclick = function () { this.disabled = true; aExtension(l.corriendo ? 'mesa-detener' : 'mesa-revisar'); };
  if (l.cfg) $('cfgM').onclick = function () { configurarM(l.cfg); };
}
/** Correo que la extensión está cargando en este momento, arriba de la lista. */
function procesandoM(l) {
  var a = l.actual, d = a && new Date(a.recibido);
  function p(n) { return ('0' + n).slice(-2); }
  setTimeout(relojesM);
  return '<div class="proc"><span class="giro"></span><div><div class="l1">' + (a ? '<b>' + (isNaN(d) ? '' : p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes())) + '</b>' + (a.juz ? chipM(a.juz) : '') : '') + '<span class="pill est">' + esc(a ? a.paso : 'Buscando correos nuevos') + '…</span></div>' +
    (a ? '<div class="as">' + esc(a.asunto || '(sin asunto)') + '</div>' : '') + '<progress></progress><div class="gris chico">' + (l.total ? 'Correo ' + Math.min(l.hecho + 1, l.total) + ' de ' + l.total + ' · ' : '') + '<span class="reloj" data-d="' + esc(l.inicio) + '"></span></div></div></div>';
}
function relojesM() {
  document.querySelectorAll('.reloj').forEach(function (x) { var s = Math.floor((Date.now() - new Date(x.dataset.d)) / 1000); x.textContent = s >= 0 ? '⏱ ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) : ''; });
}
setInterval(relojesM, 1000);
/** Configuración de la lectura en esta PC. La guarda la extensión. */
function configurarM(cfg) {
  function c(n, t, tipo, ay) { return '<label class="c' + (tipo === 'number' ? '' : ' ancho') + '">' + t + (ay ? ' <span class="ayuda">' + ay + '</span>' : '') + '<input type="' + tipo + '" name="' + n + '"' + (tipo === 'number' ? ' min="0" max="999"' : '') + ' value="' + esc(cfg[n]) + '"></label>'; }
  var f = ventanaM('Configuración de la carga', '<p class="gris ancho" style="margin:0">Vale solo para esta PC.</p>' + c('destinatario', 'Destinatario de las vistas', 'text') + c('excepciones', 'Remitentes fuera del PJN', 'text', '(separados por coma)') +
    c('dias', 'Días hábiles a mirar', 'number', '(0 = todos)') + c('minutos', 'Minutos entre revisiones', 'number', '(0 = manual)') + c('maximo', 'Vistas por revisión', 'number', '(0 = sin límite)') + c('desde', 'No mirar antes del', 'date') +
    '<div class="ancho"><button type="button" class="btn" id="probarM">Probar conexión</button><p id="pruebaM" role="status"></p></div>', 'Guardar', function (f) {
    var x = {}, mal = '';
    ['dias', 'minutos', 'maximo'].forEach(function (n) { x[n] = Number(f.elements[n].value || 0); if (!(x[n] >= 0 && x[n] < 1000)) mal = 'Usá números entre 0 y 999.'; });
    ['destinatario', 'excepciones', 'desde'].forEach(function (n) { x[n] = f.elements[n].value.trim(); });
    if (mal) return mal;
    if (x.destinatario.indexOf('@') < 1) return 'Indicá el destinatario de las vistas.';
    if (!x.desde) return 'Indicá la fecha.';
    cerrarCapa(); aExtension('mesa-config', x); avisar('Configuración guardada en esta PC.');
  });
  $('probarM').onclick = function () { this.disabled = true; $('pruebaM').textContent = 'Probando la planilla y el buzón…'; aExtension('mesa-probar'); };
  f.elements.destinatario.focus();
}
document.addEventListener('mesa-prueba', function () { if ($('pruebaM')) { $('pruebaM').textContent = document.documentElement.dataset.mesaPrueba; $('probarM').disabled = false; } });
var lecturaVista = '';
document.addEventListener('mesa-lectura', function () {
  if (perfil) avisos();
  if (!perfil || !enIngresosM() || !datosM) return;
  lecturaM();
  var l; try { l = JSON.parse(document.documentElement.dataset.mesaLectura); } catch (e) { return; }
  var ahora = [l.ultima, l.corriendo ? l.hecho : ''].join(); // terminó un correo o la revisión: se trae la lista
  if (lecturaVista && ahora !== lecturaVista && !m.ocupado && $('capa').hidden) pedirMesa(true);
  lecturaVista = ahora;
});

/* ===== Home office y turnos ===== */
var DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// Las fechas viajan como 'aaaa-mm-dd'. Se calculan en UTC para que no las corra la hora local.
function aIso(d) { return d.toISOString().slice(0, 10); }
function mas(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return aIso(d); }
function hoyIso() { var d = new Date(); return aIso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); }
function lunesDe(iso) { var n = new Date(iso + 'T00:00:00Z').getUTCDay(); return mas(iso, n === 0 ? 1 : n === 6 ? 2 : 1 - n); } // el fin de semana ya muestra la próxima
function periodo(a, b) {
  var x = a.split('-').map(Number), y = b.split('-').map(Number), anio = x[0] !== y[0] || y[0] !== +hoyIso().slice(0, 4);
  function mes(f, conAnio) { return ' de ' + MESES[f[1] - 1] + (conAnio ? ' de ' + f[0] : ''); }
  if (a === b) return x[2] + mes(x, anio);
  return x[2] + (x[1] === y[1] && x[0] === y[0] ? '' : mes(x, x[0] !== y[0])) + ' al ' + y[2] + mes(y, anio);
}
function fechaDe(tipo, desde, hasta) { return datosH.fechas.filter(function (f) { return f.tipo === tipo && f.desde <= hasta && f.hasta >= desde; })[0]; }
/** Las resoluciones que disponen esa fecha: del mismo tipo y con un período que la abarca. */
function resolucionesDe(f) { return (datosH.resoluciones || []).filter(function (r) { return r.tipo === f.tipo && r.desde <= f.hasta && r.hasta >= f.desde; }); }
function botonesResol(f, texto) { return resolucionesDe(f).map(function (r) { return '<button type="button" class="lnk" data-res="' + esc(r.id) + '" title="' + esc(r.nombre) + '">' + texto + '</button>'; }).join(' '); }
function activarResol() {
  $('vistaH').querySelectorAll('[data-res]').forEach(function (b) {
    b.onclick = function () { var r = datosH.resoluciones.filter(function (x) { return x.id === b.dataset.res; })[0]; abrirArchivo('abrirResolucion', r.id, r.archivo, r.nombre, b); };
  });
}
function editaH() { return permiso('homeoffice').nivel === 'Ver y editar'; }

function homeoffice() {
  if (datosH) dibujarHome(); else $('cuerpo').innerHTML = '<p class="gris">Cargando la semana…</p>';
  pedir('homeoffice').then(function (d) { datosH = d; dibujarMenu(); if (actual() === 'homeoffice' && $('capa').hidden) dibujarHome(); })
    .catch(function (e) { if (!e.reingresar && actual() === 'homeoffice') $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudo cargar la semana</b><p>' + esc(e.message) + '</p></div>'; });
}
function dibujarHome() {
  $('cuerpo').innerHTML = '<div class="tabs" role="tablist">' + [['semana', 'Semana'], ['fechas', 'Turnos y feriados']].map(function (t) {
    return '<button type="button" class="tab" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === vistaH) + '">' + t[1] + '</button>';
  }).join('') + '</div><div id="vistaH"></div>';
  $('cuerpo').querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { vistaH = b.dataset.t; dibujarHome(); }; });
  if (vistaH === 'fechas') verFechas(); else verSemana();
}
function cartelTurno(lunes, viernes) {
  var t = fechaDe('Turno', lunes, viernes), hoy = hoyIso();
  if (t) return '<div class="cartel turno"><b>Semana de turno</b> · del ' + periodo(t.desde, t.hasta) + (resolucionesDe(t).length ? ' · ' + botonesResol(t, 'Ver resolución') : '') + '</div>';
  var p = datosH.fechas.filter(function (f) { return f.tipo === 'Turno' && f.desde > viernes && f.desde > hoy; })[0];
  if (!p) return '<div class="cartel">No hay próximos turnos cargados.</div>';
  var n = Math.round((new Date(p.desde) - new Date(hoy)) / 86400000);
  return '<div class="cartel">Próximo turno: <b>del ' + periodo(p.desde, p.hasta) + '</b> · ' + (n === 1 ? 'mañana' : 'en ' + n + ' días') + '</div>';
}
function verSemana() {
  var hoy = hoyIso(), esta = lunesDe(hoy); if (!lunesH) lunesH = esta;
  var fechas = DIAS.map(function (d, i) { return mas(lunesH, i); }), turno = !!fechaDe('Turno', fechas[0], fechas[4]), ed = editaH();
  var libres = fechas.map(function (f) { return fechaDe('No laborable', f, f); });
  function cambio(p, f) { var c = datosH.cambios.filter(function (x) { return x.id === p.id && x.fecha === f; })[0]; return c ? c.modalidad : ''; }
  function habitual(p, i) { return p[turno ? 'turno' : 'comun'].indexOf(DIAS[i]) >= 0 ? 'Remoto' : 'Presencial'; }
  function conDias(p) { return p.comun.length || p.turno.length || fechas.some(function (f) { return cambio(p, f) || licencia(p, f); }); }
  function quien(p) { var n = esc(p.nombre + ' ' + p.apellido), c = '<span class="largo">' + n + '</span><span class="corto">' + esc(p.alias || p.nombre) + '</span>'; return ed ? '<button type="button" class="lnk" data-id="' + esc(p.id) + '" aria-label="Días habituales de ' + n + '">' + c + '</button>' : c; }
  function licencia(p, f) { return datosH.licencias.some(function (l) { return l.id === p.id && l.desde <= f && (!l.hasta || l.hasta >= f); }); }
  function modalidad(p, i) { return licencia(p, fechas[i]) ? 'Licencia' : cambio(p, fechas[i]) || habitual(p, i); }
  if (personaH && !datosH.personas.some(function (p) { return p.id === personaH; })) personaH = '';
  var todas = datosH.personas.filter(conDias), filas = todas.filter(function (p) {
    return (!personaH || p.id === personaH) && (modoH === 'Todos' || fechas.some(function (f, i) { return !libres[i] && modalidad(p, i) === modoH; }));
  }), resto = datosH.personas.filter(function (p) { return !conDias(p); }), hayCambios = false;
  var cuerpo = filas.map(function (p) {
    return '<tr><td>' + quien(p) + '</td>' + fechas.map(function (f, i) {
      var cl = f === hoy ? ' class="hoy"' : '';
      if (libres[i]) return '<td' + cl + '><span class="gris">–</span></td>';
      var c = cambio(p, f), m = modalidad(p, i);
      if (modoH !== 'Todos' && m !== modoH) return '<td' + cl + '></td>';
      if (m === 'Licencia') return '<td' + cl + '><span class="dia lic" title="De licencia"><span class="largo">Licencia</span><span class="corto">L</span></span></td>';
      var t = '<span class="largo">' + m + '</span><span class="corto">' + m.charAt(0) + '</span>', k = 'dia ' + (m === 'Remoto' ? 'rem' : 'pre') + (c ? ' cambio' : '');
      if (c) hayCambios = true;
      var et = esc((p.alias || p.nombre) + ', ' + DIAS[i].toLowerCase() + ' ' + (+f.slice(8)) + ': ' + m.toLowerCase() + (c ? ', solo este día' : ''));
      return '<td' + cl + '>' + (ed ? '<button type="button" class="' + k + '" data-p="' + esc(p.id) + '" data-i="' + i + '" aria-label="' + et + '" title="' + et + '">' + t + '</button>' : '<span class="' + k + '" title="' + et + '">' + t + '</span>') + '</td>';
    }).join('') + '</tr>';
  }).join('');
  $('vistaH').innerHTML = cartelTurno(fechas[0], fechas[4]) +
    '<div class="fila-h"><button type="button" class="btn flecha" id="antesH" aria-label="Semana anterior">' + icono('plegar') + '</button><b class="semana" aria-live="polite">' + periodo(fechas[0], fechas[4]) + '</b><button type="button" class="btn flecha sig" id="sigH" aria-label="Semana siguiente">' + icono('plegar') + '</button>' +
    (lunesH !== esta ? '<button type="button" class="btn" id="hoyH">Volver a esta semana</button>' : '') +
    '<div class="filtros der"><div class="modos" role="group" aria-label="Mostrar">' + ['Todos', 'Presencial', 'Remoto'].map(function (m) { return '<button type="button" data-m="' + m + '" aria-pressed="' + (m === modoH) + '">' + m + '</button>'; }).join('') + '</div>' +
    '<select id="personaH" aria-label="Filtrar por persona"><option value="">Todas las personas</option>' + todas.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === personaH ? ' selected' : '') + '>' + esc(p.nombre + ' ' + p.apellido) + '</option>'; }).join('') + '</select></div></div>' +
    (filas.length ? '<div class="tabla"><table class="grilla"><thead><tr><th>Persona</th>' + fechas.map(function (f, i) {
      var ver = modoH === 'Todos' ? 'Remoto' : modoH, n = filas.filter(function (p) { return modalidad(p, i) === ver; }).length;
      return '<th' + (f === hoy ? ' class="hoy"' : '') + '><b><span class="largo">' + DIAS[i] + '</span><span class="corto">' + DIAS[i].slice(0, 3) + '</span> ' + (+f.slice(8)) + '</b><span>' + (libres[i] ? esc(libres[i].detalle || 'No laborable') : personaH ? '' : '<span class="largo">' + n + ' ' + ver.toLowerCase() + (n === 1 ? '' : ver === 'Remoto' ? 's' : 'es') + '</span><span class="corto">' + n + ' ' + ver.charAt(0) + '</span>') + '</span></th>';
    }).join('') + '</tr></thead><tbody>' + cuerpo + '</tbody></table></div>' : '<div class="vacio"><b>' + (todas.length ? 'Nadie coincide con el filtro esta semana' : 'No hay días de home office cargados') + '</b></div>') +
    '<p class="gris chico pie-h"><span class="corto">R: remoto. P: presencial. L: licencia. </span>' + (hayCambios ? 'Con borde punteado: cambio solo por ese día. ' : '') +
    (ed ? 'Tocá un día para cambiarlo solo en esa fecha, o un nombre para cambiar sus días habituales.' : '') + '</p>' +
    (resto.length && !personaH ? '<p class="gris chico pie-h">Sin días de home office cargados: ' + resto.map(quien).join(', ') + '.</p>' : '');
  $('antesH').onclick = function () { lunesH = mas(lunesH, -7); verSemana(); $('antesH').focus(); };
  $('sigH').onclick = function () { lunesH = mas(lunesH, 7); verSemana(); $('sigH').focus(); };
  $('personaH').onchange = function () { personaH = this.value; verSemana(); $('personaH').focus(); };
  $('vistaH').querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { modoH = b.dataset.m; verSemana(); $('vistaH').querySelector('[data-m=' + modoH + ']').focus(); }; });
  if ($('hoyH')) $('hoyH').onclick = function () { lunesH = esta; verSemana(); };
  activarResol();
  $('vistaH').querySelectorAll('.lnk[data-id]').forEach(function (b) { b.onclick = function () { fichaDias(datosH.personas.filter(function (p) { return p.id === b.dataset.id; })[0]); }; });
  $('vistaH').querySelectorAll('button.dia').forEach(function (b) {
    b.onclick = function () {
      var p = datosH.personas.filter(function (x) { return x.id === b.dataset.p; })[0], i = +b.dataset.i, c = cambio(p, fechas[i]), base = habitual(p, i);
      var nuevo = (c || base) === 'Remoto' ? 'Presencial' : 'Remoto';
      $('vistaH').querySelectorAll('button,select').forEach(function (x) { x.disabled = true; }); b.classList.add('espera');
      pedir('guardarCambio', { id: p.id, fecha: fechas[i], antes: c, modalidad: nuevo === base ? '' : nuevo }).then(function (d) {
        datosH = d; avisar((p.alias || p.nombre) + ': ' + nuevo.toLowerCase() + ' el ' + DIAS[i].toLowerCase() + ' ' + periodo(fechas[i], fechas[i]));
      }).catch(function (e) { if (!e.reingresar) avisar(e.message); if (e.conflicto) homeoffice(); }).then(function () {
        if (!perfil || actual() !== 'homeoffice' || vistaH !== 'semana') return;
        verSemana();
        var x = $('vistaH').querySelector('button.dia[data-p="' + p.id + '"][data-i="' + i + '"]'); if (x) x.focus();
      });
    };
  });
}
/** Formulario lateral que manda una acción y redibuja la sección. */
function fichaHome(titulo, campos, leer, ok) {
  abrirCapa('<form class="ficha" role="dialog" aria-label="' + esc(titulo) + '" novalidate><h2>' + esc(titulo) + '</h2><div class="campos">' + campos +
    '</div><div class="pie"><div class="err" role="alert" hidden></div><button type="button" class="btn" data-x>Cancelar</button><button type="submit" class="btn pri">Guardar</button></div></form>');
  var f = $('capa').firstChild, err = f.querySelector('.err'), b = f.querySelector('[type=submit]');
  f.querySelector('[data-x]').onclick = cerrarCapa;
  f.onsubmit = function (ev) {
    ev.preventDefault(); b.disabled = true; b.textContent = 'Guardando…'; err.hidden = true;
    Promise.resolve().then(function () { return leer(f); }).then(function (x) { return pedir(x[0], x[1]); }).then(function (d) { datosH = d; cerrarCapa(); dibujarMenu(); dibujarHome(); avisar(ok); })
      .catch(function (e) { err.textContent = e.message; err.hidden = false; b.disabled = false; b.textContent = 'Guardar'; });
  };
}
function fichaDias(p) {
  function grupo(k, t) {
    return '<fieldset class="ancho dias" data-k="' + k + '"><legend>' + t + '</legend>' + DIAS.map(function (d) { return '<label class="chk"><input type="checkbox" value="' + d + '"' + (p[k].indexOf(d) >= 0 ? ' checked' : '') + '> ' + d + '</label>'; }).join('') + '</fieldset>';
  }
  fichaHome('Home office de ' + p.nombre + ' ' + p.apellido, '<p class="gris ancho" style="margin:0">Marcá los días en que trabaja en forma remota. Vale para todas las semanas, también las pasadas que mires en la grilla.</p>' + grupo('comun', 'Semana común') + grupo('turno', 'Semana de turno'), function (f) {
    function marcados(k) { return Array.prototype.map.call(f.querySelectorAll('[data-k=' + k + '] :checked'), function (i) { return i.value; }); }
    return ['guardarDias', { id: p.id, antes: { comun: p.comun, turno: p.turno }, comun: marcados('comun'), turno: marcados('turno') }];
  }, 'Días guardados');
}
function verFechas() {
  var ed = editaH(), hoy = hoyIso();
  var l = datosH.fechas.filter(function (f) { return f.hasta >= hoy; }), pasadas = datosH.fechas.filter(function (f) { return f.hasta < hoy; }).reverse();
  function tabla(x, borrar) {
    return '<div class="tabla"><table class="fechas"><tbody>' + x.map(function (f) {
      return '<tr><td><b>' + periodo(f.desde, f.hasta) + '</b></td><td><span class="pill ' + (f.tipo === 'Turno' ? 'warn' : '') + '">' + esc(f.tipo) + '</span></td><td class="gris res-h">' + [esc(f.detalle), botonesResol(f, 'Resolución')].filter(Boolean).join(' · ') + '</td>' +
        (borrar ? '<td class="fin"><button type="button" class="lnk" data-n="' + datosH.fechas.indexOf(f) + '" aria-label="Borrar ' + esc(f.tipo) + ', ' + periodo(f.desde, f.hasta) + '">Borrar</button></td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  var res = datosH.resoluciones || [], anio = hoy.slice(5) >= '12-01' ? +hoy.slice(0, 4) + 1 : hoy.slice(0, 4);
  var tablaR = res.length || ed ? '<div class="fila-h res-t"><h2 class="sub-h">Resoluciones</h2>' + (ed ? '<button type="button" class="btn der" id="altaR">Adjuntar resolución</button>' : '') + '</div>' + (res.length ? '<div class="tabla"><table class="fechas resol"><tbody>' + res.map(function (r) {
    return '<tr><td><button type="button" class="lnk" data-res="' + esc(r.id) + '" title="Abrir ' + esc(r.archivo) + '">' + esc(r.nombre) + '</button></td><td class="gris">' + (r.tipo === 'Turno' ? 'Turnos' : 'Días no laborables') + ', ' + periodo(r.desde, r.hasta) + '</td>' + (ed ? '<td class="fin"><button type="button" class="lnk" data-quita="' + esc(r.id) + '" aria-label="Quitar ' + esc(r.nombre) + '">Quitar</button></td>' : '') + '</tr>';
  }).join('') + '</tbody></table></div>' : '<p class="gris">Todavía no hay ninguna adjunta.</p>') : '';
  $('vistaH').innerHTML = '<div class="fila-h"><span class="gris">En las semanas de turno se usan los días de home office de turno de cada persona.</span>' + (ed ? '<button type="button" class="btn pri der" id="altaF">Agregar fecha</button>' : '') + '</div>' +
    (l.length ? tabla(l, ed) : '<p class="gris">No hay próximas fechas cargadas.</p>') + tablaR + (pasadas.length ? '<h2 class="sub-h">Anteriores</h2>' + tabla(pasadas, false) : '');
  if (ed) $('altaF').onclick = function () {
    fichaHome('Agregar fecha', '<label class="c ancho">Tipo<select name="tipo"><option>Turno</option><option>No laborable</option></select></label><label class="c">Desde<input type="date" name="desde"></label><label class="c">Hasta<input type="date" name="hasta"></label><label class="c ancho">Detalle (opcional)<input type="text" name="detalle" maxlength="100" autocomplete="off"></label>', function (f) {
      return ['agregarFecha', { tipo: f.tipo.value, desde: f.desde.value, hasta: f.hasta.value, detalle: f.detalle.value }];
    }, 'Fecha agregada');
  };
  if (ed) $('altaR').onclick = function () {
    fichaHome('Adjuntar resolución', '<label class="c ancho">Archivo <span class="ayuda">(PDF o Word)</span><input type="file" name="archivo" accept="' + ACEPTA_B + '"></label><label class="c ancho">Nombre<input type="text" name="titulo" maxlength="120" autocomplete="off" placeholder="Res. DGN 1234/25, Anexo IV"></label><label class="c ancho">Dispone<select name="tipo"><option value="Turno">Turnos</option><option value="No laborable">Días no laborables</option></select></label><label class="c">Desde<input type="date" name="desde" value="' + anio + '-01-01"></label><label class="c">Hasta<input type="date" name="hasta" value="' + anio + '-12-31"></label><p class="gris chico ancho" style="margin:0">Va a aparecer al lado de cada fecha cargada de ese período.</p>', function (f) {
      var a = f.archivo.files[0], mal = a ? malArchivoB(a) : 'Elegí el archivo.'; if (mal) throw new Error(mal);
      if (!f.titulo.value.trim()) throw new Error('Poné el nombre de la resolución.');
      return enBase64(a).then(function (t) { return ['adjuntarResolucion', { tipo: f.tipo.value, desde: f.desde.value, hasta: f.hasta.value, titulo: f.titulo.value, nombre: a.name, datos: t }]; });
    }, 'Resolución adjuntada');
    var f = $('capa').firstChild; f.archivo.onchange = function () { // propone el nombre y el año que dice el archivo
      var n = this.files[0] ? this.files[0].name.replace(/\.\w+$/, '').replace(/[_\s]+/g, ' ').trim() : '', y = (n.match(/\b20\d\d\b/) || [])[0];
      if (n && !f.titulo.value.trim()) f.titulo.value = n.slice(0, 120);
      if (y) { f.desde.value = y + '-01-01'; f.hasta.value = y + '-12-31'; }
    };
  };
  activarResol();
  $('vistaH').querySelectorAll('[data-quita]').forEach(function (b) {
    b.onclick = function () {
      if (!b.dataset.si) { b.dataset.si = 1; b.textContent = 'Confirmar'; return; }
      b.disabled = true;
      pedir('quitarResolucion', { id: b.dataset.quita }).then(function (d) { datosH = d; avisar('Resolución quitada'); })
        .catch(function (e) { if (!e.reingresar) avisar(e.message); if (e.conflicto) homeoffice(); }).then(function () { if (perfil && actual() === 'homeoffice') dibujarHome(); });
    };
  });
  $('vistaH').querySelectorAll('[data-n]').forEach(function (b) {
    b.onclick = function () {
      if (!b.dataset.si) { b.dataset.si = 1; b.textContent = 'Confirmar'; return; } // primer toque: pide confirmación en el mismo botón
      var f = datosH.fechas[+b.dataset.n]; b.disabled = true;
      pedir('borrarFecha', { desde: f.desde, hasta: f.hasta, tipo: f.tipo }).then(function (d) { datosH = d; dibujarMenu(); avisar('Fecha borrada'); })
        .catch(function (e) { if (!e.reingresar) avisar(e.message); }).then(function () { if (perfil && actual() === 'homeoffice') dibujarHome(); });
    };
  });
}

/* ===== Licencias ===== */
function editaL() { return permiso('licencias').nivel === 'Ver y editar'; }
function licencias() {
  if (datosL) dibujarLicencias(); else $('cuerpo').innerHTML = '<p class="gris">Cargando licencias…</p>';
  pedir('licencias').then(function (d) { datosL = d; dibujarMenu(); if (actual() === 'licencias' && $('capa').hidden) dibujarLicencias(); })
    .catch(function (e) { if (!e.reingresar && actual() === 'licencias') $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudieron cargar las licencias</b><p>' + esc(e.message) + '</p></div>'; });
}
function lapso(l) {
  if (l.Hasta) return periodo(l.Desde, l.Hasta);
  return 'desde el ' + periodo(l.Desde, l.Desde) + ', hasta nuevo aviso';
}
function dibujarLicencias() {
  $('cuerpo').innerHTML = '<div class="tabs" role="tablist">' + [['lista', 'Lista'], ['calendario', 'Calendario']].map(function (t) {
    return '<button type="button" class="tab" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === vistaL) + '">' + t[1] + '</button>';
  }).join('') + '</div><div id="vistaL"></div>';
  $('cuerpo').querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { vistaL = b.dataset.t; dibujarLicencias(); }; });
  if (vistaL === 'calendario') verCalendario(); else verLicencias();
}
function abrirLicencia(b) { fichaLicencia(datosL.licencias.filter(function (l) { return l.id === b.dataset.id; })[0]); }
/** Un mes, de lunes a viernes. Cada licencia es una barra que cruza los días que abarca. */
function verCalendario() {
  var hoy = hoyIso(), ed = editaL(); if (!mesL) mesL = hoy.slice(0, 7);
  var a = +mesL.slice(0, 4), m = +mesL.slice(5), ultimo = aIso(new Date(Date.UTC(a, m, 0))), semanas = '';
  var gente = []; datosL.licencias.forEach(function (l) { if (gente.indexOf(l.persona) < 0) gente.push(l.persona); }); gente.sort(); // cada persona conserva su color
  function otro(n) { return aIso(new Date(Date.UTC(a, m - 1 + n, 1))).slice(0, 7); }
  var lunes = mas(mesL + '-01', -((new Date(mesL + '-01T00:00:00Z').getUTCDay() + 6) % 7));
  if (mas(lunes, 4) < mesL + '-01') lunes = mas(lunes, 7);
  for (; lunes <= ultimo; lunes = mas(lunes, 7)) {
    var dias = DIAS.map(function (d, i) { return mas(lunes, i); });
    var enSemana = datosL.licencias.filter(function (l) { return l.Desde <= dias[4] && (!l.Hasta || l.Hasta >= dias[0]); }).sort(function (x, y) { return x.Desde < y.Desde ? -1 : 1; });
    var turno = datosL.fechas.some(function (f) { return f.tipo === 'Turno' && f.desde <= dias[4] && f.hasta >= dias[0]; });
    semanas += '<div class="sem">' + dias.map(function (f, i) {
      var libre = datosL.fechas.filter(function (x) { return x.tipo === 'No laborable' && x.desde <= f && x.hasta >= f; })[0];
      return '<div class="cel' + (f.slice(0, 7) !== mesL ? ' fuera' : '') + (f === hoy ? ' hoy' : '') + (libre ? ' libre' : '') + '" style="grid-column:' + (i + 1) + '"><b>' + (+f.slice(8)) + '</b>' + (libre ? '<span>' + esc(libre.detalle || 'No laborable') + '</span>' : turno && i === 0 ? '<span class="tur">Turno</span>' : '') + '</div>';
    }).join('') + enSemana.map(function (l, n) {
      var i = dias.filter(function (f) { return f < l.Desde; }).length, j = l.Hasta ? dias.filter(function (f) { return f <= l.Hasta; }).length : 5;
      var cl = 'barra-l p' + gente.indexOf(l.persona) % 6 + (l.Desde < dias[0] ? ' viene' : '') + (!l.Hasta || l.Hasta > mas(dias[4], 2) ? ' sigue' : ''), st = ' style="grid-column:' + (i + 1) + '/' + (j + 1) + ';grid-row:' + (n + 2) + '" title="' + esc(l.persona + ': ' + lapso(l)) + '"';
      return ed ? '<button type="button" class="' + cl + '" data-id="' + esc(l.id) + '"' + st + '>' + esc(l.alias) + '</button>' : '<span class="' + cl + '"' + st + '>' + esc(l.alias) + '</span>';
    }).join('') + '</div>';
  }
  var nombre = MESES[m - 1] + ' de ' + a;
  $('vistaL').innerHTML = '<div class="fila-h"><button type="button" class="btn flecha" id="antesL" aria-label="Mes anterior">' + icono('plegar') + '</button><b class="semana" aria-live="polite">' + nombre.charAt(0).toUpperCase() + nombre.slice(1) + '</b><button type="button" class="btn flecha sig" id="sigL" aria-label="Mes siguiente">' + icono('plegar') + '</button>' +
    (mesL !== hoy.slice(0, 7) ? '<button type="button" class="btn" id="hoyL">Volver a este mes</button>' : '') + (ed ? '<button type="button" class="btn pri der" id="altaL">Cargar licencia</button>' : '') + '</div>' +
    '<div class="mes"><div class="sem cab">' + DIAS.map(function (d) { return '<div><span class="largo">' + d + '</span><span class="corto">' + d.slice(0, 3) + '</span></div>'; }).join('') + '</div>' + semanas + '</div>';
  $('antesL').onclick = function () { mesL = otro(-1); verCalendario(); $('antesL').focus(); };
  $('sigL').onclick = function () { mesL = otro(1); verCalendario(); $('sigL').focus(); };
  if ($('hoyL')) $('hoyL').onclick = function () { mesL = null; verCalendario(); };
  if (ed) $('altaL').onclick = function () { fichaLicencia(null); };
  $('vistaL').querySelectorAll('button.barra-l').forEach(function (b) { b.onclick = function () { abrirLicencia(b); }; });
}
function verLicencias() {
  var hoy = hoyIso(), ed = editaL(), solo = permiso('licencias').nivel === 'Lo propio';
  function orden(a, b) { return a.Desde < b.Desde ? -1 : 1; }
  var vig = datosL.licencias.filter(function (l) { return l.Desde <= hoy && (!l.Hasta || l.Hasta >= hoy); }).sort(orden),
    prox = datosL.licencias.filter(function (l) { return l.Desde > hoy; }).sort(orden),
    ant = datosL.licencias.filter(function (l) { return l.Hasta && l.Hasta < hoy; }).sort(orden).reverse();
  function estado(l) {
    var ref = l.Desde > hoy ? l.Desde : l.Hasta, n = ref ? Math.round((new Date(ref) - new Date(hoy)) / 86400000) : 0;
    if (l.Desde > hoy) return '<span class="pill info">Empieza ' + (n === 1 ? 'mañana' : 'en ' + n + ' días') + '</span>';
    if (!l.Hasta) return '<span class="pill warn">Hasta nuevo aviso</span>';
    return l.Hasta < hoy ? '' : '<span class="pill warn">' + (n === 0 ? 'Termina hoy' : n === 1 ? 'Termina mañana' : 'Termina en ' + n + ' días') + '</span>';
  }
  function tabla(titulo, x, vacio) {
    if (!x.length && !vacio) return '';
    return '<h2 class="sub-h">' + titulo + '</h2>' + (x.length ? '<div class="tabla"><table class="lics"><tbody>' + x.map(function (l) {
      var res = l.Enlace ? '<a href="' + esc(l.Enlace) + '" target="_blank" rel="noopener">' + esc(l['Resolución'] || 'Ver resolución') + '</a>' : esc(l['Resolución']);
      return '<tr><td>' + (ed ? '<button type="button" class="lnk" data-id="' + esc(l.id) + '">' + esc(l.persona) + '</button>' : '<b>' + esc(l.persona) + '</b>') + '</td><td>' + (l.Hasta ? lapso(l) : 'Desde el ' + periodo(l.Desde, l.Desde)) + ' ' + estado(l) + '</td><td>' + [esc(l.Motivo), res].filter(String).join(' · ') + (l.Observaciones ? '<div class="gris chico">' + esc(l.Observaciones) + '</div>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="gris" style="margin:0">' + vacio + '</p>');
  }
  $('vistaL').innerHTML = '<div class="fila-h"><span class="gris">' + (solo ? 'Tus licencias.' : 'Los días de licencia también se ven en la grilla de Home office y turnos, sin el motivo.') + '</span>' + (ed ? '<button type="button" class="btn pri der" id="altaL">Cargar licencia</button>' : '') + '</div>' +
    tabla('Vigentes', vig, solo ? 'No tenés licencias vigentes.' : 'Hoy no hay nadie de licencia.') + tabla('Próximas', prox) + tabla('Anteriores', ant);
  if (ed) $('altaL').onclick = function () { fichaLicencia(null); };
  $('vistaL').querySelectorAll('.lnk').forEach(function (b) { b.onclick = function () { abrirLicencia(b); }; });
}
function fichaLicencia(l) {
  var v = l || {}, campos = ['Motivo', 'Desde', 'Hasta', 'Resolución', 'Enlace', 'Observaciones'];
  function campo(n, tipo, cl, ayuda) { return '<label class="c' + (cl || '') + '">' + n + (ayuda ? ' <span class="ayuda">' + ayuda + '</span>' : '') + '<input type="' + tipo + '" name="' + n + '" maxlength="500" autocomplete="off" value="' + esc(v[n]) + '"></label>'; }
  abrirCapa('<form class="ficha" role="dialog" aria-label="Licencia" novalidate><h2>' + (l ? 'Licencia de ' + esc(l.persona) : 'Cargar licencia') + '</h2><div class="campos">' +
    (l ? '' : '<label class="c ancho">Persona<select name="idPersona"><option value="">Elegir</option>' + datosL.personas.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + '</option>'; }).join('') + '</select></label>') +
    campo('Desde', 'date') + campo('Hasta', 'date') + '<p class="gris chico ancho" style="margin:-6px 0 0">Dejá "Hasta" vacío si es hasta nuevo aviso.</p>' +
    campo('Motivo', 'text', ' ancho', '(opcional)') + campo('Resolución', 'text', ' ancho', '(opcional)') + campo('Enlace', 'url', ' ancho', 'a la resolución (opcional)') + campo('Observaciones', 'text', ' ancho', '(opcional)') +
    '</div><div class="pie"><div class="err" role="alert" hidden></div>' + (l ? '<button type="button" class="btn borrar" data-b>Borrar</button>' : '') + '<button type="button" class="btn" data-x>Cancelar</button><button type="submit" class="btn pri">Guardar</button></div></form>');
  var f = $('capa').firstChild, err = f.querySelector('.err'), botones = f.querySelectorAll('.pie button'), b = f.querySelector('[data-b]'), antes = {};
  campos.forEach(function (c) { antes[c] = v[c] || ''; });
  function mandar(accion, datos, ok) {
    botones.forEach(function (x) { x.disabled = true; }); err.hidden = true;
    pedir(accion, datos).then(function (d) { datosL = d; cerrarCapa(); dibujarMenu(); dibujarLicencias(); avisar(ok); })
      .catch(function (e) { err.textContent = e.message; err.hidden = false; botones.forEach(function (x) { x.disabled = false; }); });
  }
  f.querySelector('[data-x]').onclick = cerrarCapa;
  if (b) b.onclick = function () { if (b.dataset.si) mandar('borrarLicencia', { id: l.id, antes: antes }, 'Licencia borrada'); else { b.dataset.si = 1; b.textContent = 'Confirmar borrado'; } };
  f.onsubmit = function (ev) {
    ev.preventDefault();
    if (!l && !f.idPersona.value) { err.textContent = 'Elegí la persona.'; err.hidden = false; return; }
    var datos = {}; campos.forEach(function (c) { datos[c] = f.querySelector('[name="' + c + '"]').value.trim(); });
    mandar('guardarLicencia', { id: l ? l.id : '', idPersona: l ? '' : f.idPersona.value, antes: antes, datos: datos }, 'Licencia guardada');
  };
}

/* ===== Audiencias ===== */
var datosA = null, vistaA = 'dia', enCompacta = true, // la primera vez, compacta; después, como la dejó la persona
   diaA = null, filtroA = { persona: '', juz: '' }, ocupadoA = false, correoA = { texto: '', mal: false, corriendo: false };
var EXT_AUD = '1.1.0'; // primera versión de la extensión que lee el mail de audiencias

function editaA() { return permiso('audiencias').nivel === 'Ver y editar'; }
function hm(h) { return String(h).replace(/^0/, ''); }
function ahoraA() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function habilA(iso, paso) { do { iso = mas(iso, paso); } while ([0, 6].indexOf(new Date(iso + 'T00:00:00Z').getUTCDay()) >= 0); return iso; }
function diaLargo(iso) { return ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(iso + 'T00:00:00Z').getUTCDay()]; }
function cuandoA(iso) { var hoy = hoyIso(); return iso === hoy ? 'hoy' : iso === mas(hoy, 1) ? 'mañana' : 'el ' + diaLargo(iso); }

/** Aviso del menú: las propias, las que falta asignar y las fichas que faltan. Las de hoy que ya pasaron no cuentan. */
function avisoAudiencias() {
  if (!permiso('audiencias') || !perfil.audiencias) return null;
  var hoy = hoyIso(), h = ahoraA(), l = perfil.audiencias.filter(function (a) { return a.Fecha > hoy || (a.Fecha === hoy && a.Hora >= h); }), t = [];
  var mias = l.filter(function (a) { return a.mia; }), dia = mias.length && mias[0].Fecha, ed = editaA();
  var sin = ed ? l.filter(function (a) { return !a.asignada; }) : [], fichas = l.filter(function (a) { return a.falta && !a.noVamos && (ed || a.mia); }).length;
  if (dia) t.push('Tenés ' + mias.filter(function (a) { return a.Fecha === dia; }).length + ' ' + cuandoA(dia));
  if (sin.length) t.push(sin.length + ' sin asignar');
  if (fichas) t.push(fichas === 1 ? 'falta 1 ficha' : 'faltan ' + fichas + ' fichas');
  if (!t.length) return null;
  var x = t.join(', ');
  return { clase: dia === hoy || sin.some(function (a) { return a.Fecha === hoy; }) ? 'ya' : 'prox', texto: x.charAt(0).toUpperCase() + x.slice(1) };
}

/* ----- Datos ----- */
function semanaA() { var l = lunesDe(diaA), s = new Date(diaA + 'T00:00:00Z').getUTCDay(); if (s === 0 || s === 6) l = mas(diaA, s === 6 ? -5 : -6); return { desde: l, hasta: mas(l, 6) }; }
function recibirA(d) {
  datosA = d; perfil.audiencias = d.proximas; avisos();
  if (actual() === 'audiencias') dibujarAudiencias();
}
function pedirA(accion, datos) { return pedir(accion, Object.assign(semanaA(), datos)); }
function audiencias() {
  if (!diaA) diaA = primerDiaA();
  if (datosA) dibujarAudiencias(); else $('cuerpo').innerHTML = '<p class="gris">Cargando audiencias…</p>';
  traerA();
}
function traerA() {
  var pedida = diaA;
  return pedirA('audiencias').then(function (d) { if (pedida === diaA && !ocupadoA) recibirA(d); return d; })
    .catch(function (e) { if (!e.reingresar && actual() === 'audiencias') $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudieron cargar las audiencias</b><p>' + esc(e.message) + '</p></div>'; });
}
function irDiaA(iso) { diaA = iso; if (iso < datosA.desde || iso > datosA.hasta) { $('vistaA').innerHTML = '<p class="gris">Cargando…</p>'; traerA(); } else dibujarAudiencias(); }
/** Cambios: se guarda, se muestra lo que devuelve el servidor y, si otra persona cambió algo, se vuelve a leer. */
function mandarA(accion, datos, ok) {
  ocupadoA = true; $('cuerpo').querySelectorAll('.pag-a button,.pag-a select').forEach(function (b) { b.disabled = true; });
  return pedirA(accion, datos).then(function (d) { ocupadoA = false; if (d.dia) diaA = d.dia; recibirA(d); if (ok) avisar(ok); return d; })
    .catch(function (e) { ocupadoA = false; if (e.reingresar) throw e; if (actual() === 'audiencias') dibujarAudiencias(); if (e.conflicto) traerA(); throw e; });
}

/* ----- Personas ----- */
function personaA(id) { return datosA.personas.filter(function (p) { return p.id === id; })[0]; }
/** Clase con el color de la persona: siempre el mismo para cada una de las marcadas para ir a audiencias. */
function colorA(id) {
  if (!id) return 'c-sin'; if (id === 'NO') return 'c-no';
  var i = datosA.personas.filter(function (p) { return p.va; }).map(function (p) { return p.id; }).indexOf(id);
  return i < 0 ? 'c-otro' : 'c' + i % 8;
}
function avatarA(id, alias) { return '<span class="ava" aria-hidden="true">' + (!id ? '?' : id === 'NO' ? '–' : esc(String(alias).replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 2))) + '</span>'; }
function enPersonaA(a) { return a.Modalidad === 'Presencial' || a.Modalidad === 'Mixta'; }
/** Por qué no podría ir: licencia, home office u otra audiencia a la misma hora. */
function impideA(a, id) {
  var g = (datosA.dias[a.Fecha] || {}).gente; if (!g || !id || id === 'NO') return '';
  if (g[id] === 'Licencia') return 'de licencia';
  if (g[id] === 'Remoto' && enPersonaA(a)) return 'home office';
  var otra = datosA.audiencias.filter(function (x) { return x !== a && x.Fecha === a.Fecha && x.Hora === a.Hora && x.asignado === id && !(x['Expte.'] && x['Expte.'] === a['Expte.']) && x['Carátula'] !== a['Carátula']; })[0];
  return otra ? 'tiene otra a las ' + hm(a.Hora) : '';
}
function selectorA(a) {
  function op(p) { var n = impideA(a, p.id); return '<option value="' + esc(p.id) + '"' + (p.id === a.asignado ? ' selected' : '') + '>' + esc(p.alias + (n && p.id !== a.asignado ? ' · ' + n : '')) + '</option>'; }
  function grupo(t, l) { return l.length ? '<optgroup label="' + t + '">' + l.map(op).join('') + '</optgroup>' : ''; }
  var l = datosA.personas.filter(function (p) { return p.va || p.id === a.asignado; }), libres = l.filter(function (p) { return !impideA(a, p.id); }), no = l.filter(function (p) { return impideA(a, p.id); });
  if (a.asignado && a.asignado !== 'NO' && !personaA(a.asignado)) no.unshift({ id: a.asignado, alias: a.quien });
  return '<select data-q="' + esc(a.id) + '" aria-label="Quién va a la de las ' + hm(a.Hora) + '" title="Elegir quién va"><option value="">' + ((datosA.propuesta[a.id] || {}).persona ? 'Elegir a otro…' : 'Sin asignar') + '</option><option value="NO"' + (a.asignado === 'NO' ? ' selected' : '') + '>No vamos</option>' +
    grupo('Libres', libres) + grupo('Con algún impedimento', no) + '</select>';
}

/* ----- Pantalla ----- */
function filtradasA(l) {
  return l.filter(function (a) { return (!filtroA.persona || (filtroA.persona === 'sin' ? !a.asignado : a.asignado === filtroA.persona)) && (!filtroA.juz || a.Juzgado === filtroA.juz); });
}
function dibujarAudiencias() {
  var sem = semanaA(), dia = vistaA === 'dia', compacta = enCompacta, hoy = hoyIso(), ed = editaA(), y = $('cuerpo').scrollTop;
  var delDia = datosA.audiencias.filter(function (a) { return a.Fecha === diaA; }), base = dia ? delDia : datosA.audiencias, juz = {}, con = {};
  base.forEach(function (a) { if (a.Juzgado) juz[a.Juzgado] = 1; if (a.asignado) con[a.asignado] = a.quien; });
  if (filtroA.juz && !juz[filtroA.juz]) juz[filtroA.juz] = 1;
  if (filtroA.persona && filtroA.persona !== 'sin' && !con[filtroA.persona]) con[filtroA.persona] = (personaA(filtroA.persona) || {}).alias || 'Otra persona';
  var aceptar = dia ? delDia.filter(function (a) { return !a.asignado && (datosA.propuesta[a.id] || {}).persona; }) : [];
  function op(v, t, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  $('cuerpo').innerHTML = '<div class="pag-a' + (dia && compacta ? ' compacta' : '') + '">' + (ed ? '<div class="banda"><span class="est-b" id="correoA"></span><button type="button" class="btn" id="buscarA">Buscar el mail</button><button type="button" class="btn" id="pegarA">Pegar un mail</button><button type="button" class="btn" id="nuevaA">Agregar audiencia</button></div>' : '') +
    '<div class="fila-h"><div class="modos" role="group" aria-label="Vista">' + [['dia', 'Día'], ['semana', 'Semana']].map(function (v) { return '<button type="button" data-v="' + v[0] + '" aria-pressed="' + (v[0] === vistaA) + '">' + v[1] + '</button>'; }).join('') + '</div>' +
    (dia ? '<button type="button" class="btn" id="compactaA" aria-pressed="' + compacta + '" title="Más audiencias a la vista, en renglones más bajos">Compacta</button>' : '') + '<i class="corte"></i>' +
    '<button type="button" class="btn flecha" id="antesA" aria-label="Anterior">' + icono('plegar') + '</button><label class="semana elegir" title="Elegir el día en un calendario"><b aria-live="polite">' + (dia ? esc(diaLargo(diaA).charAt(0).toUpperCase() + diaLargo(diaA).slice(1)) + ' ' + periodo(diaA, diaA) : periodo(sem.desde, mas(sem.desde, 4))) + '</b><input type="date" id="fechaA" aria-label="Elegir el día" value="' + diaA + '"></label><button type="button" class="btn flecha sig" id="sigA" aria-label="Siguiente">' + icono('plegar') + '</button>' +
    ((dia ? diaA !== hoy : hoy < sem.desde || hoy > sem.hasta) ? '<button type="button" class="btn" id="hoyA">Hoy</button>' : '') +
    '<div class="filtros der"><select id="perA" aria-label="Filtrar por persona">' + op('', 'Todas las personas', !filtroA.persona) + op('sin', 'Sin asignar', filtroA.persona === 'sin') + Object.keys(con).sort(function (a, b) { return con[a] < con[b] ? -1 : 1; }).map(function (k) { return op(k, con[k], filtroA.persona === k); }).join('') + '</select>' +
    '<select id="juzA" aria-label="Filtrar por juzgado">' + op('', 'Todos los juzgados', !filtroA.juz) + Object.keys(juz).sort(function (a, b) { return parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10); }).map(function (j) { return op(j, 'Juzgado ' + j, filtroA.juz === j); }).join('') + '</select></div></div>' +
    (dia ? resumenA(delDia, aceptar.length) : '') + '<div id="vistaA">' + (dia ? listaA(delDia) : grillaA(sem)) + '</div></div>';
  $('cuerpo').scrollTop = y; estadoCorreoA();
  if (ed) { $('buscarA').onclick = buscarMailAud; $('pegarA').onclick = pegarMailA; $('nuevaA').onclick = function () { fichaA(null); }; }
  function mover(n) { irDiaA(dia ? habilA(diaA, n) : mas(sem.desde, 7 * n)); }
  $('antesA').onclick = function () { mover(-1); if ($('antesA')) $('antesA').focus(); }; $('sigA').onclick = function () { mover(1); if ($('sigA')) $('sigA').focus(); };
  if ($('compactaA')) $('compactaA').onclick = function () { enCompacta = !enCompacta; dibujarAudiencias(); $('compactaA').focus(); };
  $('fechaA').onclick = function () { try { this.showPicker(); } catch (e) { /* se abre solo o se escribe */ } };
  $('fechaA').onchange = function () { if (!/^20\d\d-/.test(this.value)) return; var d = new Date(this.value + 'T00:00:00Z').getUTCDay(); irDiaA(d === 0 || d === 6 ? habilA(this.value, 1) : this.value); };
  if ($('sinFiltroA')) $('sinFiltroA').onclick = function () { filtroA = { persona: '', juz: '' }; dibujarAudiencias(); };
  if ($('hoyA')) $('hoyA').onclick = function () { irDiaA(hoy); };
  $('perA').onchange = function () { filtroA.persona = this.value; dibujarAudiencias(); $('perA').focus(); };
  $('juzA').onchange = function () { filtroA.juz = this.value; dibujarAudiencias(); $('juzA').focus(); };
  $('cuerpo').querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { vistaA = b.dataset.v; dibujarAudiencias(); $('cuerpo').querySelector('[data-v=' + vistaA + ']').focus(); }; });
  $('cuerpo').querySelectorAll('[data-dia]').forEach(function (b) { b.onclick = function () { vistaA = 'dia'; diaA = b.dataset.dia; dibujarAudiencias(); }; });
  function de(id) { return datosA.audiencias.filter(function (a) { return a.id === id; })[0]; }
  function asignar(l, t) { mandarA('audienciasAsignar', { cambios: l }, t).catch(function (e) { if (!e.reingresar) avisar(e.message); }); }
  $('cuerpo').querySelectorAll('[data-q]').forEach(function (s) {
    s.onchange = function () { var a = de(s.dataset.q), p = personaA(s.value); asignar([{ id: a.id, antes: a.asignado, persona: s.value }], hm(a.Hora) + ': ' + (p ? 'va ' + p.alias : s.value ? 'no vamos' : 'sin asignar')); };
  });
  $('cuerpo').querySelectorAll('[data-ok]').forEach(function (b) { b.onclick = function () { var a = de(b.dataset.ok), p = datosA.propuesta[a.id].persona; asignar([{ id: a.id, antes: '', persona: p }], hm(a.Hora) + ': va ' + personaA(p).alias); }; });
  $('cuerpo').querySelectorAll('[data-per]').forEach(function (b) { b.onclick = function () { var k = b.dataset.per; filtroA.persona = filtroA.persona === k ? '' : k; dibujarAudiencias(); $('cuerpo').querySelector('[data-per="' + k + '"]').focus(); }; });
  $('cuerpo').querySelectorAll('[data-ed]').forEach(function (b) { b.onclick = function () { fichaA(de(b.dataset.ed)); }; });
  $('cuerpo').querySelectorAll('[data-res]').forEach(function (b) { b.onclick = function () { ventanaResA(de(b.dataset.res)); }; });
  $('cuerpo').querySelectorAll('[data-copiar]').forEach(function (b) { b.onclick = function () { copiarA(b.dataset.copiar, 'Copiado: ' + b.dataset.copiar); }; });
  if ($('todasA')) $('todasA').onclick = function () { asignar(aceptar.map(function (a) { return { id: a.id, antes: '', persona: datosA.propuesta[a.id].persona }; }), 'Reparto confirmado'); };
  if ($('wspA')) $('wspA').onclick = function () { copiarA(whatsappA(delDia), 'Copiado. Pegalo en WhatsApp.'); };
  if ($('webA')) $('webA').onclick = function () { crearEnWebA(delDia); };
}
/** Transición: copia el día a la carpeta y la planilla que lee la Web de audiencias. */
function crearEnWebA(l) {
  var dia = diaA, sin = l.filter(function (a) { return !a.asignado; }).length, creando = false;
  var f = ventanaM('Crear en la Web de audiencias', '<p class="ancho" style="margin:0">Se copian ' + cuantos(l.length, 'audiencia', 'audiencias') + ' del ' + esc(diaLargo(dia)) + ' ' + (+dia.slice(8)) + '/' + (+dia.slice(5, 7)) + ', con sus fichas, a la carpeta de siempre.</p>' +
    (sin ? '<p class="ancho" style="margin:0"><b>' + (sin === 1 ? 'Hay 1 sin confirmar quién va: pasa' : 'Hay ' + sin + ' sin confirmar quién va: pasan') + ' con el asignado vacío.</b></p>' : ''), 'Crear', function () {
    if (creando) return;
    creando = true; var b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Creando…'; f.querySelector('.err').hidden = true;
    pedir('audienciasCopiar', { fecha: dia, breve: true }).then(function (r) {
      if (!f.isConnected) { avisar(r.ya ? 'Ese día ya estaba creado.' : 'Audiencias creadas en la web.'); return; }
      f.querySelector('.campos').innerHTML = '<p class="ancho" style="margin:0">' + (r.ya ? 'Ese día <b>ya estaba creado</b>, así que no se tocó nada. Los cambios se hacen en esa planilla o en la web.' : '<b>Listo.</b> ' + (r.cuantas === 1 ? 'Se creó 1 audiencia.' : 'Se crearon ' + r.cuantas + ' audiencias.')) + '</p>' +
        (r.sinCopiar && r.sinCopiar.length ? '<p class="ancho" style="margin:0">No se pudieron copiar estas fichas y quedó el enlace original: ' + r.sinCopiar.map(esc).join(', ') + '.</p>' : '') +
        '<p class="ancho" style="margin:0">' + (r.web ? enlaceA(r.web, 'Abrir la web', 'btn pri') + ' ' : '') + enlaceA(r.enlace, 'Abrir la planilla', 'btn') + '</p>';
      b.remove(); f.querySelector('[data-x]').textContent = 'Cerrar';
    }).catch(function (e) {
      if (e.reingresar) return;
      creando = false; b.disabled = false; b.textContent = 'Crear'; var x = f.querySelector('.err'); x.textContent = e.message; x.hidden = false;
    });
  });
}
function copiarA(t, ok) {
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { avisar(ok); }, function () {
    ventanaM('Copiar', '<textarea class="ancho" rows="14" readonly>' + esc(t) + '</textarea>', 'Listo', function () { cerrarCapa(); }).querySelector('textarea').select();
  });
}
function resumenA(l, n) {
  var d = datosA.dias[diaA] || {}, ed = editaA(), c = {}, van = l.filter(function (a) { return a.asignado !== 'NO'; }), sin = l.filter(function (a) { return !a.asignado; }).length, fichas = van.filter(function (a) { return a.Ficha === 'Pendiente'; }).length;
  van.forEach(function (a) { if (a.asignado) { c[a.asignado] = c[a.asignado] || { n: 0, quien: a.quien }; c[a.asignado].n++; } });
  return (d.turno ? '<div class="cartel turno"><b>Semana de turno</b></div>' : '') + (d.libre ? '<div class="cartel">No laborable: ' + esc(d.libre) + '</div>' : '') +
    (d.avisos || []).filter(function (t) { return !enCompacta || !/^les env[ií]o el listado de audiencias[^.]*:?\s*$/i.test(t); }).map(function (t) { return '<div class="cartel">' + esc(t) + '</div>'; }).join('') +
    (ed && (d.sueltas || []).length ? '<div class="cartel aviso-a"><b>Fichas que no supe a qué audiencia corresponden:</b> ' + d.sueltas.map(function (x) { return enlaceA(x.enlace, x.nombre); }).join(', ') + '. Copiá el enlace y agregalo con ✎.</div>' : '') +
    (l.length ? '<div class="resumen-a"><span><b>' + cuantos(l.length, 'audiencia') + '</b></span>' + Object.keys(c).sort(function (a, b) { return c[b].n - c[a].n; }).map(function (k) { return '<button type="button" class="va chica ' + colorA(k) + '" data-per="' + esc(k) + '" aria-pressed="' + (filtroA.persona === k) + '" title="' + (filtroA.persona === k ? 'Ver todas' : 'Ver solo las de ' + esc(c[k].quien)) + '">' + avatarA(k, c[k].quien) + esc(c[k].quien) + ' <b>' + c[k].n + '</b></button>'; }).join('') +
      (sin ? '<span class="pill warn">' + sin + ' sin asignar</span>' : '') + (fichas ? '<span class="pill crit">' + (fichas === 1 ? 'Falta 1 ficha' : 'Faltan ' + fichas + ' fichas') + '</span>' : '') +
      '<span class="der">' + (ed && n ? '<button type="button" class="btn ok" id="todasA">Confirmar reparto (' + n + ')</button> ' : '') + '<button type="button" class="btn" id="wspA">Copiar para WhatsApp</button>' + (ed ? ' <button type="button" class="btn" id="webA" title="Crea la carpeta, las fichas y la planilla del día en la Web de audiencias">Crear en la web</button>' : '') + '</span></div>' : '');
}
function enlaceA(url, t, cl) { return /^https:\/\//.test(url) ? '<a' + (cl ? ' class="' + cl + '"' : '') + ' target="_blank" rel="noopener" href="' + esc(url) + '">' + t + '</a>' : t; }
/** Los archivos de una audiencia con lo que dice su botón: primero la ficha y después los anexos, en orden. */
function rotulosA(archivos) {
  var n = 0;
  return archivos.map(function (x) { return { x: x, anexo: (x.nombre.match(/anexo\s*\d*(?=\.\w+$|\s*$)/i) || [''])[0].replace(/\s+/g, ' ').toLowerCase() }; }).sort(function (p, q) { return p.anexo.localeCompare(q.anexo, 'es', { numeric: true }); })
    .map(function (o) { o.t = o.anexo ? 'A' + esc(o.anexo.slice(1)) : ++n > 1 ? 'Ficha ' + n : 'Ver ficha'; return o; });
}
/** Dirección del juzgado o indicación escrita: lo que no es un enlace para conectarse. */
function lugarA(a) { return /^(Zoom \d+$|https:\/\/)/.test(a['Conexión']) ? '' : a['Conexión']; }
function conexionA(a) {
  var c = a['Conexión'], z = c.match(/^Zoom (\d+)$/), r = '';
  if (z) r = enlaceA('https://zoom.us/j/' + z[1], 'Entrar a Zoom', 'btn mini pri');
  else if (/^https:\/\//.test(c)) r = enlaceA(c, /meet\.google/.test(c) ? 'Entrar a Meet' : 'Entrar', 'btn mini pri');
  if (z) r += ' <button type="button" class="lnk cod" data-copiar="' + z[1] + '" title="Copiar el ID">ID ' + z[1].replace(/(\d{3})(\d{3,4})(\d{4})$/, '$1 $2 $3') + '</button>';
  if (a['Código']) r += ' <button type="button" class="lnk cod" data-copiar="' + esc(a['Código']) + '" title="Copiar el código">Código ' + esc(a['Código']) + '</button>';
  return r;
}
function listaA(todas) {
  var l = filtradasA(todas), ed = editaA(), hoy = hoyIso(), h = ahoraA(), previa = '';
  if (!l.length) return '<div class="vacio"><b>' + (todas.length ? 'Ninguna audiencia coincide con el filtro' : 'No hay audiencias cargadas para este día') + '</b>' + (todas.length ? '<p><button type="button" class="btn" id="sinFiltroA">Ver todas</button></p>' : '') + (todas.length || !ed ? '' : '<p>Tocá "Buscar el mail" con el webmail abierto en esta PC. También podés pegar el mail o agregarlas a mano.</p>') + '</div>';
  return '<div class="lista-a">' + l.map(function (a) {
    var p = !a.asignado && datosA.propuesta[a.id], q = p && personaA(p.persona), mal = impideA(a, a.asignado), pasada = a.Fecha < hoy || (a.Fecha === hoy && a.Hora < h), hora = a.Hora !== previa; previa = a.Hora;
    var quien = ed ? (q ? '<div class="va propuesta ' + colorA(q.id) + '" title="' + esc(p.motivo || '') + '">' + avatarA(q.id, q.alias) + '<span class="n-va"><small>Propuesta</small><b>' + esc(q.alias) + '</b></span><button type="button" class="btn mini ok" data-ok="' + esc(a.id) + '">Confirmar</button></div>' + selectorA(a) :
      '<div class="va ' + colorA(a.asignado) + '">' + avatarA(a.asignado, a.quien) + selectorA(a) + '</div>') +
      (p ? '<p class="motivo">' + esc(p.motivo) + '</p>' : mal ? '<p class="motivo mal">Atención: ' + esc(a.quien) + ', ' + esc(mal) + '.</p>' : '') :
      '<div class="va ' + colorA(a.asignado) + '">' + avatarA(a.asignado, a.quien) + '<span class="n-va"><b>' + esc(a.mia ? 'Vas vos' : a.asignado ? a.quien : 'Sin asignar') + '</b></span></div>';
    var fichas = rotulosA(a.archivos).map(function (o) { return enlaceA(o.x.enlace, o.t, 'btn mini'); }).join(' ') || (a.Ficha === 'Pendiente' ? '<span class="pill crit">Ficha pendiente</span>' : a.Ficha === 'Hay' ? '<span class="pill">Ficha en el mail</span>' : '');
    return '<article class="aud' + (hora ? ' con-hora' : '') + (pasada ? ' pasada' : '') + (a.asignado === 'NO' ? ' no' : '') + ' ' + colorA(a.asignado) + '"><div class="hora">' + hm(a.Hora) + '<span class="pill ' + (a.Modalidad === 'Virtual' ? 'info' : a.Modalidad === 'Presencial' ? 'good' : 'warn') + '">' + esc(a.Modalidad) + '</span>' + (a.Juzgado ? '<span class="juz">Jdo. ' + esc(a.Juzgado) + '</span>' : '') + (lugarA(a) ? '<span class="lugar">' + esc(lugarA(a)) + '</span>' : '') + (a['Teléfono'] ? '<span class="lugar">Tel. ' + a['Teléfono'].split(' / ').map(function (t) { return '<span class="tel">' + esc(t) + '</span>'; }).join(' / ') + '</span>' : '') +
      '</div><div class="cuerpo-a"><h3>' + (a['Expte.'] ? '<span class="nro">' + esc(a['Expte.']) + '</span>' : '') + '<span class="car"><span class="tit">' + esc(a['Carátula']) + '</span>' + (a.Despachante ? ' <span class="desp" title="Despachante">(' + esc(a.Despachante) + ')</span>' : '') + (ed ? ' <button type="button" class="ico" data-ed="' + esc(a.id) + '" title="Corregir" aria-label="Corregir la de las ' + hm(a.Hora) + '">✎</button>' : '') + '</span></h3>' +
      (a.Objeto ? '<div class="meta">' + esc(a.Objeto) + '</div>' : '') +
      '<div class="meta">' + [conexionA(a), fichas, pasada && !a.res && a.asignado !== 'NO' && (ed || a.mia) ? '<button type="button" class="btn mini' + (a.mia ? ' pri' : '') + '" data-res="' + esc(a.id) + '" title="Contar qué pasó en la audiencia">Resultado</button>' : ''].filter(Boolean).join('') + '</div>' +
      (a['Observación'] ? '<p class="obs">' + esc(a['Observación']) + '</p>' : '') + (a.revisar.length ? '<p class="obs alerta">⚠ ' + a.revisar.map(esc).join('. ') + '</p>' : '') + (a.res ? resultadoA(a, ed || a.mia) : '') +
      '</div><div class="quien-a">' + quien + '</div></article>';
  }).join('') + '</div>';
}
/** Etiqueta de qué pasó con la audiencia. */
function pasoA(t) { return '<span class="pill ' + (t === 'Se hizo' ? 'good' : t === 'No se hizo' ? 'crit' : 'warn') + '">' + esc(t) + '</span>'; }
function resultadoA(a, puede) {
  var r = a.res;
  return '<div class="res-a"><p>' + pasoA(r.paso) + (r.texto ? ' <span class="tx">' + esc(r.texto) + '</span>' : '') + (puede ? ' <button type="button" class="ico" data-res="' + esc(a.id) + '" title="Corregir el resultado" aria-label="Corregir el resultado de la de las ' + hm(a.Hora) + '">' + icono('lapiz') + '</button>' : '') + '</p>' +
    (r.fecha ? '<p><b>Nueva fecha:</b> ' + esc(diaLargo(r.fecha)) + ' ' + r.fecha.split('-').reverse().join('/') + ', ' + hm(r.hora) + '</p>' : '') + '<small>Cargó ' + esc(r.cargo) + '</small></div>';
}
/** Lo completa quien fue, muchas veces desde el celular al salir: solo es obligatorio decir qué pasó. */
function ventanaResA(a) {
  var r = a.res || { paso: '', texto: '', fecha: '', hora: '' }, paso = r.paso;
  var f = ventanaM('Resultado de la audiencia', '<p class="gris ancho" style="margin:0">' + esc([a['Expte.'], a['Carátula']].filter(Boolean).join(' · ')) + '</p>' +
    '<div class="modos paso-a ancho" role="group" aria-label="Qué pasó">' + ['Se hizo', 'Pasó a otra fecha', 'No se hizo'].map(function (t) { return '<button type="button" data-p="' + t + '" aria-pressed="' + (t === paso) + '">' + t + '</button>'; }).join('') + '</div>' +
    '<label class="c ancho">Resultado <span class="ayuda">(opcional; lo puede leer toda la oficina)</span><textarea name="t" rows="6" maxlength="3000" placeholder="Acuerdo, qué se dispuso, qué hay que hacer">' + esc(r.texto) + '</textarea></label>' +
    '<label class="c">Nueva fecha <span class="ayuda">(si la hay)</span><input type="date" name="fecha" min="' + a.Fecha + '" value="' + r.fecha + '"></label><label class="c">Hora<input type="time" name="hora" value="' + r.hora + '"></label>' +
    '<p class="gris chico ancho" style="margin:0">La nueva audiencia queda en la agenda, sin asignar.</p>', 'Guardar', function () {
      var e = f.elements; if (!paso) return 'Elegí qué pasó con la audiencia.';
      if (e.fecha.validity.badInput || e.hora.validity.badInput) return 'Revisá la nueva fecha y la hora.';
      if (e.fecha.value && !e.hora.value) return 'Completá la hora de la nueva audiencia.'; if (e.hora.value && !e.fecha.value) return 'Completá la fecha de la nueva audiencia.';
      if (e.fecha.value && e.fecha.value + e.hora.value <= a.Fecha + a.Hora) return 'La nueva fecha tiene que ser posterior a esta audiencia.';
      mandar({ paso: paso, resultado: e.t.value.trim(), fecha: e.fecha.value, hora: e.hora.value }, 'Resultado guardado');
    });
  function mandar(d, ok) {
    var bs = f.querySelectorAll('.pie button'), err = f.querySelector('.err'); bs.forEach(function (b) { b.disabled = true; }); err.hidden = true;
    mandarA('audienciasResultado', Object.assign({ id: a.id, antes: { paso: r.paso, resultado: r.texto } }, d), ok).then(function () { leidaAudX = 0; cerrarCapa(); })
      .catch(function (e) { if (e.reingresar) return; err.textContent = e.message; err.hidden = false; bs.forEach(function (b) { b.disabled = false; }); });
  }
  f.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { paso = b.dataset.p; f.querySelectorAll('[data-p]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); f.querySelector('.err').hidden = true; }; });
  if (a.res) {
    var q = document.createElement('button'), seguro = false; q.type = 'button'; q.className = 'btn borrar'; q.textContent = 'Borrar resultado';
    q.onclick = function () { if (!seguro) { seguro = true; q.textContent = 'Confirmar: borrarlo'; return; } mandar({ borrar: true }, 'Resultado borrado'); };
    f.querySelector('.pie').insertBefore(q, f.querySelector('[data-x]'));
  }
}
function grillaA(sem) {
  var hoy = hoyIso(), dias = [0, 1, 2, 3, 4].map(function (i) { return mas(sem.desde, i); });
  [5, 6].forEach(function (i) { var f = mas(sem.desde, i); if (datosA.audiencias.some(function (a) { return a.Fecha === f; })) dias.push(f); });
  return '<div class="semana-a" style="--n:' + dias.length + '">' + dias.map(function (f) {
    var l = filtradasA(datosA.audiencias.filter(function (a) { return a.Fecha === f; })), d = datosA.dias[f] || {}, nom = diaLargo(f);
    return '<section class="' + (f === hoy ? 'hoy' : '') + '"><button type="button" class="cab-a" data-dia="' + f + '"><b>' + nom.charAt(0).toUpperCase() + nom.slice(1) + ' ' + (+f.slice(8)) + '</b><span class="gris chico">' + (d.libre ? esc(d.libre) : l.length ? cuantos(l.length, 'audiencia') : 'Sin audiencias') + '</span></button>' + l.map(function (a) {
      var p = !a.asignado && editaA() && personaA((datosA.propuesta[a.id] || {}).persona);
      return '<button type="button" class="mini-a ' + colorA(a.asignado) + (a.asignado === 'NO' ? ' no' : '') + '" data-dia="' + f + '" title="' + esc(a['Carátula']) + '"><b>' + hm(a.Hora) + '</b> ' + (a.Juzgado ? 'Jdo. ' + esc(a.Juzgado) : esc(a.Modalidad)) + '<span class="car-a">' + esc(a['Carátula']) + '</span><span class="q-a' + (a.asignado ? '' : ' alerta') + '">' + (a.asignado ? avatarA(a.asignado, a.quien) : '') + esc(a.asignado ? a.quien : p ? p.alias + '?' : 'Sin asignar') + (a.Ficha === 'Pendiente' && a.asignado !== 'NO' ? ' · falta ficha' : '') + '</span></button>';
    }).join('') + '</section>';
  }).join('') + '</div>';
}
/** El mismo formato que se venía usando. Los actos seguidos del mismo expediente y la misma persona van en un renglón. */
function whatsappA(l) {
  var g = [];
  l.forEach(function (a) {
    var y = a['Expte.'] && g.filter(function (x) { return x.a['Expte.'] === a['Expte.'] && x.a.asignado === a.asignado && x.a.Modalidad === a.Modalidad; })[0];
    if (y) y.horas.push(hm(a.Hora)); else g.push({ a: a, horas: [hm(a.Hora)] });
  });
  return '*Audiencias ' + diaLargo(diaA) + ' ' + (+diaA.slice(8)) + '/' + (+diaA.slice(5, 7)) + '*\n' + g.map(function (x) {
    var a = x.a, p = personaA(a.asignado);
    return x.horas.join(' y ') + ' (_' + (a.Modalidad === 'Entrevista' ? 'entrevista en Defe' : a.Modalidad.toLowerCase() + (/domicilio/i.test(a['Observación']) ? ' en domicilio' : '')) + '_)' + (a.Juzgado ? ' - Jdo. ' + a.Juzgado : '') + ' - ' + a['Carátula'] + (a['Expte.'] ? ' (' + a['Expte.'] + ')' : '') + ' - *' + (p ? p.nombre : a.asignado ? a.quien : 'A definir') + '*';
  }).join('\n');
}

/* ----- Corregir, agregar y pegar ----- */
var MAX_FICHA = 25 * 1024 * 1024; // el mismo tope que las fichas del mail
function enBase64(archivo) {
  return new Promise(function (ok, no) {
    var l = new FileReader();
    l.onload = function () { ok(l.result.slice(l.result.indexOf(',') + 1)); };
    l.onerror = function () { no(new Error('No se pudo leer "' + archivo.name + '". Elegilo de nuevo.')); };
    l.readAsDataURL(archivo);
  });
}
function fichaA(a) {
  var subidas = {}, v = a || { Fecha: diaA, Hora: '', Modalidad: 'Presencial' };
  function c(n, tipo, cl, ay) { return '<label class="c' + (cl || '') + '">' + n + (ay ? ' <span class="ayuda">' + ay + '</span>' : '') + '<input type="' + tipo + '" name="' + n + '" value="' + esc(v[n]) + '" maxlength="1000"></label>'; }
  function s(n, l) { return '<label class="c">' + n + '<select name="' + n + '">' + l.map(function (o) { return '<option value="' + esc(o[0]) + '"' + ((v[n] || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'; }
  var f = ventanaM(a ? 'Corregir audiencia' : 'Agregar audiencia', c('Fecha', 'date') + c('Hora', 'time') + c('Carátula', 'text', ' ancho') + c('Juzgado', 'text', '', '(solo el número)') + c('Expte.', 'text') + c('Objeto', 'text', ' ancho') +
    s('Modalidad', ['Presencial', 'Virtual', 'Mixta', 'Entrevista'].map(function (x) { return [x, x]; })) + c('Despachante', 'text') + c('Conexión', 'text', ' ancho', '(dirección, enlace o "Zoom" y el ID)') + c('Código', 'text') + c('Teléfono', 'text') +
    s('Ficha', [['', 'Sin datos'], ['Hay', 'Hay ficha'], ['Pendiente', 'Pendiente']]) + '<label class="c">Ficha en Drive <span class="ayuda">(enlace)</span><input type="url" name="enlace" maxlength="500"></label>' +
    '<label class="c ancho">Adjuntar ficha <span class="ayuda">(PDF o Word; podés elegir varias)</span><input type="file" name="archivos" multiple accept=".pdf,.doc,.docx,.odt"></label>' + c('Observación', 'text', ' ancho'), 'Guardar', function () {
      var d = { id: a ? a.id : '', datos: {}, antes: {} }, enlace = f.elements.enlace.value.trim(), arch = [].slice.call(f.elements.archivos.files);
      ['Fecha', 'Hora', 'Carátula', 'Juzgado', 'Expte.', 'Objeto', 'Modalidad', 'Despachante', 'Conexión', 'Código', 'Teléfono', 'Ficha', 'Observación'].forEach(function (n) { d.datos[n] = f.elements[n].value.trim(); if (a) d.antes[n] = a[n]; });
      var z = d.datos['Conexión'].match(/^zoom\D*([\d\s]+)$/i); if (z) d.datos['Conexión'] = 'Zoom ' + z[1].replace(/\s/g, '');
      if (!d.datos.Fecha) return 'Completá la fecha.'; if (!d.datos.Hora) return 'Completá la hora.'; if (!d.datos['Carátula']) return 'Completá la carátula.';
      if (enlace && !/^https:\/\/\S+$/.test(enlace)) return 'El enlace de la ficha tiene que empezar con https://';
      var mal = arch.filter(function (x) { return !/\.(pdf|docx?|odt)$/i.test(x.name); })[0], pesada = arch.filter(function (x) { return x.size > MAX_FICHA; })[0], vacia = arch.filter(function (x) { return !x.size; })[0];
      if (mal) return '"' + mal.name + '" no es PDF ni Word.'; if (pesada) return '"' + pesada.name + '" pesa más de 25 MB.'; if (vacia) return '"' + vacia.name + '" está vacío.';
      var ok = a ? 'Audiencia corregida' : 'Audiencia agregada', b = f.querySelector('[type=submit]'); trabado(true);
      subirFichas(arch, d.datos.Fecha, function (i) { b.textContent = arch.length > 1 ? 'Subiendo ficha ' + i + ' de ' + arch.length + '…' : 'Subiendo la ficha…'; }).then(function (l) {
        b.textContent = 'Guardando…'; d.fichas = l.concat(enlace ? [{ nombre: 'Ficha', enlace: enlace }] : []); guardar(d, ok);
      }).catch(falla);
    });
  function trabado(si) { f.querySelectorAll('.pie button').forEach(function (b) { b.disabled = si; }); if (si) f.querySelector('.err').hidden = true; else f.querySelector('[type=submit]').textContent = 'Guardar'; }
  function falla(e) { if (e.reingresar) return; var err = f.querySelector('.err'); err.textContent = e.message; err.hidden = false; trabado(false); }
  function guardar(d, ok) { trabado(true); mandarA('audienciasGuardar', d, ok).then(cerrarCapa).catch(falla); }
  /** Sube los archivos de a uno. Lo que ya subió no se repite si hay que volver a tocar Guardar. */
  function subirFichas(arch, fecha, alSubir) {
    return arch.reduce(function (antes, x, i) {
      return antes.then(function (l) {
        var k = [fecha, x.name, x.size, x.lastModified].join('|');
        if (subidas[k]) return l.concat(subidas[k]);
        alSubir(i + 1);
        return enBase64(x).then(function (t) { return pedir('audienciasAdjuntar', { fecha: fecha, nombre: x.name, datos: t, breve: true }); })
          .then(function (r) { subidas[k] = { nombre: r.nombre, enlace: r.enlace }; return l.concat(subidas[k]); });
      });
    }, Promise.resolve([]));
  }
  if (a) {
    var b = document.createElement('button'), seguro = false; b.type = 'button'; b.className = 'btn borrar'; b.textContent = 'Quitar de la agenda';
    b.onclick = function () { if (!seguro) { seguro = true; b.textContent = 'Confirmar: quitarla'; return; } guardar({ id: a.id, quitar: true }, 'Audiencia quitada'); };
    f.querySelector('.pie').insertBefore(b, f.querySelector('[data-x]'));
  }
}
function pegarMailA() {
  var f = ventanaM('Pegar un mail de audiencias', '<p class="gris ancho" style="margin:0">Abrí el mail de Ángela, seleccioná todo, copialo y pegalo acá. Las fichas adjuntas no viajan de esta forma.</p><label class="c ancho">Texto del mail<textarea name="t" rows="16"></textarea></label>', 'Cargar', function () {
    var t = f.elements.t.value, b = f.querySelector('[type=submit]'), err = f.querySelector('.err'); if (!t.trim()) return 'Pegá el texto del mail.';
    b.disabled = true; b.textContent = 'Leyendo…'; err.hidden = true;
    mandarA('audienciasCorreo', { cuerpo: t, asunto: '' }, 'Audiencias cargadas').then(function () { vistaA = 'dia'; dibujarAudiencias(); cerrarCapa(); }).catch(function (e) { err.textContent = e.message; err.hidden = false; b.disabled = false; b.textContent = 'Cargar'; });
  });
}

/* ----- El mail de Ángela, leído por la extensión ----- */
function extAud() { var v = document.documentElement.dataset.mesaEntradas; return v && !esAnterior(v, EXT_AUD); }
function estadoCorreoA() {
  var c = $('correoA'); if (!c) return;
  var v = correoA.avance;
  if (v) { // con la barra: qué se está guardando y cuánto falta
    c.innerHTML = '<span class="av-t"><b>' + esc(v.titulo) + ': ' + v.n + ' de ' + v.total + '</b><span>' + esc(v.falta) + '</span></span><progress max="' + v.total + '" value="' + (v.n - 1) + '" aria-label="' + esc(v.titulo) + '"></progress><small title="' + esc(v.nombre) + '">' + esc(v.nombre) + '</small>';
    c.classList.remove('err'); $('buscarA').disabled = true; return;
  }
  c.textContent = correoA.texto || (extAud() ? 'Para cargar el mail de Ángela, abrí el webmail en esta PC y tocá "Buscar el mail".' : document.documentElement.dataset.mesaEntradas ? 'Actualizá la extensión en esta PC para poder buscar el mail.' : 'Esta PC no tiene la extensión: podés pegar el mail.');
  c.classList.toggle('err', correoA.mal); $('buscarA').disabled = correoA.corriendo || !extAud();
}
function diceCorreoA(t, mal) { correoA.texto = t; correoA.mal = !!mal; correoA.avance = null; estadoCorreoA(); }
/** Barra de progreso. hechos: cuántos van; desde: cuándo empezó (ms), para estimar lo que falta. */
function avanceA(titulo, hechos, total, nombre, desde) {
  var s = hechos > 2 ? (Date.now() - desde) / hechos * (total - hechos) / 1000 : 0;
  correoA.avance = { titulo: titulo, n: hechos + 1, total: total, nombre: nombre, falta: !s ? '' : s < 60 ? 'falta menos de 1 minuto' : 'faltan unos ' + Math.ceil(s / 60) + ' minutos' };
  estadoCorreoA();
}
/** Le pide algo a la extensión y espera su respuesta. */
function aExtensionAud(evento, datos, espera) {
  return new Promise(function (ok, no) {
    var n = String(Math.random()), t = setTimeout(function () { fin(); no(new Error('El webmail no respondió. Recargá su pestaña y probá de nuevo.')); }, espera);
    function oir(ev) { var r; try { r = JSON.parse(ev.detail); } catch (e) { return; } if (r.n !== n) return; fin(); if (r.error) no(new Error(r.error)); else ok(r); }
    function fin() { clearTimeout(t); document.removeEventListener('audiencias-respuesta', oir); }
    document.addEventListener('audiencias-respuesta', oir);
    document.dispatchEvent(new CustomEvent(evento, { detail: JSON.stringify(Object.assign({ n: n }, datos)) }));
  });
}
/** Solo cuando la persona toca el botón: es un mail por día. */
function buscarMailAud() {
  if (!perfil || !permiso('audiencias') || !editaA() || correoA.corriendo || !extAud()) return;
  correoA.corriendo = true; diceCorreoA('Buscando el mail en el webmail…');
  var cargados = 0, fallas = 0, grandes = [], hora = function () { return ahoraA(); };
  if (!diaA) diaA = hoyIso();
  aExtensionAud('audiencias-buscar', {}, 60000).then(function (r) {
    if (!r.abierto) { diceCorreoA('Abrí el webmail en esta PC y probá de nuevo.', true); return; }
    var base = datosA && datosA.correos ? Promise.resolve(datosA) : pedirA('audiencias');
    return base.then(function (d) {
      var ya = {}; d.correos.forEach(function (c) { ya[c.msg] = c.faltan; });
      return r.correos.reduce(function (cadena, c) {
        return cadena.then(function () {
          if (ya[c.msg]) return;
          diceCorreoA('Cargando "' + c.asunto + '"…');
          return pedirA('audienciasCorreo', { msg: c.msg, asunto: c.asunto, cuerpo: c.cuerpo, recibido: c.recibido, adjuntos: c.adjuntos.map(function (x) { return x.nombre; }) }).then(function (x) {
            cargados++; x.correos.forEach(function (y) { ya[y.msg] = y.faltan; }); alDiaA(x); avisar('Llegaron las audiencias del ' + diaLargo(x.dia) + ' ' + (+x.dia.slice(8)) + '/' + (+x.dia.slice(5, 7)));
          }, function (e) { if (e.reingresar) throw e; fallas++; diceCorreoA('No pude leer "' + c.asunto + '": ' + e.message, true); });
        });
      }, Promise.resolve()).then(function () {
        if (!d.conDrive) return;
        var faltan = []; r.correos.slice().sort(function (a, b) { return String(b.recibido).localeCompare(String(a.recibido)); }).forEach(function (c) { // primero las del mail más reciente
          (ya[c.msg] || []).forEach(function (n) { var x = c.adjuntos.filter(function (y) { return y.nombre === n; })[0]; if (x) faltan.push({ msg: c.msg, nombre: n, id: x.id }); }); });
        var inicio = Date.now();
        /** Trae la agenda con lo guardado hasta acá. Si falla no importa: la próxima vez se actualiza. */
        function refrescar() { return pedirA('audiencias').then(alDiaA).catch(function (e) { if (e.reingresar) throw e; }); }
        return faltan.reduce(function (cadena, x, i) {
          return cadena.then(function () {
            avanceA('Guardando fichas', i, faltan.length, x.nombre, inicio);
            return aExtensionAud('audiencias-adjunto', { id: x.id }, 120000).then(function (y) {
              function subir() { return pedirA('audienciasFicha', { msg: x.msg, nombre: x.nombre, datos: y.datos, breve: true }); }
              return subir().catch(function (e) { if (e.reingresar) throw e; return new Promise(function (ok) { setTimeout(ok, 15000); }).then(subir); }); // Google a veces rechaza muchos pedidos seguidos
            }).catch(function (e) { if (e.reingresar) throw e; if (/demasiado grande/.test(e.message)) grandes.push(x.nombre.replace(/\.\w+$/, '')); else { fallas++; console.warn(x.nombre + ': ' + e.message); } });
          }).then(function () { if (i % 5 === 4 || i === faltan.length - 1) return refrescar(); });
        }, Promise.resolve());
      });
    }).then(function () {
      if (!fallas) diceCorreoA('Webmail revisado a las ' + hm(hora()) + (cargados ? '. ' + (cargados === 1 ? 'Se cargó 1 mail.' : 'Se cargaron ' + cargados + ' mails.') : r.correos.length ? '. No hay mails nuevos.' : '. No hay mails de audiencias de los últimos días.') + (grandes.length ? ' Es demasiado pesada y hay que abrirla desde el mail: ' + grandes.join('; ') + '.' : ''));
      else if (!correoA.mal) diceCorreoA(fallas === 1 ? 'No se pudo guardar 1 ficha. Tocá "Buscar el mail" para reintentar.' : 'No se pudieron guardar ' + fallas + ' fichas. Tocá "Buscar el mail" para reintentar.', true);
    });
  }).catch(function (e) { if (!e.reingresar) diceCorreoA(e.message, true); }).then(function () { correoA.corriendo = false; correoA.avance = null; if (perfil) estadoCorreoA(); });
}
/** Muestra lo recibido solo si es de la semana que se está mirando; si no, actualiza los avisos. */
function alDiaA(d) {
  if (ocupadoA) return;
  if (d.desde === semanaA().desde && $('capa').hidden) recibirA(d);
  else { if (datosA) datosA.correos = d.correos; perfil.audiencias = d.proximas; avisos(); }
}

/* ===== Biblioteca =====
 * Modelos para el dictamen, y fallos o doctrina para citar. En el texto de un modelo, [[F001]] es el lugar del párrafo de ese fallo
 * y {fojas} un dato para completar; con barras, {actora/demandada}, se elige. ">>" al empezar un párrafo es sangría. */
function nuevaB() { return { solapa: 'modelos', estado: '', ramas: {}, buscar: '', abierto: { modelos: '', fallos: '' }, detalle: false }; }
var bib = nuevaB(), datosB = null, llenadoB = {}, sinCitaB = {}; // lo completado y las citas sacadas, por modelo, hasta cerrar la página
function revisaB() { return permiso('biblioteca').nivel === 'Ver y editar'; }
function avisoBiblioteca() {
  var n = datosB ? (datosB.revisa ? datosB.modelos.concat(datosB.fallos).filter(function (o) { return o.Estado === 'Propuesto'; }).length : 0) : leidoD.biblioteca;
  return permiso('biblioteca') && n ? { clase: 'prox', texto: n + ' para aprobar' } : null;
}
function biblioteca() {
  if (datosB) dibujarB(); else $('cuerpo').innerHTML = '<p class="gris">Cargando la Biblioteca…</p>';
  pedir('biblioteca').then(function (d) { datosB = d; if (actual() === 'biblioteca' && $('capa').hidden && !enCampoB()) dibujarB(); adelantarNormas(); avisos(); })
    .catch(function (e) { if (!e.reingresar && actual() === 'biblioteca' && !datosB) $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudo cargar la Biblioteca</b><p>' + esc(e.message) + '</p></div>'; });
}
function enCampoB() { var a = document.activeElement; return !!a && $('cuerpo').contains(a) && /^(INPUT|SELECT)$/.test(a.tagName); }
function elegidoB() { return datosB[bib.solapa].filter(function (o) { return o.ID === bib.abierto[bib.solapa]; })[0] || null; }
function falloB(id) { return datosB.fallos.filter(function (f) { return f.ID === id; })[0]; }
function citasB(o) { return (o.Texto.match(/\[\[F\d+\]\]/g) || []).map(function (t) { return t.slice(2, -2); }).filter(function (t, i, l) { return l.indexOf(t) === i; }); }
/** Dónde va en la lista: rama y tema en los modelos; jurisprudencia o doctrina en las fichas. */
function ramasB(o) { return bib.solapa === 'modelos' ? [o.Rama || 'Sin rama', o['Categoría']] : [o.Tipo]; }
function claveB(l) { return bib.solapa + '|' + l.join('|'); }
/** Las ramas arrancan desplegadas y los temas, plegados. Vale lo último que hizo la persona. */
function abiertaB(l) { var v = bib.ramas[claveB(l)]; return v === undefined ? l.length === 1 : v; }
function buscandoB() { return !!(bib.buscar.trim() || bib.estado); }
var ESTADOS_B = [['', 'Todos'], ['Propuesto', 'Propuestos'], ['sin', 'Sin verificar'], ['Archivado', 'Archivados']];
function listaB() {
  var pal = norm(bib.buscar).split(/\s+/).filter(String), mod = bib.solapa === 'modelos';
  return datosB[bib.solapa].filter(function (o) {
    if (bib.estado === 'Archivado' ? o.Estado !== 'Archivado' : o.Estado === 'Archivado') return false;
    if (bib.estado === 'Propuesto' && o.Estado !== 'Propuesto') return false;
    if (bib.estado === 'sin' && !mod && o['Verificó']) return false;
    if (!pal.length) return true;
    var t = norm((mod ? ['Título', 'Rama', 'Categoría', 'Texto', 'Nota al pie'] : ['Tipo', 'Título', 'Tribunal o autor', 'Fecha', 'Cita', 'Temas', 'Qué dice', 'Párrafo para citar']).map(function (c) { return o[c]; })
      .concat(mod ? citasB(o).map(function (id) { return (falloB(id) || {})['Párrafo para citar']; }) : []).join(' ')); // en un modelo, también lo que se lee de sus citas
    return pal.every(function (p) { return t.indexOf(p) >= 0; });
  }).sort(function (a, c) { var x = ramasB(a), y = ramasB(c); return x[0].localeCompare(y[0], 'es') || (x[1] || '').localeCompare(y[1] || '', 'es') || a['Título'].localeCompare(c['Título'], 'es'); });
}
function dibujarB() {
  var mod = bib.solapa === 'modelos';
  var estados = ESTADOS_B.filter(function (e) { return e[0] === '' || e[0] === bib.estado || (e[0] === 'sin' ? !mod : datosB[bib.solapa].some(function (o) { return o.Estado === e[0]; })); });
  $('cuerpo').innerHTML = '<div class="tabs" role="tablist">' + [['modelos', 'Modelos'], ['fallos', 'Fallos y doctrina']].map(function (t) {
    return '<button type="button" class="tab" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === bib.solapa) + '">' + t[1] + '</button>';
  }).join('') + '</div><div class="barra-b"><input type="search" id="buscarB" placeholder="' + (mod ? 'Buscar por título, tema o texto' : 'Buscar por tema, tribunal, autos o autor') + '" aria-label="Buscar" value="' + esc(bib.buscar) + '">' +
    (estados.length > 1 ? '<select id="estadoB" aria-label="Estado">' + estados.map(function (e) { return '<option value="' + e[0] + '"' + (e[0] === bib.estado ? ' selected' : '') + '>' + e[1] + '</option>'; }).join('') + '</select>' : '') +
    '<button type="button" class="btn pri" id="nuevoB">' + (datosB.revisa ? 'Agregar' : 'Proponer') + '</button></div>' +
    '<div class="biblio' + (bib.detalle && elegidoB() ? ' abierta' : '') + '"><div class="lista-b" id="listaB"></div><section class="detalle-b" id="detalleB" aria-live="polite"></section></div>';
  $('cuerpo').querySelectorAll('.tab').forEach(function (t) { t.onclick = function () { bib.solapa = t.dataset.t; bib.estado = ''; bib.detalle = false; dibujarB(); }; });
  $('buscarB').oninput = function () { bib.buscar = this.value; filasB(); };
  if ($('estadoB')) $('estadoB').onchange = function () { bib.estado = this.value; filasB(); };
  $('nuevoB').onclick = function () { fichaB(null); };
  filasB(); detalleB();
}
function filasB() {
  var l = listaB(), mod = bib.solapa === 'modelos', todo = buscandoB(), previo = [], html = '', cuenta = {}, nuevas = {};
  l.forEach(function (o) { var r = ramasB(o); r.forEach(function (x, i) { var k = claveB(r.slice(0, i + 1)); cuenta[k] = (cuenta[k] || 0) + 1; if (o.Estado === 'Propuesto') nuevas[k] = (nuevas[k] || 0) + 1; }); });
  l.forEach(function (o) {
    var r = ramasB(o), visible = true;
    r.forEach(function (x, i) {
      var g = r.slice(0, i + 1), k = claveB(g), ab = todo || abiertaB(g);
      if (visible && previo.indexOf(k) < 0) { previo.push(k); html += '<button type="button" class="rama-b n' + (i + 1) + '" data-rama="' + esc(k) + '" aria-expanded="' + ab + '">' + icono('plegar') + '<span>' + esc(x) + '</span>' + (nuevas[k] && !ab ? '<span class="pill warn">' + cuantos(nuevas[k], 'propuesto') + '</span>' : '') + '<small>' + cuenta[k] + '</small></button>'; }
      visible = visible && ab;
    });
    if (visible) html += '<button type="button" class="hoja-b n' + (r.length + 1) + '" data-id="' + o.ID + '" aria-pressed="' + (o.ID === bib.abierto[bib.solapa]) + '"><span>' + esc(o['Título']) + '</span>' + (mod ? '' : '<span class="de-b">' + esc([o['Tribunal o autor'], o.Fecha].filter(Boolean).join(' · ')) + '</span>') +
      (o.Estado === 'Propuesto' ? '<span class="pill warn">Propuesto por ' + esc(o.Propuso) + '</span>' : '') + (mod && citasB(o).length ? '<span class="pill">' + cuantos(citasB(o).length, 'cita') + '</span>' : '') + (!mod && o['Verificó'] ? '<span class="pill good">Verificado</span>' : '') + '</button>';
  });
  // Con todo desplegado, el botón pliega hasta la rama (o el tipo); si no, despliega todo.
  var algo = l.some(function (o) { var r = ramasB(o); return r.some(function (x, i) { return !abiertaB(r.slice(0, i + 1)); }); });
  $('listaB').innerHTML = html ? (todo ? '' : '<div class="todo-b"><button type="button" class="lnk chico" id="todoB">' + (algo ? 'Desplegar todo' : 'Plegar todo') + '</button></div>') + html : '<p class="gris nada-b">No hay resultados' + (bib.buscar.trim() ? ' para "' + esc(bib.buscar.trim()) + '"' : '') + '.</p>';
  if ($('todoB')) $('todoB').onclick = function () { l.forEach(function (o) { var r = ramasB(o); r.forEach(function (x, i) { bib.ramas[claveB(r.slice(0, i + 1))] = algo; }); }); filasB(); $('todoB').focus(); };
  $('listaB').querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { abrirB(bib.solapa, b.dataset.id); }; });
  $('listaB').querySelectorAll('[data-rama]').forEach(function (b, i) {
    b.disabled = todo;
    b.onclick = function () { bib.ramas[b.dataset.rama] = b.getAttribute('aria-expanded') !== 'true'; filasB(); $('listaB').querySelectorAll('[data-rama]')[i].focus(); };
  });
}
function desplegarB(o) { if (o) { var r = ramasB(o); r.forEach(function (x, i) { bib.ramas[claveB(r.slice(0, i + 1))] = true; }); } }
function abrirB(solapa, id) {
  var otra = solapa !== bib.solapa; bib.solapa = solapa; bib.abierto[solapa] = id; bib.detalle = true;
  if (otra) desplegarB(elegidoB());
  if (otra) { bib.estado = ''; bib.buscar = ''; dibujarB(); var s = $('listaB').querySelector('[aria-pressed=true]'); if (s) s.scrollIntoView({ block: 'nearest' }); }
  else { $('listaB').querySelectorAll('[data-id]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === id); }); detalleB(); }
  $('cuerpo').querySelector('.biblio').classList.add('abierta'); $('detalleB').scrollTop = 0;
  if (matchMedia('(max-width:760px)').matches) $('cuerpo').scrollTop = 0;
}

/** Arma el modelo: párrafos con sus partes. tipo: '' texto, 'dato' completado, 'falta' sin completar, 'cita' de una ficha, 'nota' llamada al pie. Con "huecos", en lugar de una cita que no va queda una parte 'hueco'. */
function armarB(texto, datos, fuera, citas, huecos) {
  var parrafos = [{ p: [] }];
  function poner(t, tipo, id) { if (t) parrafos[parrafos.length - 1].p.push({ t: t, tipo: tipo || '', id: id }); }
  function lineas(t, tipo, id) { t.split('\n').forEach(function (l, i) { if (i) parrafos.push({ p: [] }); poner(l, tipo, id); }); }
  texto.split(/(\[\[F\d+\]\]|\{[^{}\n]+\}|\[1\])/).forEach(function (t) {
    if (/^\[\[F/.test(t)) { var id = t.slice(2, -2); if (!fuera[id] && citas[id]) lineas(citas[id], 'cita', id); else if (huecos) poner('Cita no incluida', 'hueco', id); }
    else if (t === '[1]') poner('1', 'nota');
    else if (/^\{.+\}$/.test(t)) { var c = t.slice(1, -1), v = (datos[c] || '').trim(); poner(v || c, v ? 'dato' : 'falta'); }
    else lineas(t);
  });
  parrafos.forEach(function (q) {
    if (q.p[0] && /^>>/.test(q.p[0].t)) { q.sangria = true; q.p[0].t = q.p[0].t.slice(2); }
    while (q.p.length && !q.p[q.p.length - 1].t.trim()) q.p.pop();
    if (q.p[0]) q.p[0].t = q.p[0].t.replace(/^\s+/, '');
  });
  return parrafos.filter(function (q) { return q.p.length; });
}
function camposB(texto) { return (texto.match(/\{[^{}\n]+\}/g) || []).map(function (t) { return t.slice(1, -1); }).filter(function (t, i, l) { return l.indexOf(t) === i; }); }
function parrafosModeloB(o, huecos) {
  var citas = {}; citasB(o).forEach(function (id) { var f = falloB(id); if (f && f.Estado !== 'Archivado') citas[id] = f['Párrafo para citar'].replace(/[{}]/g, ''); });
  return armarB(o.Texto, llenadoB[o.ID] || {}, sinCitaB[o.ID] || {}, citas, huecos);
}
/** El texto en pantalla, corrido como se va a pegar. Donde termina una cita va una llamada pequeña, que abre la ventana con sus datos. */
function vistaTextoB(l) {
  var partes = [].concat.apply([], l.map(function (q) { return q.p; }));
  function parte(y) {
    if (y.tipo === 'nota') return '<sup>1</sup>';
    if (y.tipo === 'hueco') return llamadaB(y.id, y.t);
    if (y.tipo === 'cita') { var sig = partes[partes.indexOf(y) + 1]; return '<span class="t-cita" data-de="' + y.id + '">' + conNormas(y.t) + '</span>' + (sig && sig.tipo === 'cita' && sig.id === y.id ? '' : llamadaB(y.id)); }
    return y.tipo ? '<span class="t-' + y.tipo + '">' + esc(y.t) + '</span>' : conNormas(y.t);
  }
  return cursivaB(l.map(function (q) { return '<p' + (q.sangria ? ' class="sangria"' : '') + '>' + q.p.map(parte).join('') + '</p>'; }).join(''));
}
/** Pone en cursiva lo que va entre comillas, sin tocar las etiquetas. Una comilla que no cierra se deja como está: no arrastra la cursiva al resto. */
function cursivaB(html, fin) { // fin: con qué etiqueta termina cada párrafo
  var hondo = 0, recta = false; // hondo: comillas abiertas, por si hay unas dentro de otras
  function resto(i) { return html.slice(i).replace(/<[^>]*>/g, function (e) { return e === (fin || '</p>') ? '\n' : ''; }); }
  function son(t, re) { return (t.match(re) || []).length; }
  return html.replace(/<[^>]*>|[“«]|[”»]|&quot;|[^<“”«»&]+|&/g, function (t, i) {
    if (t.charAt(0) === '<') return t;
    var antes = hondo > 0 || recta, r;
    if (t === '&quot;') recta = !recta && resto(i + t.length).split('\n')[0].indexOf(t) >= 0;
    else if (/[”»]/.test(t)) hondo = Math.max(0, hondo - 1);
    else if (/[“«]/.test(t)) {
      r = resto(i + t.length);
      if (hondo) { r = r.split('\n')[0]; if (son(r, /[”»]/g) - son(r, /[“«]/g) > hondo) hondo++; }
      else if (/^[^\n]*[”»]|^[^“«]*[”»]/.test(r)) hondo = 1;
    }
    return antes || hondo || recta ? '<i>' + t + '</i>' : t;
  });
}
function llamadaB(id, hueco) {
  var f = falloB(id), de = f ? [f['Tribunal o autor'], f['Título']].filter(Boolean).join(', ') : id;
  return '<span class="llamada-b' + (hueco ? ' no' : f && f['Verificó'] ? ' ok' : '') + '" role="button" tabindex="0" data-cita="' + id + '" aria-label="' + esc((hueco || 'Cita' + (f && f['Verificó'] ? ' verificada' : ' sin verificar')) + ': ' + de) + '">' + (hueco || 'cita') + '</span>';
}
/** Para pegar: el texto, y si hay comillas también una versión con cursiva y el formato de los dictámenes (Arial 12, justificado, interlineado 1,5, sangría de 3 cm): sin indicarlo, LibreOffice pone otra letra desde el segundo párrafo. Con <div> no agrega espacio entre párrafos. Lo que falta completar va entre corchetes. */
function paraPegarB(l, nota) { // la nota al pie va en 10 y sin interlineado
  function renglon(q) { return q.p.map(function (y) { return y.tipo === 'nota' ? '[1]' : y.tipo === 'falta' ? '[' + y.t + ']' : y.t; }).join(''); }
  var html = cursivaB(l.map(function (q) { return '<div style="margin:0;text-align:justify;line-height:' + (nota ? '100%' : '150%') + (q.sangria ? ';text-indent:3cm' : '') + '"><span style="font-family:Arial;font-size:' + (nota ? 10 : 12) + 'pt">' + esc(renglon(q)) + '</span></div>'; }).join(''), '</div>').replace(/<\/i><i>/g, '');
  return { texto: l.map(function (q) { return (q.sangria ? '\t' : '') + renglon(q); }).join('\n'), html: /<i>/.test(html) ? html : '' };
}
/** Con el evento de copiar y no con navigator.clipboard.write, que le agrega letra y tamaño a lo copiado. */
function copiarB(l, ok, nota) {
  var c = paraPegarB(l, nota), listo = false;
  function poner(e) { e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData('text/html', '<meta charset="utf-8">' + c.html); e.clipboardData.setData('text/plain', c.texto); listo = true; }
  if (c.html) {
    document.addEventListener('copy', poner, true);
    try { document.execCommand('copy'); } catch (e) { /* sigue abajo */ }
    document.removeEventListener('copy', poner, true);
  }
  if (listo) avisar(ok); else copiarA(c.texto, ok);
}
var rehacerB = function () {}; // vuelve a dibujar el texto del modelo abierto
function detalleB() {
  var o = elegidoB(), mod = bib.solapa === 'modelos', z = $('detalleB');
  if (!o) { z.innerHTML = '<div class="vacio"><b>' + (mod ? 'Elegí un modelo' : 'Elegí un fallo o una obra') + '</b><p>' + (mod ? 'Vas a poder completar los datos, elegir las citas y copiarlo para pegar en el dictamen.' : 'Vas a ver qué dice, el párrafo para citar y qué modelos lo usan.') + '</p></div>'; return; }
  var mia = o.Estado === 'Propuesto' && o.Propuso === datosB.yo, edita = datosB.revisa || mia;
  var cab = '<button type="button" class="btn volver" id="volverB">' + icono('plegar') + 'Volver</button><div class="cab-b"><div><h2>' + esc(o['Título']) + '</h2><p class="gris">' +
    esc((mod ? [o.Rama, o['Categoría']] : [o.Tipo, o['Tribunal o autor'], o.Fecha]).filter(Boolean).join(' · ')) + '</p></div><div class="acc-b"><button type="button" class="btn pri" id="copiarB">' + icono('copiar') + (mod ? 'Copiar' : 'Copiar párrafo') + '</button>' +
    (mod && o['Nota al pie'] ? '<button type="button" class="btn" id="notaB">Copiar nota al pie</button>' : '') + (edita ? '<button type="button" class="btn" id="editarB">Editar</button>' : '') + '</div></div>';
  if (o.Estado === 'Propuesto') cab += '<div class="cartel cartel-b"><span>' + (mia ? 'Lo propusiste vos' : 'Lo propuso ' + esc(o.Propuso)) + (o['Propuesto el'] ? ' el ' + dm(o['Propuesto el']) : '') + '. ' + (datosB.revisa ? 'Al aprobarlo lo ven todos.' : 'Falta que lo apruebe un Secretario o la Defensora.') + '</span>' +
    (datosB.revisa ? '<button type="button" class="btn pri" data-estado="Aprobado">Aprobar</button><button type="button" class="btn" data-estado="Archivado">No aprobar</button>' : '<button type="button" class="btn" data-estado="Archivado">Retirar</button>') + '</div>';
  if (o.Estado === 'Archivado') cab += '<div class="cartel cartel-b"><span>Está archivado: solo lo ven quienes aprueban.</span><button type="button" class="btn" data-estado="Aprobado">Volver a usar</button></div>';
  z.innerHTML = cab + (mod ? cuerpoModeloB(o) : cuerpoFalloB(o)) + (datosB.revisa && o.Estado === 'Aprobado' ? '<p class="pie-b"><button type="button" class="lnk" data-estado="Archivado">Archivar</button></p>' : '');
  $('volverB').onclick = function () { bib.detalle = false; $('cuerpo').querySelector('.biblio').classList.remove('abierta'); var a = $('listaB').querySelector('[aria-pressed=true]'); if (a) a.focus(); };
  if ($('editarB')) $('editarB').onclick = function () { fichaB(o); };
  z.querySelectorAll('[data-estado]').forEach(function (b) { b.onclick = function () { estadoB(o, b.dataset.estado); }; });
  z.querySelectorAll('[data-ver]').forEach(function (b) { b.onclick = function () { abrirB(mod ? 'fallos' : 'modelos', b.dataset.ver); }; });
  z.querySelectorAll('[data-abrir]').forEach(function (b) { b.onclick = function () { abrirArchivoB(b.dataset.abrir, b); }; });
  if (!mod) {
    if ($('archivoB')) $('archivoB').onchange = function () { var x = this.files[0], mal = x && malArchivoB(x); this.value = ''; if (!x) return; if (mal) { avisar(mal); return; } adjuntarB(o.ID, x).catch(function (e) { avisar(e.message); }); };
    if ($('quitarArchivoB')) $('quitarArchivoB').onclick = function () { if (this.dataset.seguro) cambiarB('bibliotecaArchivo', { hoja: 'fallos', id: o.ID, quitar: true }, 'Se quitó el texto completo.').catch(function () {}); else { this.dataset.seguro = 1; this.textContent = 'Confirmar: quitarlo'; } };
    traerNormas(z);
    $('copiarB').onclick = function () { copiarB(armarB(o['Párrafo para citar'].replace(/[{}]/g, ''), {}, {}, {}), 'Párrafo copiado' + (o['Verificó'] ? '.' : '. La cita está sin verificar.')); };
    if ($('verificarB')) $('verificarB').onclick = function () { cambiarB('bibliotecaVerificar', { hoja: 'fallos', id: o.ID, si: !o['Verificó'] }, o['Verificó'] ? 'Quedó sin verificar.' : 'Cita verificada.'); };
    return;
  }
  rehacerB = function () {
    $('textoB').innerHTML = vistaTextoB(parrafosModeloB(o, true)); var n = faltanB(o).length;
    $('faltaB').textContent = !camposB(o.Texto).length ? '' : n ? (n > 1 ? 'Faltan ' : 'Falta ') + cuantos(n, 'dato') + ', en amarillo.' : 'Datos completos.';
    traerNormas($('textoB'));
  };
  z.querySelectorAll('[data-campo]').forEach(function (c) { c.oninput = c.onchange = function () { (llenadoB[o.ID] = llenadoB[o.ID] || {})[c.dataset.campo] = c.value; rehacerB(); }; });
  if ($('vaciarB')) $('vaciarB').onclick = function () { delete llenadoB[o.ID]; detalleB(); };
  $('copiarB').onclick = function () {
    var n = faltanB(o).length, sin = citasB(o).filter(function (id) { var f = falloB(id); return f && f.Estado !== 'Archivado' && !f['Verificó'] && !(sinCitaB[o.ID] || {})[id]; }).length;
    copiarB(parrafosModeloB(o), 'Copiado.' + (n ? ' Falta' + (n > 1 ? 'n ' : ' ') + cuantos(n, 'dato') + ', entre corchetes.' : '') + (sin ? ' ' + cuantos(sin, 'cita') + ' sin verificar.' : ''));
  };
  if ($('notaB')) $('notaB').onclick = function () { copiarB([{ p: [{ t: o['Nota al pie'], tipo: '' }] }], 'Nota copiada. Insertá la nota al pie y pegala ahí.', true); };
  rehacerB();
}
function faltanB(o) { var l = llenadoB[o.ID] || {}; return camposB(o.Texto).filter(function (c) { return !(l[c] || '').trim(); }); }
function cuerpoModeloB(o) {
  var l = llenadoB[o.ID] || {}, campos = camposB(o.Texto);
  return (campos.length ? '<div class="caja-b"><div class="tit-b"><h3>Completá</h3><span class="gris chico" id="faltaB"></span><button type="button" class="lnk chico" id="vaciarB">Vaciar</button></div><div class="campos-b">' + campos.map(function (c) {
    var op = c.split('/'), et = op.length > 1 ? 'Elegí' : c.charAt(0).toUpperCase() + c.slice(1);
    return '<label>' + esc(et) + (op.length > 1 ? '<select data-campo="' + esc(c) + '"><option value="">' + esc(op[0]) + '…</option>' + op.map(function (y) { return '<option' + (l[c] === y ? ' selected' : '') + '>' + esc(y) + '</option>'; }).join('') + '</select>' :
      '<input type="text" autocomplete="off" data-campo="' + esc(c) + '" value="' + esc(l[c] || '') + '">') + '</label>';
  }).join('') + '</div></div>' : '<span id="faltaB" hidden></span>') +
    '<div class="texto-b" id="textoB"></div>' + (o['Nota al pie'] ? '<p class="nota-b"><sup>1</sup> ' + cursivaB(esc(o['Nota al pie'])) + '</p>' : '');
}
function verificadoB(f) { return f['Verificó'] ? '<span class="pill good">Verificado</span>' : '<span class="pill warn">Sin verificar</span>'; }
var ACEPTA_B = '.pdf,.doc,.docx,.odt';
function malArchivoB(x) { return !/\.(pdf|docx?|odt)$/i.test(x.name) ? '"' + x.name + '" no es PDF ni Word.' : x.size > MAX_FICHA ? '"' + x.name + '" pesa más de 25 MB.' : !x.size ? '"' + x.name + '" está vacío.' : ''; }
function adjuntarB(id, x) { return enBase64(x).then(function (t) { return cambiarB('bibliotecaArchivo', { hoja: 'fallos', id: id, nombre: x.name, datos: t }, 'Texto completo guardado.'); }); }
/** d: { nombre, tipo, datos (base64) }. Lo muestra en la ventana w, si hay; si no, lo descarga. */
function bajarArchivo(d, w) {
  var c = atob(d.datos), u = new Uint8Array(c.length); for (var i = 0; i < c.length; i++) u[i] = c.charCodeAt(i);
  var url = URL.createObjectURL(new Blob([u], { type: d.tipo }));
  if (w && !w.closed) w.location.replace(url);
  else { var a = document.createElement('a'); a.href = url; a.download = d.nombre; document.body.appendChild(a); a.click(); a.remove(); }
  setTimeout(function () { URL.revokeObjectURL(url); }, 600000);
}
/** Abre el fallo completo: el PDF, en otra pestaña; en el celular y con Word, se descarga. La pestaña se abre antes de pedirlo para que el navegador no la bloquee. */
function abrirArchivoB(id, b) { var f = falloB(id); abrirArchivo('bibliotecaAbrir', id, f.Archivo, f['Título'], b); }
function abrirArchivo(accion, id, nombre, titulo, b) {
  var pdf = /\.pdf$/i.test(nombre) && matchMedia('(pointer:fine)').matches, w = pdf ? window.open('', '_blank') : null, t = b.innerHTML, solo = b.classList.contains('fic');
  if (w) { w.document.title = titulo; w.document.body.textContent = 'Abriendo el archivo…'; }
  b.disabled = true; if (solo) b.classList.add('guarda'); else b.textContent = 'Abriendo…';
  pedir(accion, { id: id }).then(function (d) {
    if (!d.enlace) bajarArchivo(d, w);
    else if (w) w.location.replace(d.enlace);
    else avisarCon('Está guardado en Drive.', 'Abrir', function () { window.open(d.enlace, '_blank', 'noopener'); });
  }).catch(function (e) { if (w) w.close(); if (!e.reingresar) avisar(e.message); }).then(function () { b.disabled = false; if (solo) b.classList.remove('guarda'); else b.innerHTML = t; });
}
function cuerpoFalloB(o) {
  var edita = datosB.revisa || o.Estado === 'Propuesto' && o.Propuso === datosB.yo;
  var usan = datosB.modelos.filter(function (y) { return y.Estado !== 'Archivado' && citasB(y).indexOf(o.ID) >= 0; }), enlace = /^https?:\/\//i.test(o.Enlace);
  return '<div class="ver-b">' + verificadoB(o) + '<span class="gris chico">' + (o['Verificó'] ? 'Por ' + esc(o['Verificó']) + ', el ' + dm(o['Verificado el']) : 'Nadie controló todavía la cita contra el original.') + '</span>' + (datosB.revisa ? '<button type="button" class="' + (o['Verificó'] ? 'lnk chico' : 'btn') + '" id="verificarB">' + (o['Verificó'] ? 'Quitar' : 'Marcar verificado') + '</button>' : '') + '</div>' +
    (o['Qué dice'] ? '<h3>Qué dice</h3><p>' + esc(o['Qué dice']) + '</p>' : '') +
    '<h3>Párrafo para citar</h3><div class="texto-b">' + vistaTextoB(armarB(o['Párrafo para citar'].replace(/[{}]/g, ''), {}, {}, {})) + '</div>' +
    (o.Archivo || edita ? '<h3>Texto completo</h3><p class="arch-b">' + (o.Archivo ? '<button type="button" class="btn" data-abrir="' + o.ID + '">Abrir</button><span class="gris">' + esc(o.Archivo) + '</span>' : '<span class="gris">Todavía no se guardó.</span>') +
      (edita ? '<label class="' + (o.Archivo ? 'lnk chico' : 'btn') + '">' + (o.Archivo ? 'Cambiar' : 'Adjuntar PDF o Word') + '<input type="file" id="archivoB" accept="' + ACEPTA_B + '"></label>' + (o.Archivo ? '<button type="button" class="lnk chico" id="quitarArchivoB">Quitar</button>' : '') : '') + '</p>' : '') +
    (o.Cita || enlace ? '<h3>Dónde está</h3><p>' + esc(o.Cita) + (enlace ? ' <a href="' + esc(o.Enlace) + '" target="_blank" rel="noopener noreferrer">Abrir</a>' : '') + '</p>' : '') +
    (o.Temas ? '<h3>Temas</h3><p>' + lista(o.Temas).map(function (t) { return '<span class="pill">' + esc(t) + '</span>'; }).join('') + '</p>' : '') +
    '<h3>Modelos que lo usan</h3><p>' + (usan.map(function (y) { return '<button type="button" class="lnk" data-ver="' + y.ID + '">' + esc(y['Título']) + '</button>'; }).join('<br>') || '<span class="gris">Ninguno todavía.</span>') + '</p>';
}
function cambiarB(accion, datos, ok) {
  return pedir(accion, datos).then(function (d) {
    datosB = d; if (d.id && datos.id === undefined) bib.abierto[datos.hoja] = d.id;
    if (actual() === 'biblioteca') { if (accion !== 'bibliotecaGuardar') dibujarB(); avisar(ok); } avisos();
  }).catch(function (e) { if (!e.reingresar && accion !== 'bibliotecaGuardar') avisar(e.message); if (e.conflicto) pedir('biblioteca').then(function (d) { datosB = d; if (actual() === 'biblioteca' && $('capa').hidden) dibujarB(); }).catch(function () {}); throw e; });
}
function estadoB(o, estado) {
  var hoja = bib.solapa, previo = o.Estado, d = { hoja: hoja, id: o.ID, estado: estado, antes: previo };
  cambiarB('bibliotecaEstado', d, estado === 'Aprobado' ? 'Aprobado: ya lo ven todos.' : previo === 'Propuesto' ? 'La propuesta se archivó.' : 'Archivado.').then(function () {
    if (estado === 'Archivado' && datosB.revisa) avisarCon('Quedó archivado.', 'Deshacer', function () { cambiarB('bibliotecaEstado', { hoja: hoja, id: o.ID, estado: previo, antes: estado }, 'Listo, quedó como estaba.').catch(function () {}); });
  }).catch(function () {});
}
var FICHA_B = {
  modelos: [['Título', 'input'], ['Rama', 'lista', 'agrupa la lista'], ['Categoría', 'lista'], ['Texto', 14], ['Nota al pie', 2, 'opcional; marcá el lugar con [1] en el texto']],
  fallos: [['Tipo', ['Jurisprudencia', 'Doctrina']], ['Fecha', 'input', 'como figura en la cita'], ['Título', 'ancho', 'autos u obra'], ['Tribunal o autor', 'ancho'], ['Cita', 'ancho', 'publicación, tomo, página'], ['Temas', 'ancho', 'separados con comas'], ['Qué dice', 2, 'una línea, para encontrarlo rápido'], ['Párrafo para citar', 9, 'tal como va en el dictamen, con la cita'], ['Enlace', 'ancho', 'opcional']]
};
function fichaB(o) {
  var hoja = bib.solapa, mod = hoja === 'modelos', campos = FICHA_B[hoja], v = o || {}, titulo = (o ? 'Editar ' : datosB.revisa ? 'Agregar ' : 'Proponer ') + (mod ? 'modelo' : 'fallo o doctrina');
  var html = (o || datosB.revisa ? '' : '<p class="ancho gris" style="margin:0">Lo ven todos cuando lo aprueba un Secretario o la Defensora.</p>') + campos.map(function (c, i) {
    var et = '<label class="c' + (c[1] === 'input' || c[1] === 'lista' && c[0] !== 'Título' || Array.isArray(c[1]) ? '' : ' ancho') + (mod && c[0] === 'Título' ? ' ancho' : '') + '">' + c[0] + (c[2] ? ' <span class="ayuda">(' + c[2] + ')</span>' : ''), n = ' name="b' + i + '"', val = esc(v[c[0]] || '');
    if (Array.isArray(c[1])) return et + '<select' + n + '><option value="">Elegí</option>' + c[1].map(function (y) { return '<option' + (y === v[c[0]] ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>';
    if (typeof c[1] === 'number') return et + '<textarea' + n + ' rows="' + c[1] + '">' + val + '</textarea></label>' + (c[0] === 'Texto' ? ayudaB() : '');
    if (c[1] === 'lista') { var u = {}; datosB.modelos.forEach(function (y) { if (y[c[0]]) u[y[c[0]]] = 1; }); return et + '<input type="text" autocomplete="off" list="lb' + i + '"' + n + ' value="' + val + '"></label><datalist id="lb' + i + '">' + Object.keys(u).sort().map(function (y) { return '<option value="' + esc(y) + '">'; }).join('') + '</datalist>'; }
    return et + '<input type="text" autocomplete="off"' + n + ' value="' + val + '"></label>';
  }).join('') + (mod || o ? '' : '<label class="c ancho">Texto completo <span class="ayuda">(opcional, PDF o Word)</span><input type="file" name="archivo" accept="' + ACEPTA_B + '"></label>');
  var f = ventanaM(titulo, html, o ? 'Guardar' : datosB.revisa ? 'Agregar' : 'Proponer', function () {
    var datos = {}, antes = {}, ok = f.querySelector('[type=submit]'), falta = '';
    campos.forEach(function (c, i) { datos[c[0]] = f.querySelector('[name=b' + i + ']').value.trim(); if (o) antes[c[0]] = o[c[0]] || ''; });
    (mod ? ['Título', 'Categoría', 'Texto'] : ['Tipo', 'Título', 'Párrafo para citar']).forEach(function (c) { if (!datos[c] && !falta) falta = c; });
    if (mod && o) datos.Atajo = o.Atajo; // no se muestra: es el de Implante Legal y se conserva en la planilla
    if (falta) return 'Falta completar: ' + falta + '.';
    var arch = !mod && !o && f.elements.archivo.files[0], mal = arch && malArchivoB(arch); if (mal) return mal;
    ok.disabled = true; var d = { hoja: hoja, datos: datos }; if (o) { d.id = o.ID; d.antes = antes; }
    cambiarB('bibliotecaGuardar', d, o ? 'Guardado.' : datosB.revisa ? 'Agregado.' : 'Propuesta enviada.').then(function () {
      if (f.isConnected) cerrarCapa(); if (actual() === 'biblioteca') { bib.detalle = true; if (!o) { bib.buscar = ''; bib.estado = ''; desplegarB(elegidoB()); } dibujarB(); }
      if (arch) adjuntarB(bib.abierto.fallos, arch).catch(function (e) { if (!e.reingresar) avisar('La ficha se guardó, pero el archivo no: ' + e.message); });
    }).catch(function (e) { if (e.reingresar || !f.isConnected) return; ok.disabled = false; var err = f.querySelector('.err'); err.textContent = e.message; err.hidden = false; });
  });
  f.classList.add('ficha-b');
  if (mod) f.querySelector('#ponerCitaB').onchange = function () {
    var t = f.querySelector('[name=b3]'), i = t.selectionStart, c = '[[' + this.value + ']]'; if (!this.value) return;
    t.value = t.value.slice(0, i) + c + t.value.slice(t.selectionEnd); this.value = ''; t.focus(); t.setSelectionRange(i + c.length, i + c.length);
  };
}
function ayudaB() {
  return '<div class="ancho ayuda-b"><p>Lo que cambia en cada caso va entre llaves: <code>{fojas}</code>. Para elegir entre opciones: <code>{actora/demandada}</code>. Con <code>&gt;&gt;</code> al empezar, el párrafo lleva sangría. No pongas nombres reales.</p>' +
    '<label class="c">Insertar una cita donde está el cursor<select id="ponerCitaB"><option value="">Elegí un fallo o una obra</option>' + datosB.fallos.filter(function (y) { return y.Estado !== 'Archivado'; }).map(function (y) { return '<option value="' + y.ID + '">' + esc(y.ID + ' · ' + [y['Tribunal o autor'], y['Título']].filter(Boolean).join(', ').slice(0, 90)) + '</option>'; }).join('') + '</select></label></div>';
}

/* ----- Ventana flotante: el artículo citado, de InfoLEG, o los datos de una cita ----- */
var artsN = {}, pidiendoN = {}, globoN = null, relojN = 0, ABRE_N = '.norma,.llamada-b'; // artsN['L26061|40'] = { renglones, enlace, leida } · { falta } · { error }
function conNormas(t) {
  var p = 0, r = '';
  NORMAS.en(t).forEach(function (x) {
    r += esc(t.slice(p, x.i)) + '<span class="norma" role="button" tabindex="0" data-norma="' + x.n + '|' + x.a + '" data-inc="' + esc(x.inc) + '">' + esc(t.slice(x.i, x.f)) + '</span>'; p = x.f;
  });
  return r + esc(t.slice(p));
}
/** Pide de una vez los artículos que aparecen en z, así la ventana abre al instante. */
function traerNormas(z) { pedirNormas([].map.call(z.querySelectorAll('[data-norma]'), function (e) { return e.dataset.norma; })); }
/** Al entrar a la Biblioteca se piden todos los que se citan. */
function adelantarNormas() {
  var l = [];
  datosB.modelos.map(function (o) { return o.Texto; }).concat(datosB.fallos.map(function (o) { return o['Párrafo para citar']; })).forEach(function (t) { NORMAS.en(t).forEach(function (x) { l.push(x.n + '|' + x.a); }); });
  pedirNormas(l);
}
function pedirNormas(lista) {
  var normas = {}, claves = [];
  lista.forEach(function (k) {
    var c = k.split('|'), y = artsN[k];
    if (y && !y.error || pidiendoN[k]) return;
    pidiendoN[k] = true; claves.push(k); (normas[c[0]] = normas[c[0]] || []).push(c[1]);
  });
  if (!claves.length) return;
  pedir('normas', { normas: normas }).then(function (d) {
    claves.forEach(function (k) {
      var c = k.split('|'), y = d.normas[c[0]] || { error: true };
      artsN[k] = y.error ? { error: true } : y.falta ? { falta: true } : { renglones: y.arts[c[1]], enlace: y.enlace, leida: y.leida, falta: !y.arts[c[1]] };
    });
  }, function () { claves.forEach(function (k) { artsN[k] = { error: true }; }); }).then(function () {
    claves.forEach(function (k) { delete pidiendoN[k]; }); if (globoN && claves.indexOf(globoN.de.dataset.norma) >= 0) llenarGlobo();
  });
}
function cuerpoGlobo(e) {
  var k = e.dataset.norma, y = artsN[k], inc = e.dataset.inc;
  if (!y) return '<p class="gris">Buscando el artículo en InfoLEG…</p>';
  if (y.error) return '<p>No se pudo leer InfoLEG.</p><p><button type="button" class="btn" data-otra>Probar de nuevo</button></p>';
  if (!y.renglones) return '<p>' + (y.enlace ? 'No encontré ese artículo en el texto de InfoLEG. Revisá la cita.' : 'Esta norma no está en InfoLEG.') + '</p>';
  var esInc = inc && new RegExp('^["“]?(?:inc(?:iso)?\\.?\\s*)?' + inc + '\\s*[°º]?\\s*[).\\-–—]', 'i'), ya = false;
  return y.renglones.map(function (l) { var es = esInc && !ya && esInc.test(l); ya = ya || es; return '<p' + (es ? ' class="inciso"' : '') + '>' + esc(l) + '</p>'; }).join('');
}
/** La ventana de una cita: de quién es, si está verificada, qué dice y si va al copiar. */
function globoCita() {
  var g = globoN.caja, id = globoN.de.dataset.cita, f = falloB(id), o = elegidoB(), va = !(sinCitaB[o.ID] || {})[id], usa = f && f.Estado !== 'Archivado';
  g.setAttribute('aria-label', 'Datos de la cita');
  g.innerHTML = '<div class="cab-n"><b>' + esc(f ? f['Tribunal o autor'] || f['Título'] : 'Cita ' + id) + '</b><span></span><button type="button" class="lnk" data-cerrar aria-label="Cerrar">✕</button></div><div class="txt-n" tabindex="0">' +
    (f ? (f['Tribunal o autor'] ? '<p>' + esc(f['Título']) + '</p>' : '') + '<p class="gris">' + esc([f.Cita, f.Fecha && f.Cita.indexOf(f.Fecha) < 0 ? f.Fecha : ''].filter(Boolean).join(' · ')) + '</p>' + (f['Qué dice'] ? '<p>' + esc(f['Qué dice']) + '</p>' : '') : '') +
    (usa ? '<p>' + verificadoB(f) + '</p><label class="chk"><input type="checkbox" data-va' + (va ? ' checked' : '') + '><span>Incluir esta cita al copiar</span></label>' : '<p>Está archivada: no se incluye al copiar.</p>') + '</div>' +
    (f ? '<div class="pie-n"><button type="button" class="lnk chico" data-ficha>Ver ficha completa</button>' + (f.Archivo ? '<button type="button" class="lnk chico" data-abrir>Abrir el texto completo</button>' : '') + '</div>' : '');
  var ab = g.querySelector('[data-abrir]'); if (ab) ab.onclick = function () { globoN.fijo = true; abrirArchivoB(id, ab); };
  g.querySelector('[data-cerrar]').onclick = function () { cerrarGlobo(true); };
  if (f) g.querySelector('[data-ficha]').onclick = function () { cerrarGlobo(); abrirB('fallos', id); };
  if (usa) g.querySelector('[data-va]').onchange = function () {
    (sinCitaB[o.ID] = sinCitaB[o.ID] || {})[id] = !this.checked; globoN.fijo = true; rehacerB();
    var e = $('textoB').querySelector('[data-cita=' + id + ']'); if (!e) { cerrarGlobo(); return; }
    globoN.de = e; marcarGlobo(true); // la ventana queda donde está, para poder volver a tildar
  };
  ubicarGlobo();
}
function marcarGlobo(si) {
  var e = globoN.de; e.classList.toggle('abierta', si);
  if (e.dataset.cita && $('textoB')) $('textoB').querySelectorAll('[data-de=' + e.dataset.cita + ']').forEach(function (y) { y.classList.toggle('abierta', si); });
}
function llenarGlobo() {
  if (globoN.de.dataset.cita) { globoCita(); return; }
  var g = globoN.caja, e = globoN.de, c = e.dataset.norma.split('|'), y = artsN[e.dataset.norma];
  if (!e.isConnected) { cerrarGlobo(); return; }
  g.innerHTML = '<div class="cab-n"><b>Artículo ' + esc(c[1]) + '</b><span>' + esc(NORMAS.nombre(c[0])) + '</span><button type="button" class="lnk" data-cerrar aria-label="Cerrar">✕</button></div><div class="txt-n" tabindex="0">' + cuerpoGlobo(e) + '</div>' +
    (y && y.enlace ? '<div class="pie-n"><span>Texto leído el ' + dm(y.leida) + '</span><a href="' + esc(y.enlace) + '" target="_blank" rel="noopener noreferrer">Ver en InfoLEG</a></div>' : '');
  g.querySelector('[data-cerrar]').onclick = function () { cerrarGlobo(true); };
  var o = g.querySelector('[data-otra]'); if (o) o.onclick = function () { delete artsN[e.dataset.norma]; pedirNormas([e.dataset.norma]); llenarGlobo(); };
  ubicarGlobo();
  var i = g.querySelector('.inciso'); if (i) { var z = g.querySelector('.txt-n'), arriba = i.offsetTop - z.offsetTop; if (arriba + Math.min(i.offsetHeight, 90) > z.clientHeight) z.scrollTop = arriba - 30; }
}
function ubicarGlobo() {
  if (!globoN) return;
  var g = globoN.caja, e = globoN.de, r = e.getClientRects()[0] || e.getBoundingClientRect(), an = g.offsetWidth, al = g.offsetHeight, alto = innerHeight, fin = e.getBoundingClientRect().bottom, abajo = alto - fin;
  g.style.left = Math.max(8, Math.min(r.left, innerWidth - an - 8)) + 'px';
  g.style.top = Math.max(8, abajo > al + 14 || abajo > r.top ? Math.min(fin + 6, alto - al - 8) : r.top - al - 6) + 'px';
}
function abrirGlobo(e, fijo) {
  clearTimeout(relojN);
  if (globoN && globoN.de === e) { globoN.fijo = globoN.fijo || fijo; return; }
  cerrarGlobo();
  var g = document.createElement('div'); g.className = 'globo-n'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'Texto del artículo');
  document.body.appendChild(g); globoN = { caja: g, de: e, fijo: fijo }; marcarGlobo(true);
  g.onmouseenter = function () { clearTimeout(relojN); }; g.onmouseleave = irseGlobo;
  if (e.dataset.norma) { if ((artsN[e.dataset.norma] || {}).error) delete artsN[e.dataset.norma]; pedirNormas([e.dataset.norma]); }
  llenarGlobo();
}
function irseGlobo() { clearTimeout(relojN); if (globoN && !globoN.fijo) relojN = setTimeout(cerrarGlobo, 300); }
function cerrarGlobo(volver) {
  clearTimeout(relojN); if (!globoN) return;
  var e = globoN.de; marcarGlobo(false); globoN.caja.remove(); globoN = null; if (volver === true && e.isConnected) e.focus();
}
/* Con el mouse encima se abre y al salir se cierra; con un clic (o Enter, o tocando en el celular) queda abierta. */
document.addEventListener('pointerover', function (ev) {
  var e = ev.pointerType === 'mouse' && ev.target.closest && ev.target.closest(ABRE_N); if (!e || globoN && globoN.fijo) return;
  clearTimeout(relojN); relojN = setTimeout(function () { if (e.isConnected) abrirGlobo(e, false); }, 250);
});
document.addEventListener('pointerout', function (ev) { if (ev.target.closest && ev.target.closest(ABRE_N)) { if (globoN) irseGlobo(); else clearTimeout(relojN); } });
document.addEventListener('click', function (ev) {
  var e = ev.target.closest && ev.target.closest(ABRE_N);
  if (e) abrirGlobo(e, true); else if (globoN && ev.target.isConnected && !globoN.caja.contains(ev.target)) cerrarGlobo();
});
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape' && globoN) { cerrarGlobo(true); return; }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.matches(ABRE_N)) { ev.preventDefault(); abrirGlobo(ev.target, true); if (globoN) globoN.caja.querySelector('.txt-n').focus(); }
});
document.addEventListener('scroll', function (ev) { if (globoN && !globoN.caja.contains(ev.target)) cerrarGlobo(); }, true);
window.addEventListener('hashchange', cerrarGlobo); window.addEventListener('resize', ubicarGlobo);

/* ===== Arranque ===== */
$('plegar').onclick = function () { guardado(CLAVE_PLEGADO, guardado(CLAVE_PLEGADO) === '1' ? '0' : '1'); dibujarMenu(); };
/* Aspecto: automático (el del equipo), claro u oscuro. Se recuerda en cada navegador. */
var CLAVE_TEMA = 'panelDpmei7Tema', TEMAS = { auto: 'automático', claro: 'claro', oscuro: 'oscuro' }, equipoOscuro = matchMedia('(prefers-color-scheme:dark)');
function tema() {
  var t = TEMAS[guardado(CLAVE_TEMA)] ? guardado(CLAVE_TEMA) : 'auto', txt = 'Aspecto: ' + TEMAS[t] + '. Tocá para cambiarlo.';
  document.documentElement.dataset.tema = t === 'auto' ? (equipoOscuro.matches ? 'oscuro' : 'claro') : t;
  var marco = document.querySelector('.con-marco iframe'); if (marco && marco.contentDocument) marco.contentDocument.documentElement.dataset.tema = document.documentElement.dataset.tema;
  $('tema').innerHTML = icono(t); $('tema').title = txt; $('tema').setAttribute('aria-label', txt);
  return t;
}
if (equipoOscuro.addEventListener) equipoOscuro.addEventListener('change', tema);
$('tema').onclick = function () { var l = Object.keys(TEMAS); guardado(CLAVE_TEMA, l[(l.indexOf(tema()) + 1) % 3]); avisar('Aspecto ' + TEMAS[tema()]); };
tema();
$('imprimir').innerHTML = icono('imprimir'); $('imprimir').onclick = imprimir;
$('salir').onclick = function () { try { google.accounts.id.disableAutoSelect(); } catch (e) { /* sin Google cargado */ } cerrar(); };
$('capa').addEventListener('mousedown', function (e) { if (e.target === this && !this.querySelector('form')) cerrarCapa(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarCapa(); });
window.addEventListener('hashchange', ir);
if (guardado(CLAVE)) entrar(); else mostrarIngreso();
})();
