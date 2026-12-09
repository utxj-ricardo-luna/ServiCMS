import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { config, FONT_MIME_FORMATS } from '../config/env.js';
import { query } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { clampInt, parseSchema } from '../utils/validate.js';
import { authenticate, canDeleteMedia, requireMediaUpload } from '../middleware/auth.js';
import { uploadMedia, validateUploadedFile } from '../middleware/upload.js';
import {
  deleteMediaById,
  persistUpload,
  removeMediaFiles,
} from '../services/media.service.js';

const router = Router();
router.use(authenticate);

async function discardFile(file) {
  const absolute = path.join(config.media.root, file.uploadRelDir, file.filename);
  await fs.unlink(absolute).catch(() => {});
}

/* ── Listado con búsqueda, filtro y paginación ───────────────────────────── */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];

    const search = String(req.query.search ?? '').trim();
    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      where.push(`(original_name ILIKE ${p} OR alt_text ILIKE ${p} OR COALESCE(title,'') ILIKE ${p})`);
    }

    const type = String(req.query.type ?? '');
    if (type === 'image') where.push(`mime_type LIKE 'image/%'`);
    else if (type === 'video') where.push(`mime_type LIKE 'video/%'`);
    else if (type === 'audio') where.push(`mime_type LIKE 'audio/%'`);
    else if (type === 'font') {
      const placeholders = Object.keys(FONT_MIME_FORMATS).map((mimeType) => {
        params.push(mimeType);
        return `$${params.length}`;
      });
      where.push(`mime_type IN (${placeholders.join(', ')})`);
    }
    else if (type === 'document') {
      const placeholders = Object.keys(FONT_MIME_FORMATS).map((mimeType) => {
        params.push(mimeType);
        return `$${params.length}`;
      });
      where.push(
        `mime_type NOT LIKE 'image/%' AND mime_type NOT LIKE 'video/%' AND mime_type NOT LIKE 'audio/%' AND mime_type NOT IN (${placeholders.join(', ')})`
      );
    }

    const folder = String(req.query.folder ?? '').trim();
    if (folder) {
      params.push(folder);
      where.push(`folder = $${params.length}`);
    }

    const limit = clampInt(req.query.limit, 1, 100, 24);
    const offset = clampInt(req.query.offset, 0, 1_000_000, 0);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countResult = await query(`SELECT count(*)::int AS total FROM media ${whereSql}`, params);

    const listParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT * FROM media ${whereSql}
        ORDER BY created_at DESC
        LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      data: rows,
      meta: { total: countResult.rows[0].total, limit, offset },
    });
  })
);

/* ── Subida masiva ───────────────────────────────────────────────────────── */

router.post(
  '/',
  requireMediaUpload,
  uploadMedia.array('files', config.media.maxFiles),
  asyncHandler(async (req, res) => {
    if (!req.files?.length) throw new ApiError(400, 'No se recibió ningún archivo');

    const created = [];
    try {
      for (const file of req.files) {
        await validateUploadedFile(file);
        created.push(await persistUpload(file, req.user.id));
      }
      res.status(201).json({ data: created });
    } catch (error) {
      // Consistencia: si una fila falla, no dejar filas ni archivos huérfanos.
      for (const row of created) {
        await removeMediaFiles(row);
        await query('DELETE FROM media WHERE id = $1', [row.id]).catch(() => {});
      }
      for (const file of req.files) {
        if (!created.some((row) => row.storage_path === `${file.uploadRelDir}/${file.filename}`)) {
          await discardFile(file);
        }
      }
      throw error;
    }
  })
);

/* ── Metadatos ───────────────────────────────────────────────────────────── */

const updateSchema = z.object({
  alt_text: z.string().max(500).optional(),
  title: z.string().max(200).nullable().optional(),
  folder: z.string().max(120).optional(),
});

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(updateSchema, req.body);
    const sets = [];
    const values = [];

    for (const [key, value] of Object.entries(payload)) {
      if (value === undefined) continue;
      values.push(value);
      sets.push(`${key} = $${values.length}`);
    }
    if (sets.length === 0) throw new ApiError(400, 'Nada que actualizar');

    values.push(req.params.id);
    const { rows } = await query(
      `UPDATE media SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (!rows[0]) throw new ApiError(404, 'Medio no encontrado');
    res.json({ data: rows[0] });
  })
);

/* ── Borrado ─────────────────────────────────────────────────────────────── */

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM media WHERE id = $1', [req.params.id]);
    const media = rows[0];
    if (!media) throw new ApiError(404, 'Medio no encontrado');

    if (!canDeleteMedia(req.user)) {
      throw new ApiError(403, 'No tienes permiso para eliminar este medio');
    }

    await deleteMediaById(media.id);
    res.json({ data: { ok: true } });
  })
);

export default router;
