# Plantillas de contenido de ServiCMS

Este directorio contiene manifiestos de contenido que pueden importarse desde **Administrador → Sistema → Respaldos y plantillas**.

## Plantilla inicial

`starter/manifest.json` es la fuente del ZIP inicial que descarga el administrador. Utiliza el formato versionado `servicms-site` y no contiene cuentas, envíos de formularios ni medios.

Para preparar un ZIP manualmente:

1. Coloca `manifest.json` en la raíz del archivo.
2. Si el manifiesto declara archivos multimedia, agrega cada archivo original en `media/<storage_path>` y cada miniatura en `media/<thumbnail_path>`.
3. Mantén las rutas, tamaños y metadatos de medios sincronizados con el manifiesto.
4. Comprueba el ZIP en una instalación de prueba antes de distribuirlo.

El importador valida el formato, la estructura, las rutas y los tipos reales de archivo. También acepta `nodepress-site` para mantener compatibilidad con respaldos anteriores.

**Importar una plantilla reemplaza el contenido, la configuración y los medios del sitio; conserva las cuentas, pero no restaura envíos ni contraseñas.** Descarga un respaldo antes de probar una plantilla.

Los temas visuales tienen su scaffold separado en [`../themes/servicms-default/`](../themes/servicms-default/). El cargador dinámico de temas aún no está integrado en el runtime.
