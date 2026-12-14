# Contribuir a ServiCMS

¡Gracias por ayudar a mejorar ServiCMS! El desarrollo principal se sincroniza desde [Forgejo](https://git.soporte-servitec.com/rlunas/ServiCMS). La comunidad también puede abrir **Issues y Pull Requests directamente en el espejo de GitHub**: <https://github.com/utxj-ricardo-luna/ServiCMS>.

## Preparar el entorno

### Requisitos

- Node.js 20 o superior y npm 10 o superior.
- PostgreSQL 14 o superior.
- Git.

### Instalación local

1. Clona el repositorio principal o crea un fork del espejo de GitHub.
2. Desde la raíz, instala las dependencias:

   ```bash
   npm run install:all
   ```

3. Copia `.env.example` a `.env` y configura, como mínimo, `DATABASE_URL`, `JWT_SECRET` y `ADMIN_PASSWORD`. En PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   En Linux/macOS:

   ```bash
   cp .env.example .env
   ```

   Usa valores locales y no compartas ni confirmes `.env`.
4. Prepara la base de datos y crea los datos iniciales:

   ```bash
   npm run setup
   ```

5. Abre dos terminales desde la raíz y ejecuta:

   ```bash
   npm run dev:server
   ```

   ```bash
   npm run dev:client
   ```

   La API escucha por defecto en el puerto `4000` y Vite sirve el cliente en `5173`.

Antes de enviar cambios, ejecuta las pruebas del servidor y el build:

```bash
npm --prefix server test
npm run build
```

Consulta [`README.md`](./README.md) para los detalles de PostgreSQL, configuración SMTP, despliegue y variables disponibles.

## Guía de cambios

- Usa módulos ES, componentes React funcionales y hooks; mantén el estilo existente de indentación, comillas y nombres.
- Mantén la validación del servidor en las rutas/servicios y utiliza consultas PostgreSQL parametrizadas. No confíes en validaciones hechas solo en el cliente.
- Para nuevas propiedades JSONB, conserva compatibilidad con los documentos guardados y actualiza sus normalizadores y el render correspondiente.
- Añade pruebas enfocadas cuando el cambio incorpora comportamiento o corrige un defecto.
- Mantén cambios acotados, accesibles y responsivos. Evita agregar proveedores externos o dependencias sin explicar el motivo.
- No subas secretos, credenciales, datos reales de usuarios, archivos de `server/storage/` ni el `.env`.
- Describe en el Pull Request el problema, la solución, los pasos de validación y cualquier cambio que afecte migraciones o compatibilidad.

## Crear un tema

El punto de partida está en [`themes/servicms-default/`](./themes/servicms-default/). Edita `theme.json` y los componentes `Home.jsx` y `Page.jsx`, conserva sus entradas declaradas y documenta cualquier dependencia o recurso añadido. El contrato de props se explica en [`ARCHITECTURE.md`](./ARCHITECTURE.md).

**Estado actual:** el directorio es un scaffold para la comunidad; ServiCMS todavía no carga temas dinámicamente. No presentes un tema como instalable desde el administrador hasta que exista un cargador compatible.

## Acuerdo de contribución (CLA)

Al enviar una contribución, el colaborador declara que tiene derecho a aportarla y acepta lo siguiente:

> Conservo la titularidad y el crédito de mi contribución. Otorgo a Soporte Servitec una licencia mundial, perpetua, irrevocable, no exclusiva, gratuita, libre de regalías y sublicenciable para usar, reproducir, modificar, preparar obras derivadas, distribuir, ejecutar, exhibir y sublicenciar mi contribución, por separado o como parte de ServiCMS, bajo la AGPL-3.0-only y bajo otros términos, incluidos términos comerciales. Esta licencia permite a Soporte Servitec mantener la opción de licenciamiento dual del proyecto. No cedo la titularidad de mis derechos de autor.

También confirmo que la contribución es original o que tengo autorización para enviarla, y que identificaré cualquier código o recurso de terceros y sus licencias. No incluyas material que no puedas licenciar en esos términos. Si no aceptas este acuerdo, no envíes la contribución.

La atribución de los colaboradores se conservará en el historial y los avisos aplicables. Este CLA se aplica únicamente a las contribuciones que cada colaborador envía; no cambia las licencias de terceros.
