import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Raíz del repositorio — server/src/config → ../../.. */
export const ROOT_DIR = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

/* ── Helpers de parseo ───────────────────────────────────────────────────── */

const str = (key, fallback = '') => {
  const value = process.env[key];
  return value === undefined || value === '' ? fallback : value;
};

const bool = (key, fallback = false) => {
  const value = process.env[key];
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const int = (key, fallback) => {
  const value = Number.parseInt(process.env[key] ?? '', 10);
  return Number.isFinite(value) ? value : fallback;
};

const list = (key, fallback = []) => {
  const raw = str(key);
  if (!raw) return fallback;
  return raw.split(',').map((item) => item.trim()).filter(Boolean);
};

const required = (key) => {
  const value = str(key);
  if (!value) {
    throw new Error(`[config] Falta la variable obligatoria "${key}" en .env`);
  }
  return value;
};

const normalizePrefix = (value) => {
  const clean = `/${value.replace(/^\/+|\/+$/g, '')}`;
  return clean === '/' ? '' : clean;
};

/* ── Configuración ───────────────────────────────────────────────────────── */

const nodeEnv = str('NODE_ENV', 'development');
const isProd = nodeEnv === 'production';
const jwtSecret = required('JWT_SECRET');

if (isProd && jwtSecret.length < 32) {
  throw new Error('[config] JWT_SECRET debe tener al menos 32 caracteres en producción');
}

const mediaRootRaw = str('MEDIA_ROOT', 'server/storage/media');
const mediaRoot = path.isAbsolute(mediaRootRaw)
  ? mediaRootRaw
  : path.resolve(ROOT_DIR, mediaRootRaw);

const allowedImageTypes = list('ALLOWED_IMAGE_TYPES', ['image/jpeg', 'image/png', 'image/webp']);
export const FONT_MIME_FORMATS = Object.freeze({
  'font/woff2': 'woff2',
  'font/woff': 'woff',
  'font/ttf': 'truetype',
  'font/otf': 'opentype',
});

export const config = Object.freeze({
  nodeEnv,
  isProd,
  host: str('HOST', '0.0.0.0'),
  port: int('PORT', 4000),
  trustProxy: bool('TRUST_PROXY', false),
  appUrl: str('APP_URL', 'http://localhost:5173'),
  corsOrigins: list('CORS_ORIGINS', ['http://localhost:5173']),
  logLevel: str('LOG_LEVEL', isProd ? 'info' : 'debug'),

  db: Object.freeze({
    url: required('DATABASE_URL'),
    poolMax: int('PG_POOL_MAX', 10),
    ssl: bool('PG_SSL', false),
  }),

  auth: Object.freeze({
    jwtSecret,
    expiresIn: str('JWT_EXPIRES_IN', '7d'),
    cookieName: str('COOKIE_NAME', 'cms_session'),
    cookieSecure: bool('COOKIE_SECURE', isProd),
    cookieSameSite: str('COOKIE_SAME_SITE', 'lax'),
  }),

  media: Object.freeze({
    root: mediaRoot,
    urlPrefix: normalizePrefix(str('MEDIA_URL_PREFIX', '/media')),
    maxUploadBytes: int('MAX_UPLOAD_MB', 100) * 1024 * 1024,
    maxFiles: int('MAX_UPLOAD_FILES', 30),
    thumbnailWidth: int('THUMBNAIL_WIDTH', 480),
    thumbnailQuality: int('THUMBNAIL_QUALITY', 80),
    allowedImageTypes: Object.freeze(allowedImageTypes),
    allowedTypes: Object.freeze([
      ...new Set([...list('ALLOWED_MEDIA_TYPES', allowedImageTypes), ...Object.keys(FONT_MIME_FORMATS)]),
    ]),
  }),

  backup: Object.freeze({
    maxUploadBytes: int('MAX_BACKUP_MB', 512) * 1024 * 1024,
    maxExpandedBytes: int('MAX_BACKUP_EXPANDED_MB', 2048) * 1024 * 1024,
  }),

  forms: Object.freeze({
    maxFileBytes: int('FORM_MAX_FILE_MB', 10) * 1024 * 1024,
    maxFiles: int('FORM_MAX_FILES', 5),
    allowedTypes: Object.freeze(
      list('FORM_ALLOWED_TYPES', ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
    ),
  }),

  smtp: Object.freeze({
    host: str('SMTP_HOST'),
    port: int('SMTP_PORT', 587),
    secure: bool('SMTP_SECURE', false),
    user: str('SMTP_USER'),
    pass: str('SMTP_PASS'),
  }),

  mail: Object.freeze({
    from: str('MAIL_FROM', 'ServiCMS <no-reply@localhost>'),
    to: str('MAIL_TO'),
  }),

  seed: Object.freeze({
    adminName: str('ADMIN_NAME', 'Administrador'),
    adminEmail: str('ADMIN_EMAIL', 'admin@example.com'),
    adminPassword: str('ADMIN_PASSWORD'),
    siteName: str('SITE_NAME', 'ServiCMS'),
    siteTagline: str('SITE_TAGLINE', ''),
    mode: str('SERVICMS_SEED_MODE'),
  }),
});

export default config;
