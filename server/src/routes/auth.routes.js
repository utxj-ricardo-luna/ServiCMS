import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { parseSchema } from '../utils/validate.js';
import {
  authenticate,
  clearAuthCookie,
  setAuthCookie,
  signToken,
} from '../middleware/auth.js';

const router = Router();

// Hash de relleno para igualar el tiempo de respuesta cuando el email no existe.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', 10);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Demasiados intentos de acceso. Espera 15 minutos.' } },
});

const loginSchema = z.object({
  email: z.string().trim().email('Email inválido').max(200),
  password: z.string().min(1, 'La contraseña es obligatoria').max(200),
});

const profileSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(160),
  email: z.string().trim().email('Email inválido').max(200),
  phone: z.string().max(80).optional(),
  address: z.string().max(500).optional(),
  avatar_media_id: z.string().uuid().nullable().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8, 'Mínimo 8 caracteres').max(200),
});

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone ?? '',
  address: user.address ?? '',
  avatar_media_id: user.avatar_media_id ?? null,
  avatar_url: user.avatar_url ?? null,
  access: {
    can_edit_landing: user.can_edit_landing ?? false,
    can_upload_media: user.can_upload_media ?? true,
  },
});

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = parseSchema(loginSchema, req.body);

    const { rows } = await query(
      'SELECT * FROM users WHERE lower(email) = lower($1) LIMIT 1',
      [email]
    );
    const user = rows[0];
    const validPassword = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);

    if (!user || !user.is_active || !validPassword) {
      throw new ApiError(401, 'Credenciales inválidas');
    }

    const token = signToken(user);
    setAuthCookie(res, token);
    await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
    const profileResult = await query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.address, u.avatar_media_id,
              m.public_url AS avatar_url,
              COALESCE(ua.can_edit_landing, false) AS can_edit_landing,
              COALESCE(ua.can_upload_media, true) AS can_upload_media
         FROM users u
         LEFT JOIN media m ON m.id = u.avatar_media_id
         LEFT JOIN user_access ua ON ua.user_id = u.id
        WHERE u.id = $1`,
      [user.id]
    );

    res.json({ data: { user: publicUser(profileResult.rows[0]), token } });
  })
);

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ data: { ok: true } });
});

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ data: { user: publicUser(req.user) } });
  })
);

router.patch(
  '/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const payload = parseSchema(profileSchema, req.body);
    const emailConflict = await query(
      'SELECT 1 FROM users WHERE lower(email) = lower($1) AND id <> $2 LIMIT 1',
      [payload.email, req.user.id]
    );
    if (emailConflict.rowCount > 0) throw new ApiError(409, 'Ese email ya está en uso');

    if (payload.avatar_media_id) {
      const media = await query(
        "SELECT 1 FROM media WHERE id = $1 AND mime_type LIKE 'image/%' LIMIT 1",
        [payload.avatar_media_id]
      );
      if (media.rowCount === 0) throw new ApiError(400, 'La imagen de perfil no existe');
    }

    try {
      await query(
        `UPDATE users
            SET name = $1, email = $2, phone = $3, address = $4, avatar_media_id = $5
          WHERE id = $6`,
        [
          payload.name,
          payload.email,
          payload.phone ?? '',
          payload.address ?? '',
          payload.avatar_media_id ?? null,
          req.user.id,
        ]
      );
    } catch (error) {
      if (error.code === '23505') throw new ApiError(409, 'Ese email ya está en uso');
      throw error;
    }

    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.address, u.avatar_media_id,
              m.public_url AS avatar_url,
              COALESCE(ua.can_edit_landing, false) AS can_edit_landing,
              COALESCE(ua.can_upload_media, true) AS can_upload_media
         FROM users u
         LEFT JOIN media m ON m.id = u.avatar_media_id
         LEFT JOIN user_access ua ON ua.user_id = u.id
        WHERE u.id = $1`,
      [req.user.id]
    );
    res.json({ data: { user: publicUser(rows[0]) } });
  })
);

router.patch(
  '/password',
  authenticate,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = parseSchema(passwordSchema, req.body);

    const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) throw new ApiError(400, 'La contraseña actual no es correcta');

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, req.user.id]);

    res.json({ data: { ok: true } });
  })
);

export default router;
