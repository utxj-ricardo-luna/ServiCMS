import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { query } from '../db/pool.js';
import { ApiError, asyncHandler, durationToMs } from '../utils/http.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID_RE.test(value);

export function extractToken(req) {
  const cookieToken = req.cookies?.[config.auth.cookieName];
  if (cookieToken) return cookieToken;

  const header = req.get('authorization') || '';
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return null;
}

export function setAuthCookie(res, token) {
  res.cookie(config.auth.cookieName, token, {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    path: '/',
    maxAge: durationToMs(config.auth.expiresIn),
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(config.auth.cookieName, {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    path: '/',
  });
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    config.auth.jwtSecret,
    { expiresIn: config.auth.expiresIn, issuer: 'cms-pern' }
  );
}

/** Requiere sesión válida; recarga el usuario para reflejar desactivaciones. */
export const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw new ApiError(401, 'No autenticado');

  let payload;
  try {
    payload = jwt.verify(token, config.auth.jwtSecret, { issuer: 'cms-pern' });
  } catch {
    throw new ApiError(401, 'Sesión inválida o expirada');
  }

  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at,
            u.phone, u.address, u.avatar_media_id, m.public_url AS avatar_url,
            COALESCE(ua.can_edit_landing, false) AS can_edit_landing,
            COALESCE(ua.can_upload_media, true) AS can_upload_media
       FROM users u
       LEFT JOIN media m ON m.id = u.avatar_media_id
       LEFT JOIN user_access ua ON ua.user_id = u.id
      WHERE u.id = $1
      LIMIT 1`,
    [payload.sub]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw new ApiError(401, 'Cuenta inexistente o desactivada');

  req.user = user;
  next();
});

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'No autenticado'));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, 'Permisos insuficientes'));
    return next();
  };
}

export function requireLandingEdit(req, res, next) {
  if (req.user?.role === 'admin' || req.user?.can_edit_landing) return next();
  return next(new ApiError(403, 'No tienes permiso para editar la landing page'));
}

export function requireMediaUpload(req, res, next) {
  if (req.user?.role === 'admin' || req.user?.can_upload_media) return next();
  return next(new ApiError(403, 'No tienes permiso para subir medios'));
}

export function canDeleteMedia(user) {
  return user.role === 'admin';
}

/* ── RBAC granular ───────────────────────────────────────────────────────── */

/**
 * Un editor puede editar una página si la creó, si tiene permiso directo sobre
 * la página o si tiene permiso sobre alguna de sus categorías.
 */
export async function canEditPage(user, pageId) {
  if (user.role === 'admin') return true;
  const { rows } = await query(
    `SELECT 1
       FROM pages p
      WHERE p.id = $1
        AND (
          p.created_by = $2
          OR EXISTS (
            SELECT 1 FROM user_permissions up
             WHERE up.user_id = $2
               AND up.can_edit = true
               AND (
                 (up.resource_type = 'page' AND up.resource_id = p.id)
                 OR (up.resource_type = 'category' AND up.resource_id IN (
                       SELECT pc.category_id FROM page_categories pc WHERE pc.page_id = p.id
                     ))
               )
          )
        )
      LIMIT 1`,
    [pageId, user.id]
  );
  return rows.length > 0;
}

export async function canDeletePage(user, pageId) {
  if (user.role === 'admin') return true;
  const { rows } = await query(
    `SELECT 1 FROM user_permissions up
      WHERE up.user_id = $1 AND up.can_delete = true
        AND (
          (up.resource_type = 'page' AND up.resource_id = $2)
          OR (up.resource_type = 'category' AND up.resource_id IN (
                SELECT pc.category_id FROM page_categories pc WHERE pc.page_id = $2
              ))
        )
      LIMIT 1`,
    [user.id, pageId]
  );
  return rows.length > 0;
}

export async function canEditCategory(user, categoryId) {
  if (user.role === 'admin') return true;
  const { rows } = await query(
    `SELECT 1 FROM user_permissions
      WHERE user_id = $1 AND resource_type = 'category' AND resource_id = $2 AND can_edit = true
      LIMIT 1`,
    [user.id, categoryId]
  );
  return rows.length > 0;
}

/** Middleware: exige poder editar la página indicada en `req.params.id`. */
export const requirePageEdit = asyncHandler(async (req, res, next) => {
  if (!isUuid(req.params.id)) throw new ApiError(400, 'Identificador inválido');
  if (!(await canEditPage(req.user, req.params.id))) {
    throw new ApiError(403, 'No tienes permiso para editar esta página');
  }
  next();
});

/** Middleware: exige poder editar la categoría indicada en `req.params.id`. */
export const requireCategoryEdit = asyncHandler(async (req, res, next) => {
  if (!isUuid(req.params.id)) throw new ApiError(400, 'Identificador inválido');
  if (!(await canEditCategory(req.user, req.params.id))) {
    throw new ApiError(403, 'No tienes permiso para editar esta categoría');
  }
  next();
});
