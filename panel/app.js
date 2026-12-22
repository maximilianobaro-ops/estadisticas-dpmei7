(function () {
'use strict';
var CLAVE = 'panelDpmei7Sesion', CLAVE_PLEGADO = 'panelDpmei7Plegado';
var lista = function (t) { return String(t || '').split(',').map(function (x) { return x.trim(); }).filter(String); };
var $ = function (id) { return document.getElementById(id); };
var perfil = null, datosU = null, vistaU = 'personas', filtroU = '', verBajas = false;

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
  { id: 'mesa', nombre: 'Mesa de Entradas', corto: 'Mesa', desc: 'Indicadores de los ingresos.' },
  { id: 'homeoffice', nombre: 'Home office y turnos', corto: 'Home office', desc: 'Quién trabaja en forma remota y semanas de turno.' },
  { id: 'licencias', nombre: 'Licencias', desc: 'Licencias vigentes y próximas.' },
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
  guardado(CLAVE, null); perfil = null; datosU = null; $('cuerpo').innerHTML = '';
  mostrarIngreso(aviso);
}

/* ===== Menú ===== */
function permiso(id) {
  var s = SECCIONES.filter(function (x) { return x.id === id; })[0];
  return s && perfil.secciones.filter(function (p) { return p.seccion === s.nombre; })[0];
}
function visibles() { return SECCIONES.filter(function (s) { return s.id === 'inicio' || permiso(s.id); }); }
function opcion(s, corto) {
  var on = s.id === actual();
  return '<a class="op' + (on ? ' on' : '') + '" href="#' + s.id + '"' + (on ? ' aria-current="page"' : '') + ' title="' + esc(s.nombre) + '">' + icono(s.id) + '<span class="t">' + esc(corto && s.corto || s.nombre) + '</span></a>';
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
    (resto.length ? '<button type="button" id="mas" class="op' + (resto.some(function (s) { return s.id === actual(); }) ? ' on' : '') + '">' + icono('mas') + '<span class="t">Más</span></button>' : '');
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

/* ===== Arranque ===== */
$('plegar').onclick = function () { guardado(CLAVE_PLEGADO, guardado(CLAVE_PLEGADO) === '1' ? '0' : '1'); dibujarMenu(); };
$('salir').onclick = function () { try { google.accounts.id.disableAutoSelect(); } catch (e) { /* sin Google cargado */ } cerrar(); };
$('capa').addEventListener('mousedown', function (e) { if (e.target === this && !this.querySelector('form')) cerrarCapa(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarCapa(); });
window.addEventListener('hashchange', ir);
if (guardado(CLAVE)) entrar(); else mostrarIngreso();
})();
