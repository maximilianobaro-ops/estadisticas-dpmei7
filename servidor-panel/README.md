# Servidor del Panel DPMEI 7

Código del proyecto de Apps Script que atiende a la página `panel/`. Se copia a mano en el editor de Apps Script.

1. Configuración del proyecto → Propiedades de la secuencia de comandos: `padronId` = ID de la planilla del padrón.
2. Ejecutar `probar` una vez desde el editor, para autorizar los permisos.
3. Implementar como aplicación web: ejecutar como el propietario, acceso para cualquier usuario. La URL va en `panel/config.js`.
4. Para actualizar, publicar una versión nueva en la misma implementación, así la URL no cambia.

Audiencias (`Audiencias.gs`, un segundo archivo del mismo proyecto, después de `Código.gs`):

- `audienciasId` = ID de la planilla de audiencias, con las solapas `Audiencias`, `Correos` y `Visado` (títulos en la primera fila).  Las columnas W a Z de `Audiencias` son `Qué pasó`, `Resultado`, `Nueva audiencia` y `Cargó`.
- Para guardar las fichas en Drive y copiar las audiencias del día a la carpeta de la Web de audiencias hace falta el servicio avanzado Drive v3 y el permiso `drive`, que se autoriza ejecutando `probarCarpetaWeb` desde el editor **antes** de publicar la versión. La carpeta va en la propiedad de script `audienciasDiaId` (nunca en el código: el repositorio es público) y la dirección de la web en `audienciasWeb`.

`CFG.SOLO_ADMINISTRADORES` está en `false`: ingresa toda persona activa del padrón con su cuenta de Google. Con `true`, solo quienes pueden editar Usuarios y permisos.

Para pasar a otra cuenta: compartir la planilla con ella, repetir los pasos desde esa cuenta y actualizar `panel/config.js`.
- Despacho, Firma y visado y Estadísticas leen la planilla de Ingresos y Egresos indicada en la propiedad de script `ingresosId`, en solo lectura, salvo los botones "Firmado" y "Observado" (acción `firmar`): escriben la fecha del día o la palabra "Observado" en "Pase Mesa" del expediente, se pueden deshacer el mismo día, y solo para las personas de la propiedad `firmaHabilitados` (IDs de Personas separados por coma, o `todos`; vacía, nadie). `probarFirmado` lo prueba en la planilla de PRUEBA. El botón "Subido" (acción `subir`) escribe la fecha del día en "PJN" de los ya firmados; quién puede usarlo sale de la columna "Subir al PJN" de Permisos ("Lo propio", cada uno lo suyo; "Ver y editar", toda la oficina). `probarSubido` lo prueba en la planilla de PRUEBA. Al cambiar de semestre, se cambia esa propiedad. La página las muestra con `index.html?panel=<sección>`, dentro del panel.
- Historial de vistas en Despacho y Firma y visado: con "Lo propio", el servidor agrega en `otras` las vistas de otras personas, solo de los expedientes que cada uno tiene pendientes y solo para consultar.

Biblioteca (`Biblioteca.gs`, un tercer archivo del mismo proyecto): usa la propiedad de script `bibliotecaId` y la columna `Biblioteca` de la hoja Permisos. Los textos están solo en la planilla.

Dictamen (`Dictamen.gs`, un quinto archivo del mismo proyecto): el botón "Dictamen" de Despacho arma el Word a partir de una plantilla guardada en Drive. La hoja `Dictamen` del padrón dice cuál es (fila `Plantilla`, con el ID del archivo) y cómo se encabeza en cada juzgado; las iniciales salen de la columna `Iniciales` de `Personas`. La plantilla lleva `{{AUTOS}}`, `{{EXPTE}}`, `{{JUZGADO}}`, `{{TRATAMIENTO}}`, `{{FECHA}}` e `{{INICIALES}}`. Nunca se sube al repositorio.

Respaldo (`Respaldo.gs`, un sexto archivo del mismo proyecto): `copiaDiaria` copia las planillas de las propiedades `padronId`, `audienciasId`, `bibliotecaId` e `ingresosId` en `Respaldos / AAAA-MM-DD`, dentro de la carpeta del padrón, y manda a la papelera las copias de más de 30 días. No modifica los originales. Se programa en Activadores: `copiaDiaria`, principal, por tiempo, diario, de 3 a 4, con aviso inmediato de errores. Inicio muestra la última copia a quien administra. Al cambiar de semestre toma sola la planilla nueva de `ingresosId`.
