# ServiCMS

<p align="center">
  <img src="./client/public/servicms-mark.svg" alt="ServiCMS logo" width="72" />
</p>

<p align="center">
  <a href="./README.md">Español</a> | <a href="./README.en.md">English</a>
</p>

Are you a web developer or designer looking to build and manage pages, landing pages, menus, forms, and media in one place? **ServiCMS** brings these capabilities together without stitching together separate tools, in an extensible, self-hosted CMS built with **Node.js, Express, PostgreSQL, and React (Vite)**.

Choose ServiCMS for its built-in visual builders and content tools, an API and architecture you can deploy and extend on your own stack, and optional AI integrations: the core does not require an external provider. It includes a public website, an administration panel, a media library, and forms. Created and maintained by **Soporte Servitec**, founded by **Ricardo Luna Santos**.

**Related searches:**
- Open-source, self-hosted CMS with Node.js, PostgreSQL, and React
- CMS with visual page and landing-page builders
- CMS with built-in forms, menus, and media library
- Extensible CMS with an API and optional AI integrations

<p align="center">
  <img alt="Node.js 20+" src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white" />
  <img alt="PostgreSQL 14+" src="https://img.shields.io/badge/PostgreSQL-14%2B-4169E1?logo=postgresql&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-UI-61DAFB?logo=react&logoColor=black" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-build-646CFF?logo=vite&logoColor=white" />
  <img alt="AGPL-3.0-only license" src="https://img.shields.io/badge/License-AGPL--3.0--only-3DA639" />
</p>

**Note:** Primary development takes place on [Forgejo](https://git.soporte-servitec.com/rlunas/ServiCMS). This public GitHub mirror is synchronized automatically and is also a community space: if ServiCMS is useful to you, leave a ⭐; to report a problem or suggest an improvement, open an *Issue* or *Pull Request* here. Thanks for supporting the project!

**Repositories:** [Forgejo (primary development)](https://git.soporte-servitec.com/rlunas/ServiCMS) · [GitHub (public mirror and community)](https://github.com/utxj-ricardo-luna/ServiCMS)

**License:** GNU AGPLv3 for the community; Soporte Servitec offers alternative commercial licensing for those who need different terms. See [Dual licensing](#15-dual-licensing).

All structured content (pages, landing pages, forms, and menus) is stored as **JSONB** in PostgreSQL. Files are stored on the **local disk** using Multer and served from `/media`.

---

## Contents

1. [Features](#1-features)
2. [Project structure](#2-project-structure)
3. [Getting started](#3-getting-started)
4. [Environment variables](#4-environment-variables)
5. [Data schema](#5-data-schema-jsonb)
6. [Media and storage](#6-media-with-multer-and-local-storage)
7. [Page Builder](#7-page-builder-architecture)
8. [Examples](#8-json-examples)
9. [Public forms](#9-public-forms)
10. [API](#10-api-overview)
11. [Security](#11-security)
12. [Linux deployment](#12-linux-deployment-reference)
13. [Scripts](#13-scripts)
14. [Development notes](#14-development-notes)
15. [Dual licensing](#15-dual-licensing)
16. [Sponsorship and donations](#16-sponsorship-and-donations)
17. [Community and contributions](#17-community-and-contributions)

---

## 1. Features

| Module | Includes |
| --- | --- |
| **A. Media** | Drag-and-drop bulk uploads, thumbnail cards, search, type filters, deletion, relative paths + public URLs, and WebP thumbnails with `sharp`. |
| **B. Categories** | CRUD with a title, description, and featured image. Automatic **“Default”** category (a partial unique index ensures there is only one). |
| **C. Page Builder** | Rich-text, image, button, nested-column (1–4), carousel, gallery with lightbox, and form blocks. Drag and drop with **dnd-kit**, a property inspector, and container styles. |
| **D. Form Builder** | Draggable field palette: text, email, phone, number, textarea, file, select, checkbox, and date. Public `POST` submissions with attachments and **Nodemailer**. |
| **E. Users and permissions** | `admin` and `editor` roles, granular edit/delete permissions per page and category. Login with JWT in an `httpOnly` cookie and a `Bearer` fallback. |
| **F. Dynamic menus** | Header, sidebar, and footer menus; links to CMS pages or external URLs; **multiple sublinks per link, up to two levels**; **icons/emoji** on links and sublinks; configurable **logo** position and height; left/center/right alignment; bar, container, item, text, hover, and submenu colors; enable/disable and reorder. |
| **G. Landing Builder** | When creating a layout, choose whether the page uses **100% of the screen** or a smaller percentage (90%, 80%, 75%, or a custom value from 30% to 100%). Vertical or horizontal sections, container or full width, enable/disable sections, choose a header menu, and embed pages, forms, menus, or standalone blocks. |

The public website serves `/` (landing page) and `/:slug` (published pages) using a **RenderEngine** that interprets the JSONB content: menus, translucent backgrounds, carousels, galleries, lightboxes, and interactive forms.

---

## 2. Project structure

```text
ServiCMS/
├─ .env                      # Shared configuration (backend + Vite)
├─ .env.example              # Environment variable reference to copy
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
│  └─ schema.sql             # Complete, idempotent PostgreSQL schema
├─ themes/
│  └─ servicms-default/      # Community theme scaffold
├─ templates/
│  ├─ README.md              # Importable template format
│  └─ starter/manifest.json  # Downloadable content example
├─ server/
│  ├─ package.json
│  └─ src/
│     ├─ app.js              # Express, Helmet, CORS, static files, SPA fallback
│     ├─ server.js           # Startup and graceful shutdown
│     ├─ config/env.js       # Loads and validates the root .env file
│     ├─ db/
│     │  ├─ pool.js
│     │  ├─ apply-schema.js
│     │  └─ seed.js
│     ├─ middleware/
│     │  ├─ auth.js          # JWT, RBAC, and canEdit/canDelete helpers
│     │  ├─ upload.js        # Multer for media and form attachments
│     │  └─ error.js
│     ├─ routes/
│     │  ├─ index.js         # Mounts /api/*
│     │  ├─ site-admin.routes.js # Backups, imports, and reset
│     │  ├─ auth.routes.js
│     │  ├─ media.routes.js
│     │  ├─ categories.routes.js
│     │  ├─ pages.routes.js
│     │  ├─ forms.routes.js
│     │  ├─ menus.routes.js
│     │  ├─ users.routes.js
│     │  ├─ landing.routes.js
│     │  └─ public.routes.js # Public site and form submissions
│     ├─ services/
│     │  ├─ media.service.js
│     │  ├─ site-archive.service.js
│     │  └─ mailer.service.js
│     └─ utils/
│        ├─ blocks.js        # Block normalization/validation
│        ├─ http.js
│        ├─ slug.js
│        └─ validate.js
├─ client/
│  ├─ package.json
│  ├─ vite.config.js         # envDir: '..' + /api and /media proxy
│  └─ src/
│     ├─ main.jsx
│     ├─ App.jsx             # Public and /admin/* route map
│     ├─ styles.css
│     ├─ auth/               # AuthContext, ProtectedRoute
│     ├─ lib/                # api, format, hooks
│     ├─ components/         # MediaPicker, icons, and shared interactions
│     ├─ builder/            # Page Builder engine (dnd-kit)
│     │  ├─ blockRegistry.js
│     │  ├─ blockTree.js
│     │  ├─ BlockEditor.jsx
│     │  ├─ Canvas.jsx
│     │  ├─ Palette.jsx
│     │  ├─ Inspector.jsx
│     │  ├─ BackgroundSettings.jsx
│     │  └─ RichText.jsx
│     ├─ render/             # RenderEngine and PublicForm
│     ├─ public/             # PublicLayout, LandingPage, PageView, SiteContext
│     └─ admin/              # Login, Dashboard, and modules A–G
└─ server/storage/media/     # Development media (ignored by git)
```

---

## 3. Getting started

### Requirements

- Windows PowerShell 5.1 or PowerShell 7
- For Docker: Docker Desktop with Compose v2
- For local PostgreSQL: Node.js **20+**, npm 10+, PostgreSQL **14+**, and `psql` on `PATH`

### Guided installation (Windows)

From PowerShell, in the project directory, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

If Node.js is already installed, you can also run `npm run setup:easy`.

Choose an option:

1. **Docker (recommended):** starts ServiCMS and PostgreSQL together. No credentials are requested; secure keys are generated, and the initial administrator password is displayed when setup finishes. Configuration is saved in `.env.docker` and reused on later runs.
2. **Installed PostgreSQL:** asks for the PostgreSQL `postgres` administrator password, creates or prepares `cms_user`, `cms_db`, and `pgcrypto`, installs dependencies, initializes the data, builds the site, and starts it. The existing `.env` is backed up before local configuration is updated. If `cms_user` already exists, its password is changed.

In either case, open **http://localhost:4000**. The initial administrator is `admin@example.com`; save the password shown by the installer.

To load the example content on the first Docker installation instead of the blank welcome page, set this in PowerShell before running the installer:

```powershell
$env:SERVICMS_SEED_MODE = 'demo'
```

Then run the installer as usual. Omit this variable to install a blank site.

Docker Desktop must be installed and running. To stop it, run `docker compose --env-file .env.docker down`. Data persists in Docker volumes.

> The local PostgreSQL option requires administrator access to PostgreSQL. If you do not have that access, use Docker.

### 3.1 Create the database

```bash
# Connect as a PostgreSQL administrator
psql -U postgres -h 127.0.0.1 -d postgres

CREATE ROLE cms_user LOGIN PASSWORD 'REPLACE_WITH_A_PASSWORD';
CREATE DATABASE cms_db OWNER cms_user;
\q

# Install the required extension as an administrator
psql -U postgres -h 127.0.0.1 -d cms_db
CREATE EXTENSION IF NOT EXISTS pgcrypto;
\q
```

The default connection string in `.env` is:

```env
DATABASE_URL=postgresql://cms_user:REPLACE_WITH_A_PASSWORD@127.0.0.1:5432/cms_db
```

### 3.2 Configure the environment

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# Linux / macOS
cp .env.example .env
```

At a minimum, edit `.env` and set:

- `DATABASE_URL`
- `JWT_SECRET` (generate a random value; at least 32 characters in production)
- `MEDIA_ROOT`
- `APP_URL` and `CORS_ORIGINS`
- `ADMIN_PASSWORD` (required for seeding; use a unique password from 16 to 72 bytes)
- SMTP settings if you want to send real emails

> The backend loads `.env` from the repository root, and Vite uses `envDir: '..'`. **Only `VITE_*` variables are included in the browser bundle**; never put secrets behind that prefix.

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3.3 Install dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 3.4 Apply the schema and seed data

```bash
npm run setup
```

Before setup, configure `ADMIN_PASSWORD` in `.env`. It must be between 16 and 72 bytes; there is no default administrator password.

The setup process:

1. `db:schema` applies `database/schema.sql` (idempotent).
2. `db:seed` creates the administrator, the **Default** category, and site settings. In an interactive terminal, choose the additional content:
   - **1 (default):** creates an editable welcome landing page; no example pages, forms, or menus are added.
   - **2:** creates the existing contact form, example pages, menus, and demo landing page.

Press Enter to install a blank site. Non-interactive runs, such as Docker Compose, also default to `blank`. Set `SERVICMS_SEED_MODE=demo` to load examples without a prompt. Re-running the seed does not delete existing content.

The initial administrator uses `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The seed does not change an existing account's password; change it from **My Profile** before publishing.

### 3.5 Development

In two terminals:

```bash
# Terminal 1 — API at http://localhost:4000
npm --prefix server run dev

# Terminal 2 — Vite at http://localhost:5173
npm --prefix client run dev
```

Open **http://localhost:5173**. Vite proxies `/api` and `/media` to `http://localhost:4000`.

### 3.6 Local production (single port)

```bash
npm --prefix client run build
npm --prefix server start
```

Express serves `client/dist` and the SPA fallback (except `/api/*` and `/media/*`) at **http://localhost:4000**.

Convenience commands from the repository root (see `package.json`):

```bash
npm run install:all
npm run setup
npm run build
npm start
```

### 3.7 Backups and templates

In **Administrator → System → Backups and Templates**:

- **Download ZIP backup** exports pages, categories, associations, landing pages, menus, forms, settings, and media used by the content.
- **Upload and apply ZIP** replaces current content/settings/media; accounts are retained, but passwords and form submissions are not imported. Type the exact confirmation word `REEMPLAZAR` (Spanish for “replace”).
- **Clear site content** removes content, settings, media, and granular permissions; user accounts are retained. Type the exact confirmation word `BORRAR` (Spanish for “delete”).
- **Download example** gets a starter template in the same portable format.

ZIP files have a versioned `manifest.json` and store their files under `media/`. The importer validates the format, paths, sizes, and file types. The compressed size limit is configured with `MAX_BACKUP_MB`, and the expanded size limit with `MAX_BACKUP_EXPANDED_MB`.

For databases created before page covers were supported, export tolerates a missing `cover_media_id` and backs up those covers as `null`. To enable cover persistence when editing pages, apply the idempotent migration from the repository root:

```bash
npm --prefix server run db:schema
```

This migration adds the cover image reference; it does not delete pages or existing data. Restart the API server after updating the code.

To develop templates, see [`templates/README.md`](./templates/README.md) and use [`templates/starter/manifest.json`](./templates/starter/manifest.json) as an example. Importing a template also replaces current content; download a backup before applying one.

---

## 4. Environment variables

The full reference is in `.env.example`. Summary:

### Runtime

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` / `production` / `test`. |
| `HOST`, `PORT` | Express server binding. |
| `TRUST_PROXY` | Set to `1` behind Nginx (real client IP and `secure` cookies). |
| `APP_URL` | Public site URL. |
| `CORS_ORIGINS` | Comma-separated list of allowed origins. |
| `LOG_LEVEL` | Logging level (Morgan uses the environment). |

### Database

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | `postgresql://user:password@host:port/database` connection string. |
| `PG_POOL_MAX` | Maximum pool size. |
| `PG_SSL` | Set to `true` for managed TLS connections. |

### Authentication

| Variable | Description |
| --- | --- |
| `JWT_SECRET` | Signing secret (required). |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`). |
| `COOKIE_NAME` | Session cookie name. |
| `COOKIE_SECURE` | Set to `true` when using HTTPS. |
| `COOKIE_SAME_SITE` | Defaults to `lax`. |

### Media

| Variable | Description |
| --- | --- |
| `MEDIA_ROOT` | Absolute path or path relative to the repository root. Production example: `/var/www/servicms-media`. |
| `MAX_BACKUP_MB` | Maximum compressed ZIP backup size (512 MB by default). |
| `MAX_BACKUP_EXPANDED_MB` | Maximum total size after extraction (2048 MB by default). |
| `MEDIA_URL_PREFIX` | Public URL prefix; defaults to `/media`. |
| `MAX_UPLOAD_MB`, `MAX_UPLOAD_FILES` | Bulk upload limits. |
| `THUMBNAIL_WIDTH`, `THUMBNAIL_QUALITY` | WebP thumbnails generated with `sharp`. |
| `ALLOWED_IMAGE_TYPES`, `ALLOWED_MEDIA_TYPES` | Comma-separated MIME type lists. SVG is not allowed by default. WOFF2, WOFF, TTF, and OTF fonts are available in the font library; each file is limited to 10 MB. |

### Forms and email

| Variable | Description |
| --- | --- |
| `FORM_MAX_FILE_MB`, `FORM_MAX_FILES`, `FORM_ALLOWED_TYPES` | Public form attachment limits. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Mail server. If `SMTP_HOST` is empty, the email is marked `skipped` and logged to the console. |
| `MAIL_FROM`, `MAIL_TO` | Default sender and recipient. |

### Seed and client

| Variable | Description |
| --- | --- |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial administrator; the password is required and must be 16 to 72 bytes long. |
| `SITE_NAME`, `SITE_TAGLINE` | Initial site settings. |
| `SERVICMS_SEED_MODE` | `blank` or `demo` for non-interactive setup. |
| `VITE_API_BASE` | API base URL used by the browser (`/api`). |
| `VITE_APP_NAME` | Name displayed by the client. |

---

## 5. Data schema (JSONB)

Main tables:

- `users`, `user_permissions` (resource-level granular RBAC).
- `media` (disk path + public URL + thumbnail).
- `categories` (with `is_default` and `featured_media_id`).
- `pages` (`blocks`, `settings`, and `seo` as JSONB; `draft`/`published` status).
- `page_categories` (many-to-many page ↔ category).
- `forms`, `form_submissions` (data and email metadata).
- `menus` (`items` and `settings` JSONB, `header`/`sidebar`/`footer` locations).
- `landing_layout` (JSONB sections, only one active).
- `site_settings` (JSONB key/value).

Each block has this fixed shape:

```json
{
  "id": "uuid",
  "type": "text | image | columns | button | slider | gallery | form",
  "props": {},
  "style": {}
}
```

Server-enforced constraints:

- Maximum **400 blocks**, depth **3**.
- Between **1 and 6** columns (the UI offers 1–4).
- Whitelisted types; HTML sanitized with `sanitize-html`; URLs validated.
- **GIN** index on `pages.blocks` and `landing_layout.sections`.

---

## 6. Media with Multer and local storage

Upload flow (`POST /api/media`, `files` field):

1. `multer.diskStorage` writes to `MEDIA_ROOT/YYYY/MM/` using a `uuid.ext` filename.
2. The real MIME type and size are validated; temporary files are deleted if validation fails.
3. `sharp` generates a WebP thumbnail in `thumbs/YYYY/MM/`.
4. The relative path (`storage_path`) and public URL (`/media/...`) are stored in `media`.
5. `express.static` serves the volume with **Range** support (needed for video), 30-day `Cache-Control`, and `X-Content-Type-Options: nosniff`.

Deletion resolves the absolute path and verifies it remains inside `MEDIA_ROOT` before deleting the file, its thumbnail, and the database row (protection against *path traversal*).

In production, Nginx can serve `/media/` directly to reduce Node's workload:

```nginx
location /media/ {
    alias /var/www/servicms-media/;
    add_header Cache-Control "public, max-age=2592000, immutable";
    add_header X-Content-Type-Options nosniff;
    try_files $uri =404;
}
```

---

## 7. Page Builder architecture

### State

`PageBuilder.jsx` maintains the complete document:

```js
{
  blocks: [],                 // block tree
  settings: {},               // maxWidth, paddingY, background...
  seo: { title, description, image }
}
```

The tree is modified with immutable functions in `builder/blockTree.js` (`insertBlock`, `moveBlock`, `removeBlock`, `updateBlock`, `duplicateBlock`). Columns nest their blocks in `props.columns[].blocks`, so the same engine works at both the root level and inside columns.

### Why dnd-kit?

**dnd-kit** (`@dnd-kit/core`, `sortable`, `utilities`) was chosen over `react-beautiful-dnd` because:

- It is actively maintained and works with React 18/StrictMode.
- It does not depend on `findDOMNode`.
- It supports multiple sensors (pointer, keyboard) and accessibility.
- It makes it easy to drag from a palette to a canvas and reorder items inside columns.

The UI uses a single `DndContext`; the drop target is identified by `data.type` (`palette`, `block`) and the container (`root` or column ID).

### Persistence

`PUT /api/pages/:id` saves `blocks`, `settings`, and `seo`; the server normalizes and validates them before writing. The editor displays unsaved changes and protects against accidental navigation.

---

## 8. JSON examples

### 8.1 Carousel (`slider`)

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
        "alt": "Team at work",
        "caption": "Our team"
      },
      {
        "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
        "mediaId": null,
        "url": "https://images.example.com/oficina.jpg",
        "alt": "Office",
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

`effect` accepts `slide` or `fade`.

### 8.2 Columns (`columns`)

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
              "html": "<h2>Design</h2><p>Content in the first column.</p>",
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
              "alt": "Team",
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

`span` is expressed on a 12-column grid. The sum of `span` values in a row must not exceed 12.

### 8.3 Landing section

```json
{
  "id": "547b7670-d36a-4507-9c65-c07debc1ac61",
  "name": "Welcome hero",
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
            "html": "<h1>Welcome</h1><p>Content editable from the admin panel.</p>",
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

`kind` accepts `page`, `form`, `blocks`, and `menu`. A `menu` item uses `menuLocation` (`header`, `sidebar`, or `footer`).

### 8.4 Landing settings (page width)

The Landing Builder explicitly asks whether the page should use **100% of the screen** or **another percentage**. The selection is stored in `landing_layout.settings`:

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

- `widthPercent` accepts values from **30** to **100**. The server clamps it with `normalizeSettings`.
- `100` removes the width limit and side padding: content uses the full screen width.
- A smaller value centers the content at that percentage of the width while keeping the background full-screen.
- If the record has no `widthPercent` (for example, landing pages created before this option), the public site defaults to **100**.

### 8.5 Dynamic menus (`menus.items` and `menus.settings`)

Each link supports `icon` and a recursive `children` list. The server limits nesting to **2** (link → sublink → sublink); additional levels are discarded when saving.

```json
{
  "items": [
    {
      "id": "b1c2d3e4-f5a6-4b78-9c0d-1e2f3a4b5c6d",
      "label": "Services",
      "type": "page",
      "pageId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "url": null,
      "target": "_self",
      "icon": "🛠️",
      "children": [
        {
          "id": "c2d3e4f5-a6b7-4c89-8d0e-2f3a4b5c6d7e",
          "label": "Consulting",
          "type": "page",
          "pageId": null,
          "url": "/consultoria",
          "target": "_self",
          "icon": "📊",
          "children": [
            {
              "id": "d3e4f5a6-b7c8-4d90-9e0f-3a4b5c6d7e8f",
              "label": "Audit",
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
      "alt": "My company",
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

- `align`: alignment of links inside their container (`left`, `center`, `right`).
- `logo.align`: logo position in the bar (`left`, `center`, `right`); `logo.height` is clamped between **16 and 160 px**.
- `logo.url` accepts internal paths (`/...`) or HTTP(S). If empty, the site logo or name is used.
- Colors accept hexadecimal (`#fff`, `#ffffff`, `#ffffffff`) or `transparent`. An empty or invalid value uses the theme style.
- Settings are stored in `menus.settings`; older menus with `{}` retain the default appearance.
- The editor includes a **live preview** of the bar that reflects alignment, logo, icons, and colors without saving.
- In **Site Appearance → Footer**, you can edit rich text and add builder blocks (including columns); content is validated on the server and rendered on the public site. The design is stored in `site_settings.footer_design`; footer links are still managed in Dynamic Menus.

---

## 9. Public forms

1. A visitor submits a form rendered by `PublicForm`.
2. `POST /api/public/forms/:id/submit` receives `multipart/form-data`; files are sent in the **`files`** field.
3. Each field is validated against its definition (required fields, email, select options, and files).
4. The submission is saved in `form_submissions` with email status `pending`.
5. `mailer.service.js` sends the email with Nodemailer and attachments; the result is updated to `sent`, `failed`, or `skipped` (when SMTP is not configured).
6. Honeypot field `_hp`: if filled, a success response is returned without saving (anti-spam).
7. Rate limit: 20 submissions every 10 minutes per IP.

Forms can also be added as a `form` block inside a page or as an item on the landing page.

---

## 10. API overview

All responses use `{ "data": ... }`; errors use `{ "error": { "message": "...", "details": ... } }`.

| Method | Route | Access |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Public (rate limited) |
| `GET` | `/api/auth/me` | Authenticated |
| `POST` | `/api/auth/logout` | Authenticated |
| `GET/POST` | `/api/media` | Authenticated |
| `PATCH/DELETE` | `/api/media/:id` | Authenticated |
| `GET/POST` | `/api/categories` | Authenticated / RBAC |
| `GET/POST` | `/api/pages` | Authenticated / RBAC |
| `GET/PUT/DELETE` | `/api/pages/:id` | Per-page RBAC |
| `GET/POST` | `/api/forms` | Authenticated |
| `GET/PUT/DELETE` | `/api/forms/:id` | Authenticated |
| `GET/POST` | `/api/menus` | Authenticated |
| `GET/PUT/DELETE` | `/api/menus/:id` | Authenticated |
| `GET/POST` | `/api/users` | `admin` only |
| `GET/PUT` | `/api/landing` | Authenticated |
| `GET` | `/api/public/site` | Public |
| `GET` | `/api/public/landing` | Public |
| `GET` | `/api/public/pages/:slug` | Public |
| `GET` | `/api/public/forms/:id` | Public |
| `POST` | `/api/public/forms/:id/submit` | Public (rate limited) |
| `GET` | `/api/site-admin/backup` | `admin` only |
| `GET` | `/api/site-admin/example-template` | `admin` only |
| `POST` | `/api/site-admin/import` | `admin` only; replacement requires confirmation |
| `POST` | `/api/site-admin/reset` | `admin` only; deletion requires confirmation |
| `GET` | `/api/health` | Public |

---

## 11. Security

- Signed JWT; `httpOnly`, `SameSite=Lax`, and `Secure` cookies in production.
- Passwords hashed with `bcryptjs` (cost 12).
- Rate limiting on login and form submissions.
- Helmet with CSP, `nosniff`, and `frameAncestors 'self'`.
- RBAC is enforced on the server (`canEditPage`, `canDeletePage`, `canEditCategory`); the UI only hides actions already protected by the backend.
- Block HTML is sanitized on the server (`sanitize-html`) and client (`DOMPurify`).
- MIME type, actual file signature, size, and path are validated; SVG is disabled by default. Storage extensions are generated from the allowed type, never from a user-supplied filename.
- Files are served with `X-Content-Type-Options: nosniff`; HTML/SVG is not allowed by default, and files must match their declared type.
- ServiCMS ZIP files validate paths and media content; imports require administrator confirmation. Backups do not include accounts or form submissions.
- ServiCMS is distributed under GNU AGPLv3; see [`LICENSE`](./LICENSE) and [`NOTICE`](./NOTICE).

Pre-release checklist:

- [ ] `NODE_ENV=production`
- [ ] Long, randomly generated `JWT_SECRET`
- [ ] `COOKIE_SECURE=true` and HTTPS
- [ ] Set a unique `ADMIN_PASSWORD` before seeding and change the existing administrator's password
- [ ] Set `SERVICMS_SEED_MODE=demo` if a non-interactive deployment should load example data
- [ ] Configure a real SMTP server
- [ ] Set `TRUST_PROXY=1` if Nginx is in front
- [ ] Back up PostgreSQL and `MEDIA_ROOT`
- [ ] Restrict write permissions to the service account

---

## 12. Linux deployment reference

```bash
# 1. Dependencies and build
npm --prefix server install --omit=dev
npm --prefix client install
npm --prefix client run build

# 2. Media
sudo mkdir -p /var/www/servicms-media
sudo chown -R www-data:www-data /var/www/servicms-media

# 3. Environment variables
cp .env.example .env
# edit .env: NODE_ENV=production, DATABASE_URL, JWT_SECRET, MEDIA_ROOT...

# 4. Schema and seed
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

### Repository root

| Script | Action |
| --- | --- |
| `npm run install:all` | Installs server and client dependencies. |
| `npm run setup` | Applies the schema and lets you choose a blank install or example data. |
| `npm run dev:server` | API with `--watch`. |
| `npm run dev:client` | Vite on `5173`. |
| `npm run build` | Builds the client into `client/dist`. |
| `npm start` | Express server for local production. |

### Server

| Script | Action |
| --- | --- |
| `npm run dev` | `node --watch src/server.js`. |
| `npm start` | `node src/server.js`. |
| `npm run db:schema` | Applies `database/schema.sql`. |
| `npm run db:seed` | Creates initial data. |
| `npm run setup` | Interactive schema and seed setup (blank by default). |

### Client

| Script | Action |
| --- | --- |
| `npm run dev` | Vite. |
| `npm run build` | Production build. |
| `npm run preview` | Preview the build. |

---

## 14. Development notes

- The admin panel is **exclusively** under `/admin/*`; public routes never share a layout or session with the panel.
- `AdminLayout` uses a full-height layout (`admin-content--flush`) for the page, form, and landing builders.
- Only one landing layout can be active: a partial PostgreSQL index guarantees at most one row with `is_active = true`.
- Only one **Default** category can exist, also enforced by a partial unique index; the server creates it if missing.
- In development, emails are logged to the console when SMTP is not configured; form submissions are still saved.
- Development media lives in `server/storage/media/` (ignored by git). In production, use a path outside the repository, such as `/var/www/servicms-media`.
- New packages use a root ZIP with `format: "servicms-site"` and `version: 1`; the importer also accepts the previous `nodepress-site` format for compatibility with existing backups.
- Templates do not include accounts, secrets, or submissions. To create one, start from `templates/starter/manifest.json` and document any required media.

---

## 15. Dual licensing

ServiCMS is available to the community under the **GNU Affero General Public License v3.0 (AGPL-3.0-only)**. The license permits use, study, modification, and redistribution under its terms, including applicable requirements when a modified version is offered over a network. Read the full text in [`LICENSE`](./LICENSE).

Soporte Servitec may offer a commercial license with alternative terms for organizations that need to distribute or modify ServiCMS without the applicable AGPL publication obligations. Contact us before starting that use:

- **Commercial licensing:** [ricardolunasan@gmail.com](mailto:ricardolunasan@gmail.com)
- **Project ownership and attribution:** [`NOTICE`](./NOTICE)

The commercial license covers only rights that Soporte Servitec is authorized to license; dependencies and other third-party components retain their own licenses. The commercial option is an alternative to the AGPL and does not remove rights granted to those who comply with its terms.

## 16. Sponsorship and donations

Support helps fund maintenance, documentation, accessibility, and new features. You can sponsor Soporte Servitec through [GitHub Sponsors](https://github.com/sponsors/utxj-ricardo-luna) when the profile has the program enabled. For other sponsorship or donation options, contact [ricardolunasan@gmail.com](mailto:ricardolunasan@gmail.com?subject=ServiCMS%20sponsorship).

[![Donate with PayPal](https://img.shields.io/badge/Donate-PayPal-00457C?style=for-the-badge&logo=paypal&logoColor=white)](https://www.paypal.com/donate/?hosted_button_id=RLSRFBKVAGB62)

The sponsorship button is configured in [`.github/FUNDING.yml`](./.github/FUNDING.yml).

## 17. Community and contributions

- **Primary development:** [Soporte Servitec Forgejo](https://git.soporte-servitec.com/rlunas/ServiCMS)
- **Community issues and pull requests:** [GitHub](https://github.com/utxj-ricardo-luna/ServiCMS)
- **Contribution guide and CLA:** [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Technical code map:** [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- **Theme scaffold:** [`themes/servicms-default/`](./themes/servicms-default/)

The `themes/` directory provides a starting point for creating themes. Dynamic theme loading is not yet part of the runtime; for now, the active presentation is configured through Appearance, and the base components document the proposed contract.
