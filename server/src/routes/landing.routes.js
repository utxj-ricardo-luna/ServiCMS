import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { isUuid } from '../middleware/auth.js';
import { authenticate, requireLandingEdit } from '../middleware/auth.js';
import { sanitizeBlocks } from '../utils/blocks.js';
import { normalizeSettings } from '../utils/settings.js';
import { parseSchema } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const ITEM_KINDS = new Set(['page', 'form', 'blocks', 'menu']);

export function normalizeSections(input) {
  if (!Array.isArray(input)) throw new ApiError(400, '`sections` debe ser un array');
  if (input.length > 60) throw new ApiError(400, 'Máximo 60 secciones en la landing');

  return input.map((section) => ({
    id: String(section?.id || crypto.randomUUID()).slice(0, 64),
    name: String(section?.name ?? 'Sección').trim().slice(0, 120) || 'Sección',
    enabled: section?.enabled !== false,
    layout: section?.layout === 'horizontal' ? 'horizontal' : 'vertical',
    width: section?.width === 'container' ? 'container' : 'full',
    items: (Array.isArray(section?.items) ? section.items : []).slice(0, 40).map((item) => {
      const kind = ITEM_KINDS.has(item?.kind) ? item.kind : 'blocks';
      return {
        id: String(item?.id || crypto.randomUUID()).slice(0, 64),
        kind,
        pageId: kind === 'page' && isUuid(item?.pageId) ? item.pageId : null,
        formId: kind === 'form' && isUuid(item?.formId) ? item.formId : null,
        menuLocation: kind === 'menu' && ['header', 'sidebar', 'footer'].includes(item?.menuLocation)
          ? item.menuLocation
          : 'header',
        blocks: kind === 'blocks' ? sanitizeBlocks(item?.blocks ?? []) : [],
      };
    }),
  }));
}

const layoutSchema = z.object({
  menu_id: z.string().uuid().nullish(),
  sections: z.array(z.any()).optional(),
  settings: z.record(z.string(), z.any()).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM landing_layout WHERE is_active = true LIMIT 1');
    res.json({ data: rows[0] ?? null });
  })
);

router.put(
  '/',
  requireLandingEdit,
  asyncHandler(async (req, res) => {
    const payload = parseSchema(layoutSchema, req.body);
    const sections = payload.sections !== undefined ? normalizeSections(payload.sections) : undefined;
    const settings = payload.settings !== undefined ? normalizeSettings(payload.settings) : undefined;

    if (sections && Buffer.byteLength(JSON.stringify(sections), 'utf8') > 2 * 1024 * 1024) {
      throw new ApiError(413, 'La landing supera el tamaño máximo permitido');
    }

    const currentResult = await query('SELECT * FROM landing_layout WHERE is_active = true LIMIT 1');
    const current = currentResult.rows[0];

    let layout;
    if (current) {
      const { rows } = await query(
        `UPDATE landing_layout
            SET menu_id = $1, sections = $2, settings = $3, updated_by = $4
          WHERE id = $5
          RETURNING *`,
        [
          payload.menu_id !== undefined ? payload.menu_id : current.menu_id,
          JSON.stringify(sections ?? current.sections),
          JSON.stringify(settings ?? current.settings),
          req.user.id,
          current.id,
        ]
      );
      layout = rows[0];
    } else {
      const { rows } = await query(
        `INSERT INTO landing_layout (name, is_active, menu_id, sections, settings, updated_by)
         VALUES ('default', true, $1, $2, $3, $4)
         RETURNING *`,
        [
          payload.menu_id ?? null,
          JSON.stringify(sections ?? []),
          JSON.stringify(settings ?? {}),
          req.user.id,
        ]
      );
      layout = rows[0];
    }

    res.json({ data: layout });
  })
);

export default router;
