import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { uniqueSlug } from '../utils/slug.js';
import { parseSchema } from '../utils/validate.js';
import { authenticate, canEditCategory, requireCategoryEdit, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

const categorySelect = `
  SELECT c.*,
         CASE WHEN m.id IS NULL THEN NULL ELSE
           json_build_object(
             'id', m.id,
             'public_url', m.public_url,
             'thumbnail_url', m.thumbnail_url,
             'alt_text', m.alt_text,
             'original_name', m.original_name
           )
         END AS featured_media,
         (SELECT count(*)::int FROM page_categories pc WHERE pc.category_id = c.id) AS page_count
    FROM categories c
    LEFT JOIN media m ON m.id = c.featured_media_id
`;

const baseSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(160),
  description: z.string().max(5000).optional(),
  slug: z.string().trim().max(160).optional(),
  featured_media_id: z.string().uuid().nullish(),
  is_default: z.boolean().optional(),
  sort_order: z.number().int().min(-9999).max(9999).optional(),
});

const updateSchema = baseSchema.partial();

/* ── Listado ─────────────────────────────────────────────────────────────── */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `${categorySelect} ORDER BY c.is_default DESC, c.sort_order ASC, c.title ASC`
    );
    res.json({ data: rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query(`${categorySelect} WHERE c.id = $1`, [req.params.id]);
    if (!rows[0]) throw new ApiError(404, 'Categoría no encontrada');
    res.json({ data: rows[0] });
  })
);

/* ── Crear (solo admin) ──────────────────────────────────────────────────── */

router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const payload = parseSchema(baseSchema, req.body);

    const category = await withTransaction(async (client) => {
      const slug = await uniqueSlug(client, 'categories', payload.slug || payload.title);

      if (payload.is_default) {
        await client.query('UPDATE categories SET is_default = false WHERE is_default = true');
      }

      const { rows } = await client.query(
        `INSERT INTO categories (title, slug, description, featured_media_id, is_default, sort_order, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING *`,
        [
          payload.title,
          slug,
          payload.description ?? '',
          payload.featured_media_id ?? null,
          payload.is_default ?? false,
          payload.sort_order ?? 0,
          req.user.id,
        ]
      );
      return rows[0];
    });

    const { rows } = await query(`${categorySelect} WHERE c.id = $1`, [category.id]);
    res.status(201).json({ data: rows[0] });
  })
);

/* ── Actualizar (admin o permiso granular) ───────────────────────────────── */

router.put(
  '/:id',
  requireCategoryEdit,
  asyncHandler(async (req, res) => {
    const payload = parseSchema(updateSchema, req.body);

    await withTransaction(async (client) => {
      const currentResult = await client.query('SELECT * FROM categories WHERE id = $1 FOR UPDATE', [
        req.params.id,
      ]);
      const current = currentResult.rows[0];
      if (!current) throw new ApiError(404, 'Categoría no encontrada');

      if (payload.is_default === false && current.is_default) {
        throw new ApiError(400, 'Debe existir una categoría por defecto. Asigna otra antes de quitarla.');
      }

      if (payload.is_default === true && !current.is_default) {
        await client.query('UPDATE categories SET is_default = false WHERE is_default = true');
      }

      const title = payload.title ?? current.title;
      const slug = payload.slug !== undefined && payload.slug !== current.slug
        ? await uniqueSlug(client, 'categories', payload.slug, current.id)
        : current.slug;

      await client.query(
        `UPDATE categories
            SET title = $1, slug = $2, description = $3, featured_media_id = $4,
                is_default = $5, sort_order = $6
          WHERE id = $7`,
        [
          title,
          slug,
          payload.description ?? current.description,
          payload.featured_media_id !== undefined ? payload.featured_media_id : current.featured_media_id,
          payload.is_default ?? current.is_default,
          payload.sort_order ?? current.sort_order,
          current.id,
        ]
      );
    });

    const { rows } = await query(`${categorySelect} WHERE c.id = $1`, [req.params.id]);
    res.json({ data: rows[0] });
  })
);

/* ── Borrar (solo admin, nunca la categoría por defecto) ─────────────────── */

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM categories WHERE id = $1', [req.params.id]);
    const category = rows[0];
    if (!category) throw new ApiError(404, 'Categoría no encontrada');
    if (category.is_default) throw new ApiError(400, 'No se puede eliminar la categoría por defecto');

    await query('DELETE FROM categories WHERE id = $1', [category.id]);
    res.json({ data: { ok: true } });
  })
);

export default router;
