(function () {
'use strict';
var CLAVE = 'panelDpmei7Sesion', CLAVE_PLEGADO = 'panelDpmei7Plegado';
var lista = function (t) { return String(t || '').split(',').map(function (x) { return x.trim(); }).filter(String); };
var $ = function (id) { return document.getElementById(id); };
var perfil = null, datosU = null, vistaU = 'personas', filtroU = '', verBajas = false;
var datosH = null, vistaH = 'semana', lunesH = null, modoH = 'Todos', personaH = '', datosL = null, vistaL = 'lista', mesL = null, datosM = null, vistaM = 'pend';

var ICONOS = {
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  despacho: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  audiencias: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  mesa: '<path d="M4 13l3-8h10l3 8v6H4z"/><path d="M4 13h5l1 3h4l1-3h5"/>',
  homeoffice: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
  licencias: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6 1.500 0 2.800.300 4 .800M16 18l2 2 4-4"/>',
  estadisticas: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
  usuarios: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 010 8M18 15c2.500.700 4 2.600 4 6"/>',
  mas: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  plegar: '<path d="M14 6l-6 6 6 6"/>'
};
// El nombre coincide con la columna "Sección" de la solapa Permisos.
var SECCIONES = [
  { id: 'inicio', nombre: 'Inicio' },
  { id: 'despacho', nombre: 'Despacho', desc: 'Expedientes pendientes, a la firma y vencidos.' },
  { id: 'audiencias', nombre: 'Audiencias', desc: 'Agenda del día, fichas y enlaces.' },
  { id: 'mesa', nombre: 'Mesa de Entradas', corto: 'Mesa', desc: 'Ingresos del día, pendientes y urgentes.', lista: true },
  { id: 'homeoffice', nombre: 'Home office y turnos', corto: 'Home office', desc: 'Quién trabaja en forma remota y semanas de turno.', lista: true },
  { id: 'licencias', nombre: 'Licencias', desc: 'Licencias vigentes y próximas.', lista: true },
  { id: 'estadisticas', nombre: 'Estadísticas', desc: 'Ingresos, despacho y rendimiento.', lista: true },
  { id: 'usuarios', nombre: 'Usuarios y permisos', corto: 'Usuarios', desc: 'Altas, bajas, roles y accesos.', lista: true }
];

/* ===== Utilidades ===== */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function icono(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + ICONOS[n] + '</svg>'; }
function guardado(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; }
}
function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
var relojNota;
function avisar(t) { $('nota').textContent = t; $('nota').hidden = false; clearTimeout(relojNota); relojNota = setTimeout(function () { $('nota').hidden = true; }, 3500); }

/* ===== Servidor ===== */
function pedir(accion, datos) {
  var cuerpo = Object.assign({ accion: accion }, datos || {});
  if (!cuerpo.token) cuerpo.sesion = guardado(CLAVE);
  return fetch(window.PANEL.API_URL, { method: 'POST', body: JSON.stringify(cuerpo) })
    .then(function (r) { return r.text(); }, function () { throw new Error('No hay conexión con el servidor. Revisá internet y probá de nuevo.'); })
    .then(function (t) {
      var d; try { d = JSON.parse(t); } catch (e) { throw new Error('El servidor dio una respuesta inesperada. Probá de nuevo en un momento.'); }
      if (d.error) {
        var er = new Error(d.error); er.conflicto = d.conflicto;
        if (d.reingresar) { er.reingresar = true; cerrar(d.error); }
        throw er;
      }
      if (d.sesion) guardado(CLAVE, d.sesion);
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
    perfil = d; $('ingreso').hidden = true; $('app').hidden = false;
    var u = d.usuario;
    $('usuario').innerHTML = '<b>' + esc(u.nombre + ' ' + u.apellido) + '</b><span class="cargo"> · ' + esc(u.cargo) + '</span>';
    dibujarMenu(); ir();
  }).catch(function (e) { if (!e.reingresar) mostrarIngreso(e.message); });
}
function cerrar(aviso) {
  guardado(CLAVE, null); perfil = null; datosU = null; datosH = null; lunesH = null; modoH = 'Todos'; personaH = ''; datosL = null; datosM = null; $('cuerpo').innerHTML = '';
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
function avisoDe(id) { return id === 'homeoffice' ? avisoTurno() : id === 'licencias' ? avisoLicencias() : null; }
function punto(a) { return a ? '<span class="punto ' + a.clase + '"></span>' : ''; }
function opcion(s, corto) {
  var on = s.id === actual(), a = avisoDe(s.id);
  return '<a class="op' + (on ? ' on' : '') + '" href="#' + s.id + '"' + (on ? ' aria-current="page"' : '') + ' title="' + esc(s.nombre + (a ? ' · ' + a.texto : '')) + '"><span class="ic">' + icono(s.id) + punto(a) + '</span><span class="t">' + esc(corto && s.corto || s.nombre) + (a ? '<small class="' + a.clase + '">' + esc(a.texto) + '</small>' : '') + '</span></a>';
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
  cerrarCapa(); dibujarMenu();
  var id = actual(), s = SECCIONES.filter(function (x) { return x.id === id; })[0];
  $('titulo').textContent = s.nombre; document.title = s.nombre + ' · DPMEI N° 7'; $('cuerpo').scrollTop = 0;
  if (id === 'inicio') inicio();
  else if (id === 'usuarios') usuarios();
  else if (id === 'homeoffice') homeoffice();
  else if (id === 'licencias') licencias();
  else if (id === 'mesa') mesa();
  else if (id === 'estadisticas') $('cuerpo').innerHTML = '<div class="vacio"><b>Estadísticas tiene su propia página</b><p>Se abre en otra pestaña. Más adelante se integra acá.</p><a class="btn pri" style="display:inline-flex;align-items:center;text-decoration:none" target="_blank" rel="noopener" href="' + esc(window.PANEL.ESTADISTICAS_URL) + '">Abrir Estadísticas</a></div>';
  else $('cuerpo').innerHTML = '<div class="vacio"><b>Sección en preparación</b><p>' + esc(s.desc) + ' Todavía no está conectada a los datos.</p></div>';
}

function inicio() {
  var u = perfil.usuario, h = new Date().getHours();
  var fecha = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var secs = visibles().slice(1);
  $('cuerpo').innerHTML =
    (perfil.enPrueba ? '<div class="franja">Panel en prueba: por ahora solo ingresan los administradores.</div>' : '') +
    '<p class="saludo">' + (h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches') + ', ' + esc(u.alias || u.nombre) + '</p>' +
    '<p class="sub">' + esc(fecha.charAt(0).toUpperCase() + fecha.slice(1)) + '</p>' +
    (secs.length ? '<div class="accesos">' + secs.map(function (s) {
      return '<a class="acceso" href="#' + s.id + '">' + icono(s.id) + '<span><b>' + esc(s.nombre) + '</b><span class="d">' + esc(s.desc) + '</span>' + (s.lista ? '' : '<span class="pill">En preparación</span>') + '</span></a>';
    }).join('') + '</div>' : '<div class="vacio"><b>Todavía no tenés secciones asignadas</b><p>Pedile al administrador del panel que te asigne un rol.</p></div>');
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
  var tabs = [['personas', 'Personas'], ['permisos', 'Roles'], ['registro', 'Registro']];
  $('cuerpo').innerHTML = '<div class="tabs" role="tablist">' + tabs.map(function (t) {
    return '<button type="button" class="tab" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === vistaU) + '">' + t[1] + '</button>';
  }).join('') + '</div><div id="vistaU"></div>';
  $('cuerpo').querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { vistaU = b.dataset.t; dibujarUsuarios(); }; });
  ({ personas: verPersonas, permisos: verPermisos, registro: verRegistro })[vistaU]();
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
    return (verBajas || p.Estado === 'Activo') && (!q || norm([p.Apellido, p.Nombres, p.Alias, p.Cargo, p.Roles].join(' ')).indexOf(q) >= 0);
  });
  $('tablaU').innerHTML = l.length ? '<table class="personas"><thead><tr><th>Persona</th><th>Cargo</th><th>Roles</th><th>Cuenta de Google</th></tr></thead><tbody>' + l.map(function (p) {
    var nom = esc(p.Apellido + ', ' + p.Nombres);
    return '<tr class="' + (p.Estado === 'Activo' ? '' : 'baja') + '"><td>' + (puedeEditar() ? '<button type="button" class="lnk" data-id="' + esc(p.ID) + '">' + nom + '</button>' : '<b>' + nom + '</b>') +
      (p.Alias ? ' <span class="gris">(' + esc(p.Alias) + ')</span>' : '') + (p.Estado === 'Activo' ? '' : ' <span class="pill">Inactivo</span>') + '</td><td>' + esc(p.Cargo) + '</td><td>' +
      (lista(p.Roles).map(function (r) { return '<span class="pill info">' + esc(r) + '</span>'; }).join('') || '<span class="pill warn">Sin rol</span>') +
      '</td><td class="gris">' + (esc(p['Cuenta de Google']) || 'Sin cuenta') + '</td></tr>';
  }).join('') + '</tbody></table>' : '<p class="gris" style="padding:4px 14px">Nadie coincide con la búsqueda.</p>';
  $('tablaU').querySelectorAll('.lnk').forEach(function (b) { b.onclick = function () { ficha(datosU.personas.filter(function (p) { return p.ID === b.dataset.id; })[0]); }; });
}
function ficha(p) {
  var campos = [['Apellido'], ['Nombres'], ['Alias'], ['Estado'], ['Cargo', 1], ['Roles', 1], ['Cuenta de Google', 1, 'email'], ['Correo MPD', 1, 'email'], ['Nick Despacho'], ['Nick Firma'], ['A confirmar', 1]];
  var v = p || { Estado: 'Activo' };
  abrirCapa('<form class="ficha" role="dialog" aria-label="Datos de la persona" novalidate><h2>' + (p ? esc(p.Nombres + ' ' + p.Apellido) : 'Agregar persona') + '</h2><div class="campos">' +
    campos.map(function (c) {
      var n = c[0], cl = 'c' + (c[1] ? ' ancho' : '');
      if (n === 'Roles') return '<fieldset class="ancho"><legend>Roles</legend>' + datosU.roles.map(function (r) { return '<label class="chk"><input type="checkbox" data-rol value="' + esc(r.nombre) + '"' + (lista(v.Roles).indexOf(r.nombre) >= 0 ? ' checked' : '') + '> ' + esc(r.nombre) + '</label>'; }).join('') + '<span class="gris chico ancho">Los accesos se suman. Sin ningún rol, no puede entrar.</span></fieldset>';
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
        return '<td data-t="' + esc(s) + '"><select aria-label="' + esc(r.nombre + ', ' + s) + '" data-s="' + esc(s) + '" data-r="' + esc(r.nombre) + '"' + (fijo ? ' disabled' : '') + '>' + datosU.niveles.map(function (x) { return '<option' + (x === r.niveles[s] ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></td>';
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
        return pedir('entrar').then(function (q) { perfil = q; dibujarMenu(); });
      }).catch(function (e) { if (!e.reingresar) avisar(e.message); }).then(function () { if (perfil && actual() === 'usuarios') dibujarUsuarios(); });
    };
  });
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

/* ===== Mesa de Entradas ===== */
var FILTROS_M = [
  ['hoy', 'Ingresaron hoy', function (f) { return f.recibido.slice(0, 10) === datosM.hoy; }, 'Hoy no ingresó ningún expediente.'],
  ['pend', 'Pendientes', function (f) { return f.pendiente; }, 'No quedan expedientes pendientes.'],
  ['urg', 'Urgentes', function (f) { return f.pendiente && f.urgente; }, 'No hay urgentes pendientes.'],
  ['rev', 'A revisar', function (f) { return f.pendiente && faltan(f).length; }, 'No hay expedientes con datos incompletos.']
];
function faltan(f) { return [['juz', 'juzgado'], ['nro', 'número'], ['caratula', 'carátula'], ['despacha', 'despachante']].filter(function (c) { return !f[c[0]]; }).map(function (c) { return c[1]; }); }
function dm(iso) { return iso ? (+iso.slice(8, 10)) + '/' + (+iso.slice(5, 7)) : ''; }
function mesa() {
  if (datosM) dibujarMesa(); else $('cuerpo').innerHTML = '<p class="gris">Cargando los ingresos…</p>';
  pedirMesa();
}
function pedirMesa() {
  pedir('mesa').then(function (d) { datosM = d; if (actual() === 'mesa') dibujarMesa(); })
    .catch(function (e) { if (!e.reingresar && actual() === 'mesa') $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudieron cargar los ingresos</b><p>' + esc(e.message) + '</p></div>'; });
}
/** La extensión de Chrome deja una marca en la página (data-mesa-entradas) y abre su pestaña al recibir "mesa-abrir". */
function hayExtension() { return !!document.documentElement.dataset.mesaEntradas; }
function abrirExtension() {
  document.dispatchEvent(new CustomEvent('mesa-abrir'));
  if (!hayExtension()) avisar('La extensión se actualizó. Recargá esta página y probá de nuevo.');
}
function dibujarMesa() {
  var solo = ['Lo propio', 'Solo ausencias'].indexOf(permiso('mesa').nivel) >= 0, edita = permiso('mesa').nivel === 'Ver y editar', ext = hayExtension();
  var filtro = FILTROS_M.filter(function (x) { return x[0] === vistaM; })[0], l = datosM.filas.filter(filtro[2]);
  l.sort(function (a, b) { return a.recibido < b.recibido ? 1 : a.recibido > b.recibido ? -1 : 0; });
  $('cuerpo').innerHTML = (datosM.prueba ? '<div class="franja">Datos de la planilla de prueba de 2027. No son los ingresos que hoy usa la oficina.</div>' : '') +
    '<div class="fila-h"><span class="gris">' + (solo ? 'Los expedientes que despachás vos. ' : '') + (datosM.ultimo ? 'Último correo cargado: ' + dm(datosM.ultimo) + ' a las ' + datosM.ultimo.slice(11) + '.' : 'Todavía no hay correos cargados.') +
    (edita && !ext ? ' Para cargar y aprobar hace falta la extensión de Chrome, que no está en este equipo o hay que actualizarla.' : '') + '</span>' +
    '<button type="button" class="btn der" id="actM">Actualizar</button>' + (edita && ext ? '<button type="button" class="btn pri" id="abrirM">Abrir Mesa de Entradas</button>' : '') + '</div>' +
    '<div class="kpis" role="group" aria-label="Mostrar">' + FILTROS_M.map(function (x) {
      return '<button type="button" class="kpi ' + x[0] + '" data-f="' + x[0] + '" aria-pressed="' + (x[0] === vistaM) + '"><b>' + datosM.filas.filter(x[2]).length + '</b><span>' + x[1] + '</span></button>';
    }).join('') + '</div>' +
    (l.length ? '<div class="tabla"><table class="exptes"><thead><tr><th>Recibido</th><th>Juzgado</th><th>Expediente</th><th>Despacha</th><th>Vence</th></tr></thead><tbody>' + l.map(function (f) {
      var falta = f.pendiente ? faltan(f) : [];
      return '<tr><td data-t="Recibido">' + dm(f.recibido) + ' <span class="gris">' + esc(f.recibido.slice(11)) + '</span></td><td data-t="Juzgado">' + esc(f.juz || '–') + '</td><td><b>' + esc(f.nro || 'Sin número') + '</b> ' + esc(f.caratula) +
        '<div>' + (f.pendiente ? '' : '<span class="pill' + (f.estado === 'Aprobado' ? ' good' : '') + '">' + esc(f.estado) + '</span>') + (f.urgente ? '<span class="pill crit">Urgente</span>' : '') + (falta.length ? '<span class="pill warn">Falta ' + falta.join(', ') + '</span>' : '') + '</div>' +
        '</td><td data-t="Despacha">' + esc(f.despacha || '–') + '</td><td data-t="Vence">' + (dm(f.vence) || '–') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="gris">' + filtro[3] + '</p>');
  $('cuerpo').querySelectorAll('.kpi').forEach(function (b) { b.onclick = function () { vistaM = b.dataset.f; dibujarMesa(); $('cuerpo').querySelector('.kpi.' + vistaM).focus(); }; });
  $('actM').onclick = function () { $('actM').disabled = true; $('actM').textContent = 'Actualizando…'; pedirMesa(); };
  if ($('abrirM')) $('abrirM').onclick = abrirExtension;
}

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
  if (t) return '<div class="cartel turno"><b>Semana de turno</b> · del ' + periodo(t.desde, t.hasta) + '</div>';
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
  $('vistaH').querySelectorAll('.lnk').forEach(function (b) { b.onclick = function () { fichaDias(datosH.personas.filter(function (p) { return p.id === b.dataset.id; })[0]); }; });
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
    var x = leer(f);
    pedir(x[0], x[1]).then(function (d) { datosH = d; cerrarCapa(); dibujarMenu(); dibujarHome(); avisar(ok); })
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
      return '<tr><td><b>' + periodo(f.desde, f.hasta) + '</b></td><td><span class="pill ' + (f.tipo === 'Turno' ? 'warn' : '') + '">' + esc(f.tipo) + '</span></td><td class="gris">' + esc(f.detalle) + '</td>' +
        (borrar ? '<td class="fin"><button type="button" class="lnk" data-n="' + datosH.fechas.indexOf(f) + '" aria-label="Borrar ' + esc(f.tipo) + ', ' + periodo(f.desde, f.hasta) + '">Borrar</button></td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  $('vistaH').innerHTML = '<div class="fila-h"><span class="gris">En las semanas de turno se usan los días de home office de turno de cada persona.</span>' + (ed ? '<button type="button" class="btn pri der" id="altaF">Agregar fecha</button>' : '') + '</div>' +
    (l.length ? tabla(l, ed) : '<p class="gris">No hay próximas fechas cargadas.</p>') + (pasadas.length ? '<h2 class="sub-h">Anteriores</h2>' + tabla(pasadas, false) : '');
  if (ed) $('altaF').onclick = function () {
    fichaHome('Agregar fecha', '<label class="c ancho">Tipo<select name="tipo"><option>Turno</option><option>No laborable</option></select></label><label class="c">Desde<input type="date" name="desde"></label><label class="c">Hasta<input type="date" name="hasta"></label><label class="c ancho">Detalle (opcional)<input type="text" name="detalle" maxlength="100" autocomplete="off"></label>', function (f) {
      return ['agregarFecha', { tipo: f.tipo.value, desde: f.desde.value, hasta: f.hasta.value, detalle: f.detalle.value }];
    }, 'Fecha agregada');
  };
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
      var cl = 'barra-l' + (l.Desde < dias[0] ? ' viene' : '') + (!l.Hasta || l.Hasta > mas(dias[4], 2) ? ' sigue' : ''), st = ' style="grid-column:' + (i + 1) + '/' + (j + 1) + ';grid-row:' + (n + 2) + '" title="' + esc(l.persona + ': ' + lapso(l)) + '"';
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

/* ===== Arranque ===== */
$('plegar').onclick = function () { guardado(CLAVE_PLEGADO, guardado(CLAVE_PLEGADO) === '1' ? '0' : '1'); dibujarMenu(); };
$('salir').onclick = function () { try { google.accounts.id.disableAutoSelect(); } catch (e) { /* sin Google cargado */ } cerrar(); };
$('capa').addEventListener('mousedown', function (e) { if (e.target === this && !this.querySelector('form')) cerrarCapa(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarCapa(); });
window.addEventListener('hashchange', ir);
if (guardado(CLAVE)) entrar(); else mostrarIngreso();
})();
