# Arquitectura de ServiCMS

Este documento describe el comportamiento implementado en el repositorio. La guía de instalación está en [`README.md`](./README.md); las convenciones para cambios y el CLA están en [`CONTRIBUTING.md`](./CONTRIBUTING.md).

## 1. Resumen

ServiCMS es una aplicación PERN: PostgreSQL, Express sobre Node.js y React/Vite. El servidor expone una API JSON bajo `/api`, sirve los medios desde disco y, cuando existe `client/dist`, también entrega la aplicación web y su fallback SPA.

```text
Navegador
  ├─ React/Vite: sitio público y panel /admin
  └─ HTTP /api ──> Express ──> PostgreSQL
                    ├─ JWT y permisos
                    ├─ validación y normalización
                    ├─ medios en MEDIA_ROOT
                    └─ correo saliente (Nodemailer/SMTP)
```

La aplicación organiza páginas, landing, menús y formularios como datos JSONB. El runtime renderiza esos documentos mediante componentes React. El diseño global actual es configurable desde Apariencia; el gestor/cargador de temas todavía no está implementado.

## 2. Mapa del repositorio

```text
.
├─ package.json                 # scripts de desarrollo/build
├─ .env.example                 # contrato de configuración (sin secretos reales)
├─ database/schema.sql          # esquema PostgreSQL idempotente
├─ server/
│  ├─ src/app.js                # middleware, estáticos y montaje de API
│  ├─ src/server.js             # ciclo de vida HTTP
│  ├─ src/config/env.js         # configuración y validaciones
│  ├─ src/db/                   # pool, esquema y seed
│  ├─ src/middleware/           # autenticación, uploads y errores
│  ├─ src/routes/               # endpoints /api/*
│  ├─ src/services/             # medios, correo y respaldos ZIP
│  └─ src/utils/                # validadores, bloques y helpers
├─ client/
│  ├─ src/App.jsx               # rutas públicas y de administración
│  ├─ src/admin/                # módulos del CMS
│  ├─ src/auth/                 # sesión y rutas protegidas
│  ├─ src/builder/              # editor de bloques y propiedades
│  ├─ src/components/           # elementos reutilizables
│  ├─ src/public/               # layout, landing y páginas
│  ├─ src/render/               # renderizado de bloques y formularios
│  └─ src/lib/                  # API, formato, tema visual y hooks
├─ themes/servicms-default/     # scaffold de tema, aún no cargado por runtime
└─ templates/                   # manifiestos de contenido importables
```

## 3. Backend y ciclo HTTP

`server/src/app.js` configura Helmet/CSP, CORS con credenciales, parsers JSON/URL-encoded, cookies, logging y los estáticos. Los archivos de `MEDIA_ROOT` se sirven bajo `MEDIA_URL_PREFIX` (por defecto `/media`) con soporte de rangos para audio/video. La API se monta en `/api`; el build de React se sirve como SPA si existe `client/dist`.

`server/src/server.js` inicia el servidor y cierra recursos al terminar. La configuración se carga desde el `.env` de la raíz mediante `server/src/config/env.js`; `JWT_SECRET` y `DATABASE_URL` son obligatorios. `server/src/db/pool.js` administra el pool de PostgreSQL y las transacciones.

### Rutas HTTP

Los prefijos siguientes se montan desde `server/src/routes/index.js`:

| Prefijo | Responsabilidad | Acceso general |
| --- | --- | --- |
| `/api/health` | Comprobación de PostgreSQL y salud de API. | Público |
| `/api/auth` | Login, logout, sesión actual, perfil y contraseña. | Mixto |
| `/api/public` | `/site`, `/landing`, `/pages/:slug`, `/categories/:id/pages`, `/forms/:id` y `/forms/:id/submit`. | Público; envíos limitados por rate limit |
| `/api/media` | Biblioteca de medios, metadatos y cargas. | Autenticado |
| `/api/categories` | Categorías y permisos asociados. | Autenticado; algunas operaciones solo admin |
| `/api/pages` | CRUD, publicación y duplicado de páginas. | Autenticado; edición/borrado comprobados por permiso |
| `/api/forms` | CRUD de formularios y consulta de envíos. | Autenticado |
| `/api/menus` | CRUD de menús y opciones. | Autenticado |
| `/api/landing` | Lectura y guardado del diseño de landing. | Autenticado con control de acceso |
| `/api/settings` | Apariencia, tipografías y pie del sitio. | Solo admin |
| `/api/users` | Gestión de cuentas y permisos. | Solo admin |
| `/api/site-admin` | Respaldo, plantilla inicial, importación y reinicio. | Solo admin |

Las rutas asíncronas usan `asyncHandler`; los errores se normalizan en el middleware de errores. Las entradas se validan con Zod y las consultas SQL usan parámetros.

## 4. Modelo de datos PostgreSQL

El esquema es `database/schema.sql` y puede aplicarse repetidamente. Usa UUID, claves foráneas, JSONB, triggers `updated_at` e índices parciales.

| Tabla | Propósito y relaciones |
| --- | --- |
| `users` | Cuentas, rol, estado y perfil; avatar opcional relacionado con `media`. |
| `user_access` | Capacidades generales del editor; una fila por usuario. |
| `user_permissions` | Permisos granulares sobre páginas y categorías. |
| `media` | Metadatos de archivos almacenados en disco; incluye miniatura y usuario que carga. |
| `categories` | Categorías con imagen destacada y categoría predeterminada única. |
| `pages` | Páginas, estado, SEO, presentación y bloques JSONB. |
| `page_categories` | Relación muchos-a-muchos entre páginas y categorías. |
| `forms` | Definición JSONB de campos y configuración del formulario. |
| `form_submissions` | Envíos y estado de correo; se elimina al borrar el formulario. |
| `menus` | Árbol de enlaces JSONB, ubicación y presentación. |
| `landing_layout` | Secciones JSONB y menú relacionado; solo un diseño puede estar activo. |
| `site_settings` | Ajustes del sitio en clave/valor JSONB, incluidos tema y pie de página. |

Los bloques de páginas y landing se validan/normalizan en servidor y cliente. El render público evita insertar HTML sin sanear. El detalle de restricciones y migraciones incrementales está en el propio esquema.

## 5. Cliente React

`client/src/App.jsx` declara las rutas `/`, `/:slug` y `/admin/*`. `PublicLayout` comparte la navegación pública y `SiteContext` obtiene `/api/public/site`; `LandingPage` y `PageView` solicitan los documentos públicos correspondientes. `RenderEngine` representa bloques de texto, imagen, video/audio, columnas, botones, carrusel, galería y formularios.

El panel privado pasa por `ProtectedRoute` y `AuthContext`. `AdminLayout` compone los módulos de medios, categorías, páginas, formularios, menús, landing, apariencia y usuarios. `PageBuilder` usa `builder/` para editar bloques y propiedades; `SiteAppearance` conserva paletas y fuentes a través de `/api/settings/theme`.

La interfaz usa Vite en desarrollo con proxy de `/api` y `/media`; en producción Express sirve el build estático.

## 6. Archivos y seguridad

- Multer guarda medios en `MEDIA_ROOT`; `sharp` produce miniaturas. La firma y MIME se validan antes de guardar.
- La sesión usa JWT en cookie `httpOnly`; los roles y permisos se vuelven a verificar en el servidor.
- Helmet aplica CSP; CORS se limita a los orígenes configurados.
- HTML de bloques se sanea tanto en backend como en frontend. Las URL y archivos se validan antes de renderizar/servir.
- Los backups contienen datos de contenido y medios referenciados, no cuentas ni envíos. La importación reemplaza contenido dentro de una transacción y conserva cuentas; el reinicio también conserva cuentas.
- Los ZIP nuevos usan `servicms-site` versión 1. El importador acepta también `nodepress-site` para que respaldos de versiones previas sigan siendo utilizables. Los límites de tamaño se configuran con `MAX_BACKUP_MB` y `MAX_BACKUP_EXPANDED_MB`.
- No se debe confirmar `.env`, medios locales, datos de usuarios ni respaldos de producción.

## 7. Temas y extensibilidad

El tema de apariencia actual es un conjunto de tokens globales procesados por `client/src/lib/siteTheme.js`; el panel guarda esa configuración en `site_settings`. No existe todavía un registro, instalador ni cargador dinámico de temas.

`themes/servicms-default/` es un scaffold comunitario con `theme.json`, `Home.jsx` y `Page.jsx`. El contrato inicial propuesto recibe:

- `Home`: `{ site, sections, renderSection }`. `renderSection(section)` permite al futuro runtime representar los componentes nativos de landing.
- `Page`: `{ page, renderBlocks }`. `renderBlocks(page.blocks, page)` delega el contenido al renderizador seguro del CMS.

Hasta implementar un loader y validación de manifiestos de tema, estos archivos no se importan automáticamente ni se pueden activar desde el administrador.

## 8. Preparación para integraciones AI-Native

No hay un proveedor, modelo, clave ni endpoint de IA incorporado actualmente. Las extensiones deben integrarse detrás de servicios del servidor, validar permisos y entradas, guardar secretos solo en variables de entorno y mantener el comportamiento principal disponible cuando un proveedor externo no esté configurado. No se deben incluir credenciales de IA en el cliente Vite.

## 9. Comandos de desarrollo

Los scripts raíz existentes son `npm run install:all`, `npm run setup`, `npm run dev:server`, `npm run dev:client`, `npm run build` y `npm start`. Las variables y el procedimiento completo están en [`README.md`](./README.md).
