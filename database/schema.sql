-- =============================================================================
--  ServiCMS — Esquema PostgreSQL
--  Ejecutar:  psql "$DATABASE_URL" -f database/schema.sql
--  PostgreSQL 14+ (usa gen_random_uuid() nativo y enums/JSONB/índices parciales)
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── Tipos ───────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('admin', 'editor');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE page_status AS ENUM ('draft', 'published');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE menu_location AS ENUM ('header', 'sidebar', 'footer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE permission_resource AS ENUM ('page', 'category');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Función updated_at ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- =============================================================================
-- USERS + PERMISOS (RBAC granular)
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text NOT NULL,
  password_hash text NOT NULL,
  role          user_role NOT NULL DEFAULT 'editor',
  is_active     boolean NOT NULL DEFAULT true,
  phone         text NOT NULL DEFAULT '',
  address       text NOT NULL DEFAULT '',
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uidx ON users (lower(email));

DROP TRIGGER IF EXISTS users_set_updated_at ON users;
CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS user_access (
  user_id          uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  can_edit_landing boolean NOT NULL DEFAULT false,
  can_upload_media boolean NOT NULL DEFAULT true,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

INSERT INTO user_access (user_id, can_edit_landing, can_upload_media)
SELECT id, true, true
  FROM users
 WHERE role = 'editor'
ON CONFLICT (user_id) DO NOTHING;

-- Permiso granular sobre una página o categoría concreta.
-- resource_id es polimórfico: la integridad se valida en la capa de aplicación.
CREATE TABLE IF NOT EXISTS user_permissions (
  id            bigserial PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_type permission_resource NOT NULL,
  resource_id   uuid NOT NULL,
  can_edit      boolean NOT NULL DEFAULT true,
  can_delete    boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_permissions_unique UNIQUE (user_id, resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS user_permissions_resource_idx
  ON user_permissions (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS user_permissions_user_idx
  ON user_permissions (user_id);

-- =============================================================================
-- MEDIA (biblioteca local)
-- =============================================================================
CREATE TABLE IF NOT EXISTS media (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_name  text NOT NULL,
  disk_name      text NOT NULL,
  storage_path   text NOT NULL UNIQUE,        -- relativo: 2026/11/uuid.webp
  public_url     text NOT NULL,               -- /media/2026/11/uuid.webp
  thumbnail_path text,                        -- relativo: thumbs/2026/11/uuid.webp
  thumbnail_url  text,
  mime_type      text NOT NULL,
  extension      text NOT NULL DEFAULT '',
  size_bytes     bigint NOT NULL CHECK (size_bytes >= 0),
  width          integer,
  height         integer,
  duration_sec   numeric(10,2),
  alt_text       text NOT NULL DEFAULT '',
  title          text,
  folder         text NOT NULL DEFAULT '',    -- agrupación lógica opcional
  uploaded_by    uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_created_idx ON media (created_at DESC);
CREATE INDEX IF NOT EXISTS media_mime_idx ON media (mime_type);
CREATE INDEX IF NOT EXISTS media_folder_idx ON media (folder);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_media_id uuid REFERENCES media(id) ON DELETE SET NULL;

-- =============================================================================
-- CATEGORIES
-- =============================================================================
CREATE TABLE IF NOT EXISTS categories (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title             text NOT NULL,
  slug              text NOT NULL UNIQUE,
  description       text NOT NULL DEFAULT '',
  featured_media_id uuid REFERENCES media(id) ON DELETE SET NULL,
  is_default        boolean NOT NULL DEFAULT false,
  sort_order        integer NOT NULL DEFAULT 0,
  created_by        uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Solo puede existir una categoría "por defecto".
CREATE UNIQUE INDEX IF NOT EXISTS categories_single_default_uidx
  ON categories (is_default) WHERE is_default;

DROP TRIGGER IF EXISTS categories_set_updated_at ON categories;
CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- PAGES (layout Drag & Drop en JSONB)
-- =============================================================================
CREATE TABLE IF NOT EXISTS pages (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text NOT NULL,
  slug         text NOT NULL UNIQUE,
  excerpt      text NOT NULL DEFAULT '',
  cover_media_id uuid REFERENCES media(id) ON DELETE SET NULL,
  status       page_status NOT NULL DEFAULT 'draft',
  template     text NOT NULL DEFAULT 'default',
  blocks       jsonb NOT NULL DEFAULT '[]'::jsonb,
  settings     jsonb NOT NULL DEFAULT '{}'::jsonb,
  seo          jsonb NOT NULL DEFAULT '{}'::jsonb,
  version      integer NOT NULL DEFAULT 1,
  published_at timestamptz,
  created_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pages_blocks_is_array CHECK (jsonb_typeof(blocks) = 'array'),
  CONSTRAINT pages_settings_is_object CHECK (jsonb_typeof(settings) = 'object'),
  CONSTRAINT pages_seo_is_object CHECK (jsonb_typeof(seo) = 'object')
);

ALTER TABLE pages
  ADD COLUMN IF NOT EXISTS cover_media_id uuid REFERENCES media(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS pages_status_idx ON pages (status);
CREATE INDEX IF NOT EXISTS pages_updated_idx ON pages (updated_at DESC);
CREATE INDEX IF NOT EXISTS pages_blocks_gin ON pages USING gin (blocks jsonb_path_ops);

DROP TRIGGER IF EXISTS pages_set_updated_at ON pages;
CREATE TRIGGER pages_set_updated_at
  BEFORE UPDATE ON pages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS page_categories (
  page_id     uuid NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (page_id, category_id)
);

CREATE INDEX IF NOT EXISTS page_categories_category_idx ON page_categories (category_id);

-- =============================================================================
-- FORMS (Form Builder) + envíos
-- =============================================================================
CREATE TABLE IF NOT EXISTS forms (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  fields      jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{id,type,name,label,...}]
  settings    jsonb NOT NULL DEFAULT '{}'::jsonb,   -- {recipients,subject,successMessage,...}
  is_active   boolean NOT NULL DEFAULT true,
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT forms_fields_is_array CHECK (jsonb_typeof(fields) = 'array'),
  CONSTRAINT forms_settings_is_object CHECK (jsonb_typeof(settings) = 'object')
);

DROP TRIGGER IF EXISTS forms_set_updated_at ON forms;
CREATE TRIGGER forms_set_updated_at
  BEFORE UPDATE ON forms
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS form_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id    uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  files      jsonb NOT NULL DEFAULT '[]'::jsonb,
  ip         inet,
  user_agent text NOT NULL DEFAULT '',
  mail_status text NOT NULL DEFAULT 'pending', -- pending | sent | skipped | error
  mail_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS form_submissions_form_idx
  ON form_submissions (form_id, created_at DESC);

-- =============================================================================
-- MENUS (items en JSONB, árbol de un nivel)
-- =============================================================================
CREATE TABLE IF NOT EXISTS menus (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  location   menu_location NOT NULL DEFAULT 'header',
  items      jsonb NOT NULL DEFAULT '[]'::jsonb,
  settings   jsonb NOT NULL DEFAULT '{}'::jsonb, -- alineación, logo y colores
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT menus_items_is_array CHECK (jsonb_typeof(items) = 'array'),
  CONSTRAINT menus_settings_is_object CHECK (jsonb_typeof(settings) = 'object')
);

-- Instalaciones previas: añade la columna de presentación sin recrear la tabla.
ALTER TABLE menus ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS menus_location_idx ON menus (location);

DROP TRIGGER IF EXISTS menus_set_updated_at ON menus;
CREATE TRIGGER menus_set_updated_at
  BEFORE UPDATE ON menus
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- LANDING LAYOUT (posicionadores de secciones/componentes)
-- =============================================================================
CREATE TABLE IF NOT EXISTS landing_layout (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL DEFAULT 'default' UNIQUE,
  is_active  boolean NOT NULL DEFAULT true,
  menu_id    uuid REFERENCES menus(id) ON DELETE SET NULL,
  sections   jsonb NOT NULL DEFAULT '[]'::jsonb,
  settings   jsonb NOT NULL DEFAULT '{}'::jsonb, -- fondo, opacidad, ancho, etc.
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT landing_sections_is_array CHECK (jsonb_typeof(sections) = 'array'),
  CONSTRAINT landing_settings_is_object CHECK (jsonb_typeof(settings) = 'object')
);

-- Solo un layout activo.
CREATE UNIQUE INDEX IF NOT EXISTS landing_single_active_uidx
  ON landing_layout (is_active) WHERE is_active;

DROP TRIGGER IF EXISTS landing_set_updated_at ON landing_layout;
CREATE TRIGGER landing_set_updated_at
  BEFORE UPDATE ON landing_layout
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- SITE SETTINGS (clave/valor JSONB para datos globales del sitio)
-- =============================================================================
CREATE TABLE IF NOT EXISTS site_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS site_settings_set_updated_at ON site_settings;
CREATE TRIGGER site_settings_set_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Datos base del sitio (idempotente).
INSERT INTO site_settings (key, value)
VALUES
  ('site_name',    '"ServiCMS"'::jsonb),
  ('site_tagline', '"Contenido administrable, diseño sin límites"'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE site_settings
   SET value = '"ServiCMS"'::jsonb
 WHERE key = 'site_name' AND value = '"NodePress"'::jsonb;

-- Categoría por defecto (idempotente). El resto lo completa el seed de Node.
INSERT INTO categories (title, slug, description, is_default)
VALUES ('Por defecto', 'por-defecto', 'Categoría asignada automáticamente a páginas sin categoría.', true)
ON CONFLICT (slug) DO NOTHING;

COMMIT;
