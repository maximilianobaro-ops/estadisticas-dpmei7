# Servidor del Panel DPMEI 7

Código del proyecto de Apps Script que atiende a la página `panel/`. Se copia a mano en el editor de Apps Script.

1. Configuración del proyecto → Propiedades de la secuencia de comandos: `padronId` = ID de la planilla del padrón.
2. Ejecutar `probar` una vez desde el editor, para autorizar los permisos.
3. Implementar como aplicación web: ejecutar como el propietario, acceso para cualquier usuario. La URL va en `panel/config.js`.
4. Para actualizar, publicar una versión nueva en la misma implementación, así la URL no cambia.

Mientras `CFG.SOLO_ADMINISTRADORES` sea `true`, solo ingresan quienes pueden editar Usuarios y permisos.

Para pasar a otra cuenta: compartir la planilla con ella, repetir los pasos desde esa cuenta y actualizar `panel/config.js`.
