import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { parseSchema } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

const permissionSchema = z.object({
  resource_type: z.enum(['page', 'category']),
  resource_id: z.string().uuid(),
  can_edit: z.boolean().optional(),
  can_delete: z.boolean().optional(),
});

const accessSchema = z.object({
  can_edit_landing: z.boolean().optional(),
  can_upload_media: z.boolean().optional(),
});

const ACCESS_DEFAULTS = {
  can_edit_landing: false,
  can_upload_media: true,
};

const createSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(200),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(200),
  role: z.enum(['admin', 'editor']).optional(),
  is_active: z.boolean().optional(),
  phone: z.string().max(80).optional(),
  address: z.string().max(500).optional(),
  avatar_media_id: z.string().uuid().nullable().optional(),
  access: accessSchema.optional(),
  permissions: z.array(permissionSchema).max(200).optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  email: z.string().trim().email().max(200).optional(),
  password: z.string().min(8).max(200).optional(),
  role: z.enum(['admin', 'editor']).optional(),
  is_active: z.boolean().optional(),
  phone: z.string().max(80).optional(),
  address: z.string().max(500).optional(),
  avatar_media_id: z.string().uuid().nullable().optional(),
  access: accessSchema.optional(),
  permissions: z.array(permissionSchema).max(200).optional(),
});

const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  is_active: row.is_active,
  phone: row.phone ?? '',
  address: row.address ?? '',
  avatar_media_id: row.avatar_media_id ?? null,
  avatar_url: row.avatar_url ?? null,
  access: {
    can_edit_landing: row.can_edit_landing ?? false,
    can_upload_media: row.can_upload_media ?? true,
  },
  last_login_at: row.last_login_at,
  created_at: row.created_at,
});

const userSelect = `
  SELECT u.id, u.name, u.email, u.role, u.is_active, u.phone, u.address,
         u.avatar_media_id, u.last_login_at, u.created_at, u.updated_at,
         m.public_url AS avatar_url,
         COALESCE(ua.can_edit_landing, false) AS can_edit_landing,
         COALESCE(ua.can_upload_media, true) AS can_upload_media
    FROM users u
    LEFT JOIN media m ON m.id = u.avatar_media_id
    LEFT JOIN user_access ua ON ua.user_id = u.id
`;

async function loadUserRecord(userId) {
  const { rows } = await query(`${userSelect} WHERE u.id = $1`, [userId]);
  return rows[0];
}

async function loadPermissions(userId) {
  const { rows } = await query(
    `SELECT resource_type, resource_id, can_edit, can_delete
       FROM user_permissions WHERE user_id = $1
      ORDER BY resource_type, resource_id`,
    [userId]
  );
  return rows;
}

async function ensureAvatarMedia(client, mediaId) {
  if (!mediaId) return;
  const { rows } = await client.query(
    "SELECT id FROM media WHERE id = $1 AND mime_type LIKE 'image/%'",
    [mediaId]
  );
  if (!rows[0]) throw new ApiError(400, 'La foto de perfil debe ser una imagen de la biblioteca');
}

async function replaceAccess(client, userId, access = {}) {
  const values = { ...ACCESS_DEFAULTS, ...access };
  await client.query(
    `INSERT INTO user_access (user_id, can_edit_landing, can_upload_media)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET
       can_edit_landing = EXCLUDED.can_edit_landing,
       can_upload_media = EXCLUDED.can_upload_media,
       updated_at = now()`,
    [
      userId,
      values.can_edit_landing,
      values.can_upload_media,
    ]
  );
}

async function countOtherAdmins(userId) {
  const { rows } = await query(
    `SELECT count(*)::int AS total FROM users
      WHERE role = 'admin' AND is_active = true AND id <> $1`,
    [userId]
  );
  return rows[0].total;
}

async function replacePermissions(client, userId, permissions = []) {
  await client.query('DELETE FROM user_permissions WHERE user_id = $1', [userId]);
  if (permissions.length === 0) return;

  const dedup = new Map();
  for (const permission of permissions) {
    dedup.set(`${permission.resource_type}:${permission.resource_id}`, permission);
  }

  for (const permission of dedup.values()) {
    await client.query(
      `INSERT INTO user_permissions (user_id, resource_type, resource_id, can_edit, can_delete)
       VALUES ($1,$2,$3,$4,$5)`,
      [
        userId,
        permission.resource_type,
        permission.resource_id,
        permission.can_edit ?? true,
        permission.can_delete ?? false,
      ]
    );
  }
}

/* ── Listado ─────────────────────────────────────────────────────────────── */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `${userSelect} ORDER BY u.role ASC, u.name ASC`
    );
    const permissions = await query('SELECT * FROM user_permissions ORDER BY user_id, resource_type');
    const byUser = new Map();
    for (const permission of permissions.rows) {
      if (!byUser.has(permission.user_id)) byUser.set(permission.user_id, []);
      byUser.get(permission.user_id).push(permission);
    }
    res.json({
      data: rows.map((user) => ({ ...publicUser(user), permissions: byUser.get(user.id) ?? [] })),
    });
  })
);

/* ── Crear ───────────────────────────────────────────────────────────────── */

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(createSchema, req.body);
    const passwordHash = await bcrypt.hash(payload.password, 12);

    const userId = await withTransaction(async (client) => {
      await ensureAvatarMedia(client, payload.avatar_media_id);
      const { rows } = await client.query(
        `INSERT INTO users (
           name, email, password_hash, role, is_active, phone, address, avatar_media_id
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [
          payload.name,
          payload.email.toLowerCase(),
          passwordHash,
          payload.role ?? 'editor',
          payload.is_active ?? true,
          payload.phone ?? '',
          payload.address ?? '',
          payload.avatar_media_id ?? null,
        ]
      );
      await replacePermissions(client, rows[0].id, payload.permissions ?? []);
      if ((payload.role ?? 'editor') === 'editor') {
        await replaceAccess(client, rows[0].id, payload.access);
      }
      return rows[0].id;
    });

    const user = await loadUserRecord(userId);
    res.status(201).json({ data: { ...publicUser(user), permissions: [] } });
  })
);

/* ── Actualizar ──────────────────────────────────────────────────────────── */

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(updateSchema, req.body);

    const userId = await withTransaction(async (client) => {
      const currentResult = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [
        req.params.id,
      ]);
      const current = currentResult.rows[0];
      if (!current) throw new ApiError(404, 'Usuario no encontrado');

      // Protección: nunca dejar el sistema sin administradores activos.
      const losesAdmin =
        current.role === 'admin' &&
        ((payload.role !== undefined && payload.role !== 'admin') ||
          payload.is_active === false);

      if (losesAdmin) {
        const { rows } = await client.query(
          `SELECT count(*)::int AS total FROM users
            WHERE role = 'admin' AND is_active = true AND id <> $1`,
          [current.id]
        );
        if (rows[0].total === 0) {
          throw new ApiError(400, 'Debe existir al menos un administrador activo');
        }
      }

      const passwordHash = payload.password
        ? await bcrypt.hash(payload.password, 12)
        : current.password_hash;

      await ensureAvatarMedia(client, payload.avatar_media_id);
      const { rows } = await client.query(
        `UPDATE users
            SET name = $1, email = $2, password_hash = $3, role = $4, is_active = $5,
                phone = $6, address = $7, avatar_media_id = $8
          WHERE id = $9
          RETURNING id`,
        [
          payload.name ?? current.name,
          (payload.email ?? current.email).toLowerCase(),
          passwordHash,
          payload.role ?? current.role,
          payload.is_active ?? current.is_active,
          payload.phone ?? current.phone,
          payload.address ?? current.address,
          payload.avatar_media_id !== undefined ? payload.avatar_media_id : current.avatar_media_id,
          current.id,
        ]
      );

      if (payload.permissions !== undefined) {
        await replacePermissions(client, current.id, payload.permissions);
      }
      if (payload.access !== undefined && (payload.role ?? current.role) === 'editor') {
        await replaceAccess(client, current.id, payload.access);
      }

      return rows[0].id;
    });

    const user = await loadUserRecord(userId);
    res.json({ data: { ...publicUser(user), permissions: await loadPermissions(user.id) } });
  })
);

/* ── Borrar ──────────────────────────────────────────────────────────────── */

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) {
      throw new ApiError(400, 'No puedes eliminar tu propia cuenta');
    }
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    const target = rows[0];
    if (!target) throw new ApiError(404, 'Usuario no encontrado');
    if (target.role === 'admin' && target.is_active && (await countOtherAdmins(target.id)) === 0) {
      throw new ApiError(400, 'Debe existir al menos un administrador activo');
    }
    await query('DELETE FROM users WHERE id = $1', [target.id]);
    res.json({ data: { ok: true } });
  })
);

export default router;
