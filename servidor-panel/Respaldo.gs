/**
 * Panel DPMEI 7 · Respaldo.
 * Copia diaria de las planillas en "Respaldos / AAAA-MM-DD", dentro de la carpeta del padrón. Solo lee los originales.
 * La dispara un activador diario de copiaDiaria. Si algo falla, termina con error y Google avisa por correo al dueño.
 */

var DIAS_RESPALDO = 30;
var PROPS_RESPALDO = ['padronId', 'audienciasId', 'bibliotecaId', 'ingresosId']; // propiedades de script con el ID de cada planilla
var CARPETA_DRIVE = 'application/vnd.google-apps.folder';

/** También se puede ejecutar a mano: reemplaza la copia de ese día. */
function copiaDiaria() {
  var pr = PropertiesService.getScriptProperties(), ahora = new Date(), TZ = 'America/Argentina/Buenos_Aires';
  var hoy = Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd'), errores = [], hechas = 0, raiz, dia;
  try {
    raiz = carpetaRespaldos_();
    // Con otro nombre hasta terminar: una carpeta con solo la fecha es siempre una copia completa.
    dia = crearCarpeta_(hoy + ' (en curso)', raiz);
    PROPS_RESPALDO.forEach(function (p) {
      try {
        var id = pr.getProperty(p); if (!id) throw new Error('falta la propiedad de script');
        Drive.Files.copy({ name: Drive.Files.get(id, { fields: 'name' }).name + ' (respaldo ' + hoy + ')', parents: [dia] }, id, { fields: 'id' });
        hechas++;
      } catch (e) { errores.push(p + ': ' + e.message); }
    });
    if (!errores.length) {
      var previas = carpetasDe_(raiz);
      Drive.Files.update({ name: hoy }, dia);
      var limite = Utilities.formatDate(new Date(ahora.getTime() - DIAS_RESPALDO * 864e5), TZ, 'yyyy-MM-dd');
      previas.forEach(function (c) {
        if (c.id === dia) return;
        var m = /^(\d{4}-\d{2}-\d{2})( \(en curso\))?$/.exec(c.name); // "Código" y cualquier otra carpeta no se tocan
        if (m && (m[1] < limite || m[1] === hoy || m[2])) Drive.Files.update({ trashed: true }, c.id);
      });
    }
  } catch (e) { errores.push(e.message); }
  var r = leerRespaldo_();
  if (errores.length) r.error = Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd HH:mm');
  else r = { ultima: Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd HH:mm'), planillas: hechas };
  pr.setProperty('respaldoEstado', JSON.stringify(r));
  if (errores.length) throw new Error('Respaldo incompleto (' + hechas + ' de ' + PROPS_RESPALDO.length + '). ' + errores.join(' · '));
  console.log('Respaldo ' + hoy + ': ' + hechas + ' planillas.');
}

function leerRespaldo_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('respaldoEstado')) || {}; } catch (e) { return {}; }
}

/** Para Inicio, solo a quien administra: { ultima, planillas, error, atrasada }. Atrasada: más de 36 horas sin una copia completa. */
function estadoRespaldo_() {
  var r = leerRespaldo_(); if (!r.ultima && !r.error) return null;
  r.atrasada = !r.ultima || Date.now() - new Date(r.ultima.replace(' ', 'T') + ':00-03:00').getTime() > 36 * 36e5;
  return r;
}

function carpetaRespaldos_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('respaldosId');
  if (id) { if (Drive.Files.get(id, { fields: 'trashed' }).trashed) throw new Error('la carpeta Respaldos está en la papelera'); return id; }
  id = crearCarpeta_('Respaldos', Drive.Files.get(padronId_(), { fields: 'parents' }).parents[0]);
  crearCarpeta_('Código', id);
  pr.setProperty('respaldosId', id);
  return id;
}
function crearCarpeta_(nombre, padre) { return Drive.Files.create({ name: nombre, mimeType: CARPETA_DRIVE, parents: [padre] }, null, { fields: 'id' }).id; }
function carpetasDe_(id) {
  return Drive.Files.list({ q: "'" + id + "' in parents and mimeType = '" + CARPETA_DRIVE + "' and trashed = false", fields: 'files(id,name)', pageSize: 1000 }).files || [];
}
