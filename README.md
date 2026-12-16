# ServiCMS

<p align="center">
  <img src="./client/public/servicms-mark.svg" alt="Logotipo de ServiCMS" width="72" />
</p>

<p align="center">
  <a href="./README.md">Español</a> | <a href="./README.en.md">English</a>
</p>

¿Trabajas en desarrollo o diseño web y necesitas crear un sitio y administrar páginas, landing pages, menús, formularios y medios en un solo lugar? **ServiCMS** reúne esas funciones sin tener que ensamblar herramientas separadas, en un CMS extensible y autohospedable construido con **Node.js, Express, PostgreSQL y React (Vite)**.

Elige ServiCMS por sus constructores visuales y herramientas de contenido integradas, una API y una arquitectura que puedes desplegar y ampliar con tu propio stack, y la opción de añadir integraciones de IA: el núcleo no requiere un proveedor externo. Incluye sitio público, panel de administración, biblioteca de medios y formularios. Es creado y mantenido por **Soporte Servitec**, con dirección fundadora de **Ricardo Luna Santos**.

**Búsquedas relacionadas:**
- CMS open source y autohospedado con Node.js, PostgreSQL y React
- CMS con constructor visual de páginas y landing pages
- CMS con formularios, menús y biblioteca de medios integrados
- CMS extensible con API y preparado para integraciones de IA opcionales

<p align="center">
  <img alt="Node.js 20+" src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white" />
  <img alt="PostgreSQL 14+" src="https://img.shields.io/badge/PostgreSQL-14%2B-4169E1?logo=postgresql&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-UI-61DAFB?logo=react&logoColor=black" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-build-646CFF?logo=vite&logoColor=white" />
  <img alt="Licencia AGPL-3.0-only" src="https://img.shields.io/badge/Licencia-AGPL--3.0--only-3DA639" />
</p>

**Nota:** El desarrollo principal ocurre en [Forgejo](https://git.soporte-servitec.com/rlunas/ServiCMS). Este espejo público de GitHub se sincroniza automáticamente y también es un espacio para la comunidad: si ServiCMS te resulta útil, puedes dejar una ⭐; para reportar un problema o proponer una mejora, abre un *Issue* o un *Pull Request* aquí. ¡Gracias por apoyar el proyecto!

**Repositorios:** [Forgejo (desarrollo principal)](https://git.soporte-servitec.com/rlunas/ServiCMS) · [GitHub (espejo público y comunidad)](https://github.com/utxj-ricardo-luna/ServiCMS)

**Licencia:** GNU AGPLv3 para la comunidad; Soporte Servitec ofrece licenciamiento comercial alternativo para quienes necesiten otros términos. Consulta [Licenciamiento dual](#15-licenciamiento-dual).

Todo el contenido estructurado (páginas, landing, formularios, menús) se guarda como **JSONB** en PostgreSQL. Los archivos se almacenan en **disco local** mediante Multer y se sirven desde `/media`.

---

## Contenido

1. [Características](#1-características)
2. [Estructura del proyecto](#2-estructura-del-proyecto)
3. [Puesta en marcha](#3-puesta-en-marcha)
4. [Variables de entorno](#4-variables-de-entorno)
5. [Esquema de datos](#5-esquema-de-datos-jsonb)
6. [Medios y almacenamiento](#6-medios-con-multer-y-disco-local)
7. [Page Builder](#7-arquitectura-del-page-builder)
8. [Ejemplos](#8-ejemplos-de-json)
9. [Formularios públicos](#9-formularios-públicos)
10. [API](#10-api-resumida)
11. [Seguridad](#11-seguridad)
12. [Despliegue en Linux](#12-despliegue-linux-de-referencia)
13. [Scripts](#13-scripts)
14. [Notas de desarrollo](#14-notas-de-desarrollo)
15. [Licenciamiento dual](#15-licenciamiento-dual)
16. [Patrocinio y donaciones](#16-patrocinio-y-donaciones)
17. [Comunidad y contribuciones](#17-comunidad-y-contribuciones)

---

## 1. Características

| Módulo | Incluye |
| --- | --- |
| **A. Medios** | Carga masiva por arrastre, tarjetas con miniatura, búsqueda, filtros por tipo, eliminación, ruta relativa + URL pública, miniaturas WebP con `sharp`. |
| **B. Categorías** | CRUD con título, descripción e imagen destacada. Categoría automática **“Por defecto”** (índice único parcial que garantiza una sola). |
| **C. Page Builder** | Bloques de texto enriquecido, imagen, botones, columnas anidadas (1–4), carrusel, galería con lightbox y formulario. Arrastrar y soltar con **dnd-kit**, inspector de propiedades y estilos de contenedor. |
| **D. Form Builder** | Paleta de campos arrastrables: texto, email, teléfono, número, textarea, archivo, select, checkbox y fecha. Envío público por `POST` con adjuntos y **Nodemailer**. |
| **E. Usuarios y permisos** | Roles `admin` y `editor`, permisos granulares de edición/borrado por página y por categoría. Login con JWT en cookie `httpOnly` y fallback `Bearer`. |
| **F. Menús dinámicos** | Menús de cabecera, lateral y pie; enlaces a páginas del CMS o URLs externas; **varios subenlaces por enlace hasta dos niveles**; **iconos/emoji** en enlaces y subenlaces; **logotipo** con posición y altura configurables; alineación izquierda/centro/derecha; colores de barra, contenedor, opciones, texto, hover y submenús; activar/desactivar y reordenar. |
| **G. Landing Builder** | Al crear el diseño pregunta si la página usará el **100% de la pantalla** o un porcentaje menor (90%, 80%, 75% o personalizado entre 30% y 100%). Secciones verticales u horizontales, ancho contenedor o completo, activar/desactivar, elegir menú de cabecera e incrustar páginas, formularios, menús o bloques sueltos. |

El sitio público resuelve `/` (landing) y `/:slug` (páginas publicadas) con un **RenderEngine** que interpreta el JSONB: menús, fondos con opacidad, carruseles, galerías, lightbox y formularios interactivos.

---

## 2. Estructura del proyecto

```text
ServiCMS/
├─ .env                      # Configuración única (backend + Vite)
├─ .env.example              # Catálogo de variables para copiar
├─ .gitignore
├─ README.md
├─ README.en.md
├─ ARCHITECTURE.md
├─ CONTRIBUTING.md
├─ NOTICE
├─ LICENSE
├─ .github/
│  └─ FUNDING.yml
├─ database/
│  └─ schema.sql             # Esquema PostgreSQL completo e idempotente
├─ themes/
│  └─ servicms-default/      # Tema base (scaffold comunitario)
├─ templates/
│  ├─ README.md              # Formato de plantillas importables
│  └─ starter/manifest.json  # Ejemplo descargable de contenido
├─ server/
│  ├─ package.json
│  └─ src/
│     ├─ app.js              # Express, Helmet, CORS, estáticos, SPA fallback
│     ├─ server.js           # Arranque y cierre ordenado
│     ├─ config/env.js       # Carga y valida el .env de la raíz
│     ├─ db/
│     │  ├─ pool.js
│     │  ├─ apply-schema.js
│     │  └─ seed.js
│     ├─ middleware/
│     │  ├─ auth.js          # JWT, RBAC y helpers canEdit/canDelete
│     │  ├─ upload.js        # Multer para medios y adjuntos de formularios
│     │  └─ error.js
│     ├─ routes/
│     │  ├─ index.js         # Monta /api/*
│     │  ├─ site-admin.routes.js # Respaldos, importación y reinicio
│     │  ├─ auth.routes.js
│     │  ├─ media.routes.js
│     │  ├─ categories.routes.js
│     │  ├─ pages.routes.js
│     │  ├─ forms.routes.js
│     │  ├─ menus.routes.js
│     │  ├─ users.routes.js
│     │  ├─ landing.routes.js
│     │  └─ public.routes.js # Sitio público y envío de formularios
│     ├─ services/
│     │  ├─ media.service.js
│     │  ├─ site-archive.service.js
│     │  └─ mailer.service.js
│     └─ utils/
│        ├─ blocks.js        # Normalización/validación de bloques
│        ├─ http.js
│        ├─ slug.js
│        └─ validate.js
├─ client/
│  ├─ package.json
│  ├─ vite.config.js         # envDir: '..' + proxy /api y /media
│  └─ src/
│     ├─ main.jsx
│     ├─ App.jsx             # Mapa de rutas públicas y /admin/*
│     ├─ styles.css
│     ├─ auth/               # AuthContext, ProtectedRoute
│     ├─ lib/                # api, format, hooks
│     ├─ components/         # MediaPicker, iconos e interacciones compartidas
│     ├─ builder/            # Motor del Page Builder (dnd-kit)
│     │  ├─ blockRegistry.js
│     │  ├─ blockTree.js
│     │  ├─ BlockEditor.jsx
│     │  ├─ Canvas.jsx
│     │  ├─ Palette.jsx
│     │  ├─ Inspector.jsx
│     │  ├─ BackgroundSettings.jsx
│     │  └─ RichText.jsx
│     ├─ render/             # RenderEngine y PublicForm
│     ├─ public/             # PublicLayout, LandingPage, PageView, SiteContext
│     └─ admin/              # Login, Dashboard y módulos A–G
└─ server/storage/media/     # Medios en desarrollo (ignorado por git)
```

---

## 3. Puesta en marcha

### Requisitos

- Windows PowerShell 5.1 o PowerShell 7
- Para Docker: Docker Desktop con Compose v2
- Para PostgreSQL local: Node.js **20+**, npm 10+, PostgreSQL **14+** y `psql` en `PATH`

### Instalación guiada (Windows)

Desde PowerShell, en la carpeta del proyecto, ejecuta:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

Si ya tienes Node.js instalado, también puedes ejecutarlo con `npm run setup:easy`.

Elige una opción:

1. **Docker (recomendado):** inicia ServiCMS y PostgreSQL juntos. No pide credenciales; genera claves seguras y muestra la clave inicial del administrador al terminar. La configuración queda en `.env.docker` y se conserva para futuras ejecuciones.
2. **PostgreSQL instalado:** pide la contraseña del usuario administrador `postgres`, crea o prepara `cms_user`, `cms_db` y `pgcrypto`, instala dependencias, inicializa los datos, compila el sitio y lo inicia. Respaldará el `.env` existente antes de actualizar la configuración local. Si `cms_user` ya existe, se actualiza su contraseña.

En ambos casos, abre **http://localhost:4000**. El administrador inicial es `admin@example.com`; guarda la contraseña que muestra el instalador.

Para que la primera instalación Docker cargue ejemplos en vez de la bienvenida vacía, antes de ejecutar el instalador define en PowerShell:

```powershell
$env:SERVICMS_SEED_MODE = 'demo'
```

Después ejecuta el instalador normalmente. Omite esa variable para instalar en blanco.

Docker requiere tener Docker Desktop instalado y ejecutándose. Para detenerlo: `docker compose --env-file .env.docker down`. Los datos persisten en volúmenes de Docker.

> El método PostgreSQL local necesita acceso administrativo a PostgreSQL. Si no tienes ese acceso, usa Docker.

### 3.1 Crear la base de datos

```bash
# Con un usuario administrador de PostgreSQL
psql -U postgres -h 127.0.0.1 -d postgres

CREATE ROLE cms_user LOGIN PASSWORD 'REEMPLAZA_ESTA_CLAVE';
CREATE DATABASE cms_db OWNER cms_user;
\q

# Instalar la extensión requerida por el esquema con un administrador
psql -U postgres -h 127.0.0.1 -d cms_db
CREATE EXTENSION IF NOT EXISTS pgcrypto;
\q
```

La conexión por defecto está en `.env`:

```env
DATABASE_URL=postgresql://cms_user:REEMPLAZA_ESTA_CLAVE@127.0.0.1:5432/cms_db
```

### 3.2 Configurar el entorno

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# Linux / macOS
cp .env.example .env
```

Edita `.env` como mínimo:

- `DATABASE_URL`
- `JWT_SECRET` (genera uno aleatorio, mínimo 32 caracteres en producción)
- `MEDIA_ROOT`
- `APP_URL` y `CORS_ORIGINS`
- `ADMIN_PASSWORD` (obligatoria para el seed; usa una clave única de 16 a 72 bytes)
- SMTP si quieres envío real de correos

> El backend carga `.env` desde la raíz y Vite usa `envDir: '..'`. **Solo las variables `VITE_*` se incluyen en el bundle del navegador**; nunca pongas secretos con ese prefijo.

Generar un secreto:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3.3 Instalar dependencias

```bash
npm --prefix server install
npm --prefix client install
```

### 3.4 Aplicar esquema y seed

```bash
npm run setup
```

Antes de ejecutar el setup, configura `ADMIN_PASSWORD` en `.env`. Debe tener entre 16 y 72 bytes; no existe una contraseña inicial por defecto.

Esto ejecuta:

1. `db:schema` → aplica `database/schema.sql` (idempotente).
2. `db:seed` → crea el administrador, la categoría “Por defecto” y los ajustes del sitio. En una terminal interactiva, elige el contenido adicional:
   - **1 (predeterminado):** crea una landing de bienvenida editable; no agrega páginas, formularios ni menús de ejemplo.
   - **2:** crea el formulario de contacto, páginas, menús y landing de demostración existentes.

Al presionar Enter se instala en blanco. En ejecuciones no interactivas, como Docker Compose, el modo predeterminado también es `blank`. Puedes fijar `SERVICMS_SEED_MODE=demo` para cargar los ejemplos sin pregunta. El seed no borra contenido existente cuando se vuelve a ejecutar.

El administrador inicial usa `ADMIN_EMAIL` y `ADMIN_PASSWORD`. El seed no cambia la contraseña de una cuenta existente; cámbiala desde **Mi perfil** antes de publicar.

### 3.5 Desarrollo

En dos terminales:

```bash
# Terminal 1 — API en http://localhost:4000
npm --prefix server run dev

# Terminal 2 — Vite en http://localhost:5173
npm --prefix client run dev
```

Abre **http://localhost:5173**. Vite hace proxy de `/api` y `/media` a `http://localhost:4000`.

### 3.6 Producción local (un solo puerto)

```bash
npm --prefix client run build
npm --prefix server start
```

Express sirve `client/dist` y el fallback SPA (excepto `/api/*` y `/media/*`) en **http://localhost:4000**.

Conveniencia desde la raíz (ver `package.json`):

```bash
npm run install:all
npm run setup
npm run build
npm start
```

### 3.7 Respaldos y plantillas

En **Administrador → Sistema → Respaldos y plantillas**:

- **Descargar respaldo ZIP** exporta páginas, categorías, asociaciones, landing, menús, formularios, configuración y los medios que utiliza el contenido.
- **Subir y aplicar ZIP** reemplaza contenido/configuración/medios actuales; conserva las cuentas, pero no importa contraseñas ni envíos de formularios. Escribe `REEMPLAZAR` en la confirmación.
- **Dejar sitio en blanco** elimina contenido, configuración, medios y permisos granulares; conserva las cuentas de usuario. Escribe `BORRAR` para confirmar.
- **Descargar ejemplo** obtiene una plantilla starter en el mismo formato portable.

Los ZIP tienen un manifiesto `manifest.json` versionado y guardan sus archivos bajo `media/`. El importador valida el formato, las rutas, los tamaños y los tipos de archivo. El tamaño comprimido se configura con `MAX_BACKUP_MB` y el máximo descomprimido con `MAX_BACKUP_EXPANDED_MB`.

En bases anteriores a las portadas de página, la exportación tolera que falte `cover_media_id` y respalda esas portadas como `null`. Para habilitar su persistencia al editar páginas, aplica la migración idempotente desde la raíz:

```bash
npm --prefix server run db:schema
```

Esta migración añade la referencia de imagen de portada; no elimina páginas ni datos existentes. Reinicia el servidor API después de actualizar el código.

Para desarrollar plantillas, revisa [`templates/README.md`](./templates/README.md) y usa [`templates/starter/manifest.json`](./templates/starter/manifest.json) como ejemplo. Importar una plantilla también reemplaza el contenido actual; descarga un respaldo antes de aplicarla.

---

## 4. Variables de entorno

El catálogo completo está en `.env.example`. Resumen:

### Runtime

| Variable | Descripción |
| --- | --- |
| `NODE_ENV` | `development` / `production` / `test`. |
| `HOST`, `PORT` | Escucha del servidor Express. |
| `TRUST_PROXY` | `1` detrás de Nginx (IP real y cookies `secure`). |
| `APP_URL` | URL pública del sitio. |
| `CORS_ORIGINS` | Orígenes permitidos, separados por comas. |
| `LOG_LEVEL` | Nivel informativo (Morgan usa el entorno). |

### Base de datos

| Variable | Descripción |
| --- | --- |
| `DATABASE_URL` | Cadena `postgresql://usuario:clave@host:puerto/base`. |
| `PG_POOL_MAX` | Tamaño máximo del pool. |
| `PG_SSL` | `true` para conexiones TLS gestionadas. |

### Autenticación

| Variable | Descripción |
| --- | --- |
| `JWT_SECRET` | Secreto de firma (obligatorio). |
| `JWT_EXPIRES_IN` | Duración del token (ej. `7d`). |
| `COOKIE_NAME` | Nombre de la cookie de sesión. |
| `COOKIE_SECURE` | `true` con HTTPS. |
| `COOKIE_SAME_SITE` | `lax` por defecto. |

### Medios

| Variable | Descripción |
| --- | --- |
| `MEDIA_ROOT` | Ruta absoluta o relativa a la raíz. Producción: `/var/www/servicms-media`. |
| `MAX_BACKUP_MB` | Tamaño comprimido máximo de un ZIP de respaldo (512 MB por defecto). |
| `MAX_BACKUP_EXPANDED_MB` | Tamaño máximo total al descomprimir (2048 MB por defecto). |
| `MEDIA_URL_PREFIX` | Prefijo público; por defecto `/media`. |
| `MAX_UPLOAD_MB`, `MAX_UPLOAD_FILES` | Límites de la carga masiva. |
| `THUMBNAIL_WIDTH`, `THUMBNAIL_QUALITY` | Miniaturas WebP con `sharp`. |
| `ALLOWED_IMAGE_TYPES`, `ALLOWED_MEDIA_TYPES` | Listas MIME separadas por comas. SVG no está permitido por defecto. Las fuentes WOFF2, WOFF, TTF y OTF están disponibles en la biblioteca de tipografías; cada archivo está limitado a 10 MB. |

### Formularios y correo

| Variable | Descripción |
| --- | --- |
| `FORM_MAX_FILE_MB`, `FORM_MAX_FILES`, `FORM_ALLOWED_TYPES` | Límites de adjuntos del formulario público. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Servidor de correo. Si `SMTP_HOST` está vacío, el envío se marca como `skipped` y se registra en consola. |
| `MAIL_FROM`, `MAIL_TO` | Remitente y destinatario por defecto. |

### Seed y cliente

| Variable | Descripción |
| --- | --- |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador inicial; la contraseña es obligatoria y debe tener entre 16 y 72 bytes. |
| `SITE_NAME`, `SITE_TAGLINE` | Ajustes iniciales del sitio. |
| `VITE_API_BASE` | Base de la API vista por el navegador (`/api`). |
| `VITE_APP_NAME` | Nombre mostrado por el cliente. |

---

## 5. Esquema de datos (JSONB)

Tablas principales:

- `users`, `user_permissions` (RBAC granular por recurso).
- `media` (ruta en disco + URL pública + miniatura).
- `categories` (con `is_default` y `featured_media_id`).
- `pages` (`blocks`, `settings`, `seo` como JSONB; estado `draft`/`published`).
- `page_categories` (N:M página ↔ categoría).
- `forms`, `form_submissions` (datos y metadatos de correo).
- `menus` (`items` y `settings` JSONB, ubicación `header`/`sidebar`/`footer`).
- `landing_layout` (secciones JSONB, una sola activa).
- `site_settings` (clave/valor JSONB).

Cada bloque tiene la forma fija:

```json
{
  "id": "uuid",
  "type": "text | image | columns | button | slider | gallery | form",
  "props": {},
  "style": {}
}
```

Restricciones aplicadas en servidor:

- Máximo **400 bloques**, profundidad **3**.
- Columnas entre **1 y 6** (la UI ofrece 1–4).
- Tipos whitelistados; HTML saneado con `sanitize-html`; URLs validadas.
- Índice **GIN** sobre `pages.blocks` y `landing_layout.sections`.

---

## 6. Medios con Multer y disco local

Flujo de subida (`POST /api/media`, campo `files`):

1. `multer.diskStorage` escribe en `MEDIA_ROOT/AAAA/MM/` con nombre `uuid.ext`.
2. Se valida MIME real y tamaño; si falla, el archivo temporal se elimina.
3. `sharp` genera una miniatura WebP en `thumbs/AAAA/MM/`.
4. Se persiste en `media` la ruta relativa (`storage_path`) y la URL pública (`/media/...`).
5. `express.static` sirve el volumen con soporte de **Range** (necesario para vídeo), `Cache-Control` de 30 días y `X-Content-Type-Options: nosniff`.

Borrado: se resuelve la ruta absoluta y se comprueba que permanezca dentro de `MEDIA_ROOT` antes de eliminar (protección contra *path traversal*), junto con la miniatura y la fila de base de datos.

En producción puedes dejar que Nginx sirva `/media/` directamente para descargar trabajo de Node:

```nginx
location /media/ {
    alias /var/www/servicms-media/;
    add_header Cache-Control "public, max-age=2592000, immutable";
    add_header X-Content-Type-Options nosniff;
    try_files $uri =404;
}
```

---

## 7. Arquitectura del Page Builder

### Estado

`PageBuilder.jsx` mantiene el documento completo:

```js
{
  blocks: [],                 // árbol de bloques
  settings: {},               // maxWidth, paddingY, background...
  seo: { title, description, image }
}
```

El árbol se modifica con funciones inmutables de `builder/blockTree.js` (`insertBlock`, `moveBlock`, `removeBlock`, `updateBlock`, `duplicateBlock`). Las columnas anidan sus bloques en `props.columns[].blocks`, por lo que el mismo motor sirve tanto para la raíz como para columnas.

### ¿Por qué dnd-kit?

Se eligió **dnd-kit** (`@dnd-kit/core`, `sortable`, `utilities`) frente a `react-beautiful-dnd` porque:

- Sigue mantenido y funciona con React 18/StrictMode.
- No depende de `findDOMNode`.
- Permite múltiples sensores (puntero, teclado) y accesibilidad.
- Facilita el arrastre desde una paleta a un lienzo y la ordenación dentro de columnas.

La UI usa un único `DndContext`; el destino se distingue por `data.type` (`palette`, `block`) y por el contenedor (`root` o id de columna).

### Persistencia

`PUT /api/pages/:id` guarda `blocks`, `settings` y `seo`; el servidor normaliza y valida antes de escribir. El editor mantiene un indicador de cambios sin guardar y protege la navegación.

---

## 8. Ejemplos de JSON

### 8.1 Carrusel (`slider`)

```json
{
  "id": "6d0f5d4e-9b7a-4f2e-9a51-2f1c8f0b7a10",
  "type": "slider",
  "props": {
    "items": [
      {
        "id": "e2b7c1a4-3f5d-4a8e-b6c9-1d2e3f4a5b6c",
        "mediaId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
        "url": "/media/2026/11/7c9e6679-7425-40de-944b-e07fc1f90ae7.webp",
        "alt": "Equipo trabajando",
        "caption": "Nuestro equipo"
      },
      {
        "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
        "mediaId": null,
        "url": "https://images.example.com/oficina.jpg",
        "alt": "Oficina",
        "caption": ""
      }
    ],
    "autoplay": true,
    "interval": 5000,
    "transition": 600,
    "effect": "slide",
    "height": 460,
    "showArrows": true,
    "showDots": true
  },
  "style": {
    "background": {
      "type": "color",
      "color": "#0f172a",
      "opacity": 1,
      "imageUrl": "",
      "imageMediaId": null,
      "fixed": false
    }
  }
}
```

`effect` admite `slide` o `fade`.

### 8.2 Columnas (`columns`)

```json
{
  "id": "0f1e2d3c-4b5a-4968-8776-655443322110",
  "type": "columns",
  "props": {
    "gap": 24,
    "columns": [
      {
        "id": "c1a2b3c4-d5e6-4f70-8192-a3b4c5d6e7f8",
        "span": 6,
        "blocks": [
          {
            "id": "b1c2d3e4-f5a6-4b78-9c0d-1e2f3a4b5c6d",
            "type": "text",
            "props": {
              "html": "<h2>Diseño</h2><p>Contenido de la primera columna.</p>",
              "align": "left",
              "size": "md",
              "color": ""
            },
            "style": {}
          }
        ]
      },
      {
        "id": "d2b3c4d5-e6f7-4a89-b0c1-d2e3f4a5b6c7",
        "span": 6,
        "blocks": [
          {
            "id": "e3c4d5e6-f7a8-4b90-c1d2-e3f4a5b6c7d8",
            "type": "image",
            "props": {
              "mediaId": null,
              "url": "/media/2026/11/equipo.webp",
              "alt": "Equipo",
              "caption": "",
              "href": "",
              "target": "_self"
            },
            "style": {}
          }
        ]
      }
    ]
  },
  "style": {}
}
```

`span` se expresa sobre una rejilla de 12 columnas. La suma de los `span` de una fila no debe superar 12.

### 8.3 Sección de landing

```json
{
  "id": "547b7670-d36a-4507-9c65-c07debc1ac61",
  "name": "Hero de bienvenida",
  "enabled": true,
  "layout": "vertical",
  "width": "container",
  "items": [
    {
      "id": "468cecec-030b-4a7d-b4f5-b1748b1ab643",
      "kind": "blocks",
      "pageId": null,
      "formId": null,
      "menuLocation": "header",
      "blocks": [
        {
          "id": "ed9b19e5-d81a-4755-8b8a-8f5b93309c47",
          "type": "text",
          "props": {
            "html": "<h1>Bienvenido</h1><p>Contenido editable desde el panel.</p>",
            "align": "left",
            "size": "md",
            "color": ""
          },
          "style": {}
        }
      ]
    },
    {
      "id": "c9c6bdd4-2c2d-4911-ac76-7a7157f9a1e6",
      "kind": "form",
      "pageId": null,
      "formId": "9c2db5d0-800b-4f85-9b2b-aac37a39db77",
      "menuLocation": "header",
      "blocks": []
    }
  ]
}
```

`kind` admite `page`, `form`, `blocks` y `menu`. Un item `menu` usa `menuLocation` (`header`, `sidebar` o `footer`).

### 8.4 Ajustes de la landing (ancho de página)

El constructor de landing pregunta explícitamente si la página ocupará **el 100% de la pantalla** o **otro porcentaje**. La elección se guarda en `landing_layout.settings`:

```json
{
  "widthPercent": 100,
  "paddingY": 72,
  "background": {
    "type": "color",
    "color": "#f8fafc",
    "imageUrl": "",
    "imageMediaId": null,
    "opacity": 1,
    "fixed": false
  }
}
```

- `widthPercent` admite valores entre **30** y **100**. El servidor lo acota con `normalizeSettings`.
- `100` elimina el límite de ancho y el relleno lateral: el contenido usa todo el ancho de la pantalla.
- Un valor menor centra el contenido en ese porcentaje del ancho, manteniendo el fondo a pantalla completa.
- Si el registro no tiene `widthPercent` (por ejemplo, landings creadas antes de esta opción), el sitio público usa **100** por defecto.

### 8.5 Menús dinámicos (`menus.items` y `menus.settings`)

Cada enlace admite `icon` y una lista recursiva `children`. El servidor limita la profundidad a **2** (enlace → subenlace → subenlace); los niveles adicionales se descartan al guardar.

```json
{
  "items": [
    {
      "id": "b1c2d3e4-f5a6-4b78-9c0d-1e2f3a4b5c6d",
      "label": "Servicios",
      "type": "page",
      "pageId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "url": null,
      "target": "_self",
      "icon": "🛠️",
      "children": [
        {
          "id": "c2d3e4f5-a6b7-4c89-8d0e-2f3a4b5c6d7e",
          "label": "Consultoría",
          "type": "page",
          "pageId": null,
          "url": "/consultoria",
          "target": "_self",
          "icon": "📊",
          "children": [
            {
              "id": "d3e4f5a6-b7c8-4d90-9e0f-3a4b5c6d7e8f",
              "label": "Auditoría",
              "type": "url",
              "pageId": null,
              "url": "https://ejemplo.com/auditoria",
              "target": "_blank",
              "icon": "🔍",
              "children": []
            }
          ]
        }
      ]
    }
  ],
  "settings": {
    "align": "center",
    "logo": {
      "url": "/media/2026/11/logo.webp",
      "mediaId": "9c2db5d0-800b-4f85-9b2b-aac37a39db77",
      "alt": "Mi empresa",
      "href": "/",
      "align": "left",
      "height": 38
    },
    "styles": {
      "barBackground": "#ffffff",
      "containerBackground": "#f8fafc",
      "itemBackground": "transparent",
      "textColor": "#1f2937",
      "hoverBackground": "#eef2ff",
      "hoverTextColor": "#4338ca",
      "submenuBackground": "#ffffff",
      "submenuTextColor": "#4b5563"
    }
  }
}
```

- `align`: alineación de los enlaces dentro de su contenedor (`left`, `center`, `right`).
- `logo.align`: posición del logotipo en la barra (`left`, `center`, `right`); `logo.height` se acota entre **16 y 160 px**.
- `logo.url` acepta rutas internas (`/...`) o HTTP(S). Si está vacío se usa el logotipo o el nombre del sitio.
- Los colores aceptan hexadecimal (`#fff`, `#ffffff`, `#ffffffff`) o `transparent`. Un valor vacío o inválido usa el estilo del tema.
- Los ajustes se guardan en `menus.settings`; los menús antiguos con `{}` conservan el aspecto por defecto.
- El editor incluye una **vista previa en vivo** de la barra que refleja alineación, logotipo, iconos y colores sin necesidad de guardar.
- En el cliente, `client/src/lib/menuSettings.js` centraliza los valores por defecto y convierte los ajustes en variables CSS (`--menu-bar-bg`, `--menu-item-bg`, `--menu-hover-bg`, `--menu-text`, `--menu-justify`, etc.).
- En **Apariencia del sitio → Pie de página** se puede editar texto enriquecido y agregar bloques del constructor (incluidas columnas); el contenido se valida en el servidor y se representa en el sitio público. El diseño se guarda en `site_settings.footer_design`; los enlaces del pie siguen administrándose en Menús dinámicos.

---

## 9. Formularios públicos

1. El visitante completa un formulario renderizado por `PublicForm`.
2. `POST /api/public/forms/:id/submit` recibe `multipart/form-data`; los archivos van en el campo **`files`**.
3. Se valida cada campo según su definición (obligatorios, email, opciones de select, archivos).
4. Se guarda la entrada en `form_submissions` con estado de correo `pending`.
5. `mailer.service.js` envía el correo con Nodemailer y adjuntos; el resultado se actualiza a `sent`, `failed` o `skipped` (sin SMTP configurado).
6. Campo trampa `_hp`: si llega relleno, se responde éxito sin guardar (anti-spam).
7. Rate limit: 20 envíos cada 10 minutos por IP.

Los formularios también se pueden insertar como bloque `form` dentro de una página o como item en la landing.

---

## 10. API resumida

Todas las respuestas usan `{ "data": ... }` y los errores `{ "error": { "message": "...", "details": ... } }`.

| Método | Ruta | Acceso |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Público (rate limited) |
| `GET` | `/api/auth/me` | Autenticado |
| `POST` | `/api/auth/logout` | Autenticado |
| `GET/POST` | `/api/media` | Autenticado |
| `PATCH/DELETE` | `/api/media/:id` | Autenticado |
| `GET/POST` | `/api/categories` | Autenticado / RBAC |
| `GET/POST` | `/api/pages` | Autenticado / RBAC |
| `GET/PUT/DELETE` | `/api/pages/:id` | RBAC por página |
| `GET/POST` | `/api/forms` | Autenticado |
| `GET/PUT/DELETE` | `/api/forms/:id` | Autenticado |
| `GET/POST` | `/api/menus` | Autenticado |
| `GET/PUT/DELETE` | `/api/menus/:id` | Autenticado |
| `GET/POST` | `/api/users` | Solo `admin` |
| `GET/PUT` | `/api/landing` | Autenticado |
| `GET` | `/api/public/site` | Público |
| `GET` | `/api/public/landing` | Público |
| `GET` | `/api/public/pages/:slug` | Público |
| `GET` | `/api/public/forms/:id` | Público |
| `POST` | `/api/public/forms/:id/submit` | Público (rate limited) |
| `GET` | `/api/site-admin/backup` | Solo `admin` |
| `GET` | `/api/site-admin/example-template` | Solo `admin` |
| `POST` | `/api/site-admin/import` | Solo `admin`; confirma reemplazo |
| `POST` | `/api/site-admin/reset` | Solo `admin`; confirma borrado |
| `GET` | `/api/health` | Público |

---

## 11. Seguridad

- JWT firmado; cookie `httpOnly`, `SameSite=Lax` y `Secure` en producción.
- Contraseñas con `bcryptjs` (coste 12).
- Rate limit en login y envíos de formularios.
- Helmet con CSP, `nosniff`, `frameAncestors 'self'`.
- RBAC comprobado en el servidor (`canEditPage`, `canDeletePage`, `canEditCategory`); la UI solo oculta lo que el backend ya protege.
- HTML de bloques saneado en servidor (`sanitize-html`) y en cliente (`DOMPurify`).
- Validación de MIME, firma real del archivo, tamaño y ruta; sin SVG por defecto. La extensión de almacenamiento se genera desde el tipo permitido, nunca desde el nombre enviado por el usuario.
- Los archivos se sirven con `X-Content-Type-Options: nosniff`; HTML/SVG no está permitido por defecto y los archivos deben coincidir con su tipo declarado.
- Los ZIP de ServiCMS validan rutas y contenido multimedia; las importaciones requieren confirmación administrativa. Los respaldos no contienen cuentas ni envíos de formularios.
- ServiCMS se distribuye bajo GNU AGPLv3; consulta [`LICENSE`](./LICENSE) y [`NOTICE`](./NOTICE).

Checklist antes de publicar:

- [ ] `NODE_ENV=production`
- [ ] `JWT_SECRET` aleatorio y largo
- [ ] `COOKIE_SECURE=true` y HTTPS
- [ ] Configurar una `ADMIN_PASSWORD` única antes del seed y cambiar la contraseña del administrador existente
- [ ] Elegir `SERVICMS_SEED_MODE=demo` si el despliegue no interactivo debe cargar datos de ejemplo
- [ ] Configurar SMTP real
- [ ] `TRUST_PROXY=1` si hay Nginx delante
- [ ] Respaldos de PostgreSQL y de `MEDIA_ROOT`
- [ ] Permisos de escritura solo para el usuario del servicio

---

## 12. Despliegue Linux de referencia

```bash
# 1. Dependencias y build
npm --prefix server install --omit=dev
npm --prefix client install
npm --prefix client run build

# 2. Medios
sudo mkdir -p /var/www/servicms-media
sudo chown -R www-data:www-data /var/www/servicms-media

# 3. Variables
cp .env.example .env
# editar .env: NODE_ENV=production, DATABASE_URL, JWT_SECRET, MEDIA_ROOT...

# 4. Esquema y seed
npm --prefix server run setup
```

`/etc/systemd/system/servicms.service`:

```ini
[Unit]
Description=ServiCMS
After=network.target postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/servicms/server
EnvironmentFile=/var/www/servicms/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

`/etc/nginx/sites-available/servicms`:

```nginx
server {
    listen 80;
    server_name servicms.example.com;

    client_max_body_size 520M;

    location /media/ {
        alias /var/www/servicms-media/;
        add_header Cache-Control "public, max-age=2592000, immutable";
        add_header X-Content-Type-Options nosniff;
        try_files $uri =404;
    }

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now servicms
sudo ln -s /etc/nginx/sites-available/servicms /etc/nginx/sites-enabled/servicms
sudo nginx -t && sudo systemctl reload nginx
```

---

## 13. Scripts

### Raíz

| Script | Acción |
| --- | --- |
| `npm run install:all` | Instala servidor y cliente. |
| `npm run setup` | Aplica esquema y permite elegir instalación en blanco o con datos de ejemplo. |
| `npm run dev:server` | API con `--watch`. |
| `npm run dev:client` | Vite en `5173`. |
| `npm run build` | Compila el cliente en `client/dist`. |
| `npm start` | Servidor Express en producción local. |

### Servidor

| Script | Acción |
| --- | --- |
| `npm run dev` | `node --watch src/server.js`. |
| `npm start` | `node src/server.js`. |
| `npm run db:schema` | Aplica `database/schema.sql`. |
| `npm run db:seed` | Crea datos iniciales. |
| `npm run setup` | Esquema y seed interactivo (en blanco por defecto). |

### Cliente

| Script | Acción |
| --- | --- |
| `npm run dev` | Vite. |
| `npm run build` | Build de producción. |
| `npm run preview` | Vista previa del build. |

---

## 14. Notas de desarrollo

- El panel está **exclusivamente** bajo `/admin/*`; las rutas públicas nunca comparten layout ni sesión con el panel.
- `AdminLayout` usa un layout a altura completa (`admin-content--flush`) para los constructores de páginas, formularios y landing.
- La landing activa es única: un índice parcial en PostgreSQL garantiza una sola fila con `is_active = true`.
- La categoría “Por defecto” también es única por índice parcial; el servidor la crea si no existe.
- En desarrollo los correos se registran en consola si no hay SMTP; las entradas de formulario se guardan igualmente.
- Los medios de desarrollo viven en `server/storage/media/` (ignorado por git). En producción usa una ruta fuera del repositorio, por ejemplo `/var/www/servicms-media`.
- Los paquetes nuevos se guardan en la raíz ZIP con `format: "servicms-site"` y `version: 1`; el importador también acepta el formato anterior `nodepress-site` para conservar compatibilidad con respaldos existentes.
- Las plantillas no incluyen cuentas, secretos ni envíos; para crear una, parte de `templates/starter/manifest.json` y documenta cualquier medio requerido.

---

## 15. Licenciamiento dual

ServiCMS se ofrece a la comunidad bajo la **GNU Affero General Public License v3.0 (AGPL-3.0-only)**. La licencia permite usar, estudiar, modificar y redistribuir el proyecto conforme a sus términos, incluidos los requisitos aplicables cuando se ofrece una versión modificada a través de una red. Lee el texto completo en [`LICENSE`](./LICENSE).

Soporte Servitec puede ofrecer una licencia comercial con términos alternativos para organizaciones que necesiten distribuir o modificar ServiCMS sin las obligaciones de publicación aplicables de la AGPL. Consulta antes de iniciar ese uso:

- **Licencias comerciales:** [ricardolunasan@gmail.com](mailto:ricardolunasan@gmail.com)
- **Titular y atribución del proyecto:** [`NOTICE`](./NOTICE)

La licencia comercial cubre únicamente los derechos que Soporte Servitec puede licenciar; dependencias y otros componentes de terceros mantienen sus propias licencias. La opción comercial es alternativa a la AGPL, no elimina los derechos que esta concede a quienes cumplen sus condiciones.

## 16. Patrocinio y donaciones

El apoyo ayuda a financiar mantenimiento, documentación, accesibilidad y nuevas funciones. Puedes patrocinar a Soporte Servitec mediante [GitHub Sponsors](https://github.com/sponsors/utxj-ricardo-luna) cuando el perfil tenga habilitado el programa. Para otras modalidades de patrocinio o donación, escribe a [ricardolunasan@gmail.com](mailto:ricardolunasan@gmail.com?subject=Patrocinio%20de%20ServiCMS).

[![Donar con PayPal](https://img.shields.io/badge/Donar-PayPal-00457C?style=for-the-badge&logo=paypal&logoColor=white)](https://www.paypal.com/donate/?hosted_button_id=RLSRFBKVAGB62)

La configuración del botón de patrocinio está en [`.github/FUNDING.yml`](./.github/FUNDING.yml).

## 17. Comunidad y contribuciones

- **Desarrollo principal:** [Forgejo de Soporte Servitec](https://git.soporte-servitec.com/rlunas/ServiCMS)
- **Issues y pull requests de la comunidad:** [GitHub](https://github.com/utxj-ricardo-luna/ServiCMS)
- **Guía para colaborar y CLA:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Mapa técnico del código:** [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- **Scaffold de temas:** [`themes/servicms-default/`](./themes/servicms-default/)

El directorio `themes/` aporta un punto de partida para crear temas. El cargador dinámico de temas aún no forma parte del runtime; mientras tanto, la presentación activa se configura desde Apariencia y los componentes base documentan el contrato propuesto.
