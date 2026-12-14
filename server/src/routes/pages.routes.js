import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { sanitizeBlocks } from '../utils/blocks.js';
import { uniqueSlug } from '../utils/slug.js';
import { clampInt, parseSchema } from '../utils/validate.js';
import {
  authenticate,
  canDeletePage,
  canEditPage,
  isUuid,
  requirePageEdit,
} from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

const CATEGORY_AGG = `
  COALESCE(
    jsonb_agg(DISTINCT jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'slug', c.slug
    )) FILTER (WHERE c.id IS NOT NULL),
    '[]'::jsonb
  ) AS categories
`;

const createSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(200),
  slug: z.string().trim().max(160).optional(),
  excerpt: z.string().max(2000).optional(),
  cover_media_id: z.string().uuid().nullish(),
  status: z.enum(['draft', 'published']).optional(),
  template: z.string().max(60).optional(),
  blocks: z.array(z.any()).optional(),
  settings: z.record(z.string(), z.any()).optional(),
  seo: z.record(z.string(), z.any()).optional(),
  category_ids: z.array(z.string().uuid()).max(50).optional(),
});

const updateSchema = createSchema.partial();

function assertJsonSize(value, name, maxBytes = 768 * 1024) {
  if (value === undefined) return;
  const size = Buffer.byteLength(JSON.stringify(value), 'utf8');
  if (size > maxBytes) {
    throw new ApiError(413, `El campo "${name}" supera el tamaño máximo (${Math.round(maxBytes / 1024)} KB)`);
  }
}

async function getDefaultCategoryId(client) {
  const { rows } = await client.query('SELECT id FROM categories WHERE is_default = true LIMIT 1');
  return rows[0]?.id ?? null;
}

async function loadPageCategories(pageId) {
  const { rows } = await query(
    `SELECT c.id, c.title, c.slug
       FROM page_categories pc
       JOIN categories c ON c.id = pc.category_id
      WHERE pc.page_id = $1
      ORDER BY c.title`,
    [pageId]
  );
  return rows;
}

async function assertImageMediaExists(client, mediaId) {
  if (!mediaId) return;
  const { rowCount } = await client.query(
    "SELECT 1 FROM media WHERE id = $1 AND mime_type LIKE 'image/%'",
    [mediaId]
  );
  if (rowCount === 0) throw new ApiError(400, 'La imagen de portada no existe o no es una imagen');
}

async function loadPageCover(mediaId) {
  if (!mediaId) return null;
  const { rows } = await query(
    'SELECT id, public_url, thumbnail_url, alt_text FROM media WHERE id = $1',
    [mediaId]
  );
  return rows[0] ?? null;
}

/* ── Listado ─────────────────────────────────────────────────────────────── */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];

    if (req.user.role !== 'admin') {
      params.push(req.user.id);
      const uid = `$${params.length}`;
      where.push(`(
        p.created_by = ${uid}
        OR EXISTS (
          SELECT 1 FROM user_permissions up
           WHERE up.user_id = ${uid} AND up.can_edit = true
             AND (
               (up.resource_type = 'page' AND up.resource_id = p.id)
               OR (up.resource_type = 'category' AND up.resource_id IN (
                     SELECT pc.category_id FROM page_categories pc WHERE pc.page_id = p.id
                   ))
             )
        )
      )`);
    }

    const status = String(req.query.status ?? '');
    if (status === 'draft' || status === 'published') {
      params.push(status);
      where.push(`p.status = $${params.length}`);
    }

    const search = String(req.query.search ?? '').trim();
    if (search) {
      params.push(`%${search}%`);
      where.push(`(p.title ILIKE $${params.length} OR p.slug ILIKE $${params.length})`);
    }

    const categoryId = String(req.query.category ?? '');
    if (isUuid(categoryId)) {
      params.push(categoryId);
      where.push(`EXISTS (
        SELECT 1 FROM page_categories pcf
         WHERE pcf.page_id = p.id AND pcf.category_id = $${params.length}
      )`);
    }

    const limit = clampInt(req.query.limit, 1, 100, 30);
    const offset = clampInt(req.query.offset, 0, 1_000_000, 0);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countResult = await query(`SELECT count(*)::int AS total FROM pages p ${whereSql}`, params);

    const listParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT p.id, p.title, p.slug, p.excerpt, p.status, p.template,
              p.created_by, p.updated_by, p.published_at, p.created_at, p.updated_at,
              p.version, ${CATEGORY_AGG}
         FROM pages p
         LEFT JOIN page_categories pc ON pc.page_id = p.id
         LEFT JOIN categories c ON c.id = pc.category_id
         ${whereSql}
         GROUP BY p.id
         ORDER BY p.updated_at DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({ data: rows, meta: { total: countResult.rows[0].total, limit, offset } });
  })
);

/* ── Detalle ─────────────────────────────────────────────────────────────── */

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isUuid(req.params.id)) throw new ApiError(400, 'Identificador inválido');
    if (!(await canEditPage(req.user, req.params.id))) {
      throw new ApiError(403, 'No tienes permiso para ver esta página');
    }

    const { rows } = await query(
      `SELECT p.*, u.name AS updated_by_name
         FROM pages p
         LEFT JOIN users u ON u.id = p.updated_by
        WHERE p.id = $1`,
      [req.params.id]
    );
    const page = rows[0];
    if (!page) throw new ApiError(404, 'Página no encontrada');

    page.categories = await loadPageCategories(page.id);
    page.cover_media = await loadPageCover(page.cover_media_id);
    res.json({ data: page });
  })
);

/* ── Crear ───────────────────────────────────────────────────────────────── */

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(createSchema, req.body);
    assertJsonSize(payload.blocks, 'blocks');
    assertJsonSize(payload.settings, 'settings');
    assertJsonSize(payload.seo, 'seo');

    const blocks = sanitizeBlocks(payload.blocks ?? []);

    const page = await withTransaction(async (client) => {
      const slug = await uniqueSlug(client, 'pages', payload.slug || payload.title);
      const status = payload.status ?? 'draft';
      const coverMediaId = payload.cover_media_id ?? null;
      await assertImageMediaExists(client, coverMediaId);

      const { rows } = await client.query(
        `INSERT INTO pages (title, slug, excerpt, cover_media_id, status, template, blocks, settings, seo,
                            published_at, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11)
         RETURNING *`,
        [
          payload.title,
          slug,
          payload.excerpt ?? '',
          coverMediaId,
          status,
          payload.template ?? 'default',
          JSON.stringify(blocks),
          JSON.stringify(payload.settings ?? {}),
          JSON.stringify(payload.seo ?? {}),
          status === 'published' ? new Date() : null,
          req.user.id,
        ]
      );
      const created = rows[0];

      let categoryIds = payload.category_ids ?? [];
      if (categoryIds.length === 0) {
        const fallback = await getDefaultCategoryId(client);
        if (fallback) categoryIds = [fallback];
      }

      if (categoryIds.length > 0) {
        await client.query(
          `INSERT INTO page_categories (page_id, category_id)
           SELECT $1, unnest($2::uuid[])
           ON CONFLICT DO NOTHING`,
          [created.id, categoryIds]
        );
      }

      return created;
    });

    page.categories = await loadPageCategories(page.id);
    page.cover_media = await loadPageCover(page.cover_media_id);
    res.status(201).json({ data: page });
  })
);

/* ── Actualizar ──────────────────────────────────────────────────────────── */

router.put(
  '/:id',
  requirePageEdit,
  asyncHandler(async (req, res) => {
    const payload = parseSchema(updateSchema, req.body);
    assertJsonSize(payload.blocks, 'blocks');
    assertJsonSize(payload.settings, 'settings');
    assertJsonSize(payload.seo, 'seo');

    if (payload.blocks !== undefined) payload.blocks = sanitizeBlocks(payload.blocks);

    const updated = await withTransaction(async (client) => {
      const currentResult = await client.query('SELECT * FROM pages WHERE id = $1 FOR UPDATE', [
        req.params.id,
      ]);
      const current = currentResult.rows[0];
      if (!current) throw new ApiError(404, 'Página no encontrada');

      const coverMediaId = payload.cover_media_id !== undefined
        ? payload.cover_media_id
        : current.cover_media_id;
      await assertImageMediaExists(client, coverMediaId);

      const status = payload.status ?? current.status;
      const slug = payload.slug !== undefined && payload.slug !== current.slug
        ? await uniqueSlug(client, 'pages', payload.slug, current.id)
        : current.slug;

      const { rows } = await client.query(
        `UPDATE pages
            SET title = $1, slug = $2, excerpt = $3, cover_media_id = $4,
                status = $5, template = $6, blocks = $7, settings = $8, seo = $9,
                published_at = $10, updated_by = $11, version = version + 1
          WHERE id = $12
          RETURNING *`,
        [
          payload.title ?? current.title,
          slug,
          payload.excerpt ?? current.excerpt,
          coverMediaId,
          status,
          payload.template ?? current.template,
          JSON.stringify(payload.blocks ?? current.blocks),
          JSON.stringify(payload.settings ?? current.settings),
          JSON.stringify(payload.seo ?? current.seo),
          status === 'published' ? current.published_at ?? new Date() : current.published_at,
          req.user.id,
          current.id,
        ]
      );

      if (payload.category_ids !== undefined) {
        let categoryIds = payload.category_ids;
        if (categoryIds.length === 0) {
          const fallback = await getDefaultCategoryId(client);
          if (fallback) categoryIds = [fallback];
        }
        await client.query('DELETE FROM page_categories WHERE page_id = $1', [current.id]);
        if (categoryIds.length > 0) {
          await client.query(
            `INSERT INTO page_categories (page_id, category_id)
             SELECT $1, unnest($2::uuid[])
             ON CONFLICT DO NOTHING`,
            [current.id, categoryIds]
          );
        }
      }

      return rows[0];
    });

    updated.categories = await loadPageCategories(updated.id);
    updated.cover_media = await loadPageCover(updated.cover_media_id);
    res.json({ data: updated });
  })
);

/* ── Duplicar ────────────────────────────────────────────────────────────── */

router.post(
  '/:id/duplicate',
  asyncHandler(async (req, res) => {
    if (!(await canEditPage(req.user, req.params.id))) {
      throw new ApiError(403, 'No tienes permiso sobre esta página');
    }

    const copy = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM pages WHERE id = $1', [req.params.id]);
      const original = rows[0];
      if (!original) throw new ApiError(404, 'Página no encontrada');

      const slug = await uniqueSlug(client, 'pages', `${original.slug}-copia`);
      const inserted = await client.query(
        `INSERT INTO pages (title, slug, excerpt, cover_media_id, status, template, blocks, settings, seo, created_by, updated_by)
         VALUES ($1,$2,$3,$4,'draft',$5,$6,$7,$8,$9,$9)
         RETURNING *`,
        [
          `${original.title} (copia)`,
          slug,
          original.excerpt,
          original.cover_media_id,
          original.template,
          JSON.stringify(original.blocks),
          JSON.stringify(original.settings),
          JSON.stringify(original.seo),
          req.user.id,
        ]
      );

      await client.query(
        `INSERT INTO page_categories (page_id, category_id)
         SELECT $1, category_id FROM page_categories WHERE page_id = $2
         ON CONFLICT DO NOTHING`,
        [inserted.rows[0].id, original.id]
      );

      return inserted.rows[0];
    });

    copy.categories = await loadPageCategories(copy.id);
    copy.cover_media = await loadPageCover(copy.cover_media_id);
    res.status(201).json({ data: copy });
  })
);

/* ── Borrar ──────────────────────────────────────────────────────────────── */

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!(await canDeletePage(req.user, req.params.id))) {
      throw new ApiError(403, 'No tienes permiso para eliminar esta página');
    }
    const { rowCount } = await query('DELETE FROM pages WHERE id = $1', [req.params.id]);
    if (rowCount === 0) throw new ApiError(404, 'Página no encontrada');
    res.json({ data: { ok: true } });
  })
);

export default router;
