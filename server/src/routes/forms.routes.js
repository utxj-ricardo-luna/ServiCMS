import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { uniqueSlug } from '../utils/slug.js';
import { parseSchema } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

const FIELD_TYPES = new Set([
  'text', 'email', 'tel', 'number', 'textarea', 'file', 'select', 'checkbox', 'date',
]);

export function normalizeFields(input) {
  if (!Array.isArray(input)) throw new ApiError(400, '`fields` debe ser un array');
  if (input.length > 60) throw new ApiError(400, 'Máximo 60 campos por formulario');

  const usedNames = new Set();
  return input.map((field, index) => {
    if (!field || typeof field !== 'object') throw new ApiError(400, 'Campo inválido');
    const type = FIELD_TYPES.has(field.type) ? field.type : 'text';
    const label = String(field.label ?? `Campo ${index + 1}`).trim().slice(0, 160) || `Campo ${index + 1}`;

    let baseName = String(field.name ?? label)
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64) || `campo_${index + 1}`;

    let name = baseName;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${baseName}_${suffix}`;
      suffix += 1;
    }
    usedNames.add(name);

    return {
      id: String(field.id || crypto.randomUUID()).slice(0, 64),
      type,
      name,
      label,
      placeholder: String(field.placeholder ?? '').slice(0, 200),
      help: String(field.help ?? '').slice(0, 300),
      required: Boolean(field.required),
      width: ['100', '50', '33'].includes(String(field.width)) ? String(field.width) : '100',
      options: Array.isArray(field.options)
        ? field.options.map((option) => String(option).slice(0, 120)).filter(Boolean).slice(0, 50)
        : [],
      accept: type === 'file' ? String(field.accept ?? '').slice(0, 200) : '',
    };
  });
}

export function normalizeSettings(input = {}) {
  const recipients = Array.isArray(input.recipients)
    ? input.recipients
        .filter((value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
        .slice(0, 10)
    : [];

  return {
    recipients,
    subject: String(input.subject ?? '').slice(0, 180),
    successMessage: String(input.successMessage ?? 'Gracias por tu mensaje. Te contactaremos pronto.').slice(0, 500),
    submitLabel: String(input.submitLabel ?? 'Enviar').slice(0, 80),
  };
}

const formSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(160),
  slug: z.string().trim().max(160).optional(),
  description: z.string().max(3000).optional(),
  fields: z.array(z.any()).optional(),
  settings: z.record(z.string(), z.any()).optional(),
  is_active: z.boolean().optional(),
});

const updateSchema = formSchema.partial();

/* ── CRUD ────────────────────────────────────────────────────────────────── */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT f.id, f.name, f.slug, f.description, f.is_active, f.created_at, f.updated_at,
              jsonb_array_length(f.fields) AS field_count,
              (SELECT count(*)::int FROM form_submissions fs WHERE fs.form_id = f.id) AS submission_count
         FROM forms f
        ORDER BY f.updated_at DESC`
    );
    res.json({ data: rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM forms WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new ApiError(404, 'Formulario no encontrado');
    res.json({ data: rows[0] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(formSchema, req.body);
    const fields = normalizeFields(payload.fields ?? []);
    const settings = normalizeSettings(payload.settings);

    const form = await withTransaction(async (client) => {
      const slug = await uniqueSlug(client, 'forms', payload.slug || payload.name);
      const { rows } = await client.query(
        `INSERT INTO forms (name, slug, description, fields, settings, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING *`,
        [
          payload.name,
          slug,
          payload.description ?? '',
          JSON.stringify(fields),
          JSON.stringify(settings),
          payload.is_active ?? true,
          req.user.id,
        ]
      );
      return rows[0];
    });

    res.status(201).json({ data: form });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(updateSchema, req.body);
    const currentResult = await query('SELECT * FROM forms WHERE id = $1', [req.params.id]);
    const current = currentResult.rows[0];
    if (!current) throw new ApiError(404, 'Formulario no encontrado');

    const fields = payload.fields !== undefined ? normalizeFields(payload.fields) : current.fields;
    const settings = payload.settings !== undefined ? normalizeSettings(payload.settings) : current.settings;

    const form = await withTransaction(async (client) => {
      const slug = payload.slug !== undefined && payload.slug !== current.slug
        ? await uniqueSlug(client, 'forms', payload.slug, current.id)
        : current.slug;

      const { rows } = await client.query(
        `UPDATE forms
            SET name = $1, slug = $2, description = $3, fields = $4, settings = $5, is_active = $6
          WHERE id = $7
          RETURNING *`,
        [
          payload.name ?? current.name,
          slug,
          payload.description ?? current.description,
          JSON.stringify(fields),
          JSON.stringify(settings),
          payload.is_active ?? current.is_active,
          current.id,
        ]
      );
      return rows[0];
    });

    res.json({ data: form });
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query('DELETE FROM forms WHERE id = $1', [req.params.id]);
    if (rowCount === 0) throw new ApiError(404, 'Formulario no encontrado');
    res.json({ data: { ok: true } });
  })
);

/* ── Envíos (consulta para administración) ───────────────────────────────── */

router.get(
  '/:id/submissions',
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const { rows } = await query(
      `SELECT * FROM form_submissions WHERE form_id = $1
        ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [req.params.id, limit, offset]
    );
    res.json({ data: rows });
  })
);

export default router;
