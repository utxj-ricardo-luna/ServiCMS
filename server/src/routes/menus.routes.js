import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { isUuid } from '../middleware/auth.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { parseSchema } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const LOCATIONS = new Set(['header', 'sidebar', 'footer']);
const ALIGNMENTS = new Set(['left', 'center', 'right']);
const TEXT_TRANSFORMS = new Set(['none', 'uppercase', 'lowercase', 'capitalize']);
const MAX_DEPTH = 8;
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function normalizeItems(items, depth = 0) {
  if (!Array.isArray(items) || depth > MAX_DEPTH) return [];
  return items.slice(0, 80).map((item) => {
    const type = item?.type === 'page' ? 'page' : 'url';
    return {
      id: String(item?.id || crypto.randomUUID()).slice(0, 64),
      label: String(item?.label ?? 'Enlace').trim().slice(0, 120) || 'Enlace',
      type,
      pageId: type === 'page' && isUuid(item?.pageId) ? item.pageId : null,
      url: type === 'url' ? String(item?.url ?? '#').slice(0, 500) : null,
      target: item?.target === '_blank' ? '_blank' : '_self',
      icon: String(item?.icon ?? '').trim().slice(0, 16),
      children: normalizeItems(item?.children, depth + 1),
    };
  });
}

function collectItemIds(items) {
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => [
    ...(item?.id ? [String(item.id)] : []),
    ...collectItemIds(item?.children),
  ]);
}

function normalizeColor(value, fallback = '') {
  const color = String(value ?? '').trim().slice(0, 32);
  if (!color) return fallback;
  if (color.toLowerCase() === 'transparent') return 'transparent';
  return HEX_COLOR.test(color) ? color : fallback;
}

function normalizeAssetUrl(value) {
  const raw = String(value ?? '').trim().slice(0, 1000);
  if (!raw) return '';
  if (raw.startsWith('/')) return raw;
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

function normalizeLogoHref(value) {
  const raw = String(value ?? '').trim().slice(0, 500);
  if (!raw) return '';
  if (raw.startsWith('/') || raw.startsWith('#')) return raw;
  return normalizeAssetUrl(raw);
}

export function normalizeMenuSettings(input) {
  const source = input && typeof input === 'object' ? input : {};
  const logo = source.logo && typeof source.logo === 'object' ? source.logo : {};
  const styles = source.styles && typeof source.styles === 'object' ? source.styles : {};
  const topbar = source.topbar && typeof source.topbar === 'object' ? source.topbar : {};
  const height = Number(logo.height);

  return {
    align: ALIGNMENTS.has(source.align) ? source.align : 'left',
    textTransform: TEXT_TRANSFORMS.has(source.textTransform) ? source.textTransform : 'none',
    floating: source.floating !== false,
    sidebarPosition: source.sidebarPosition === 'right' ? 'right' : 'left',
    logo: {
      url: normalizeAssetUrl(logo.url),
      mediaId: isUuid(logo.mediaId) ? logo.mediaId : null,
      alt: String(logo.alt ?? '').trim().slice(0, 200),
      href: normalizeLogoHref(logo.href),
      align: ALIGNMENTS.has(logo.align) ? logo.align : 'left',
      height: Number.isFinite(height) ? Math.min(160, Math.max(16, Math.round(height))) : 38,
    },
    styles: {
      barBackground: normalizeColor(styles.barBackground),
      containerBackground: normalizeColor(styles.containerBackground),
      itemBackground: normalizeColor(styles.itemBackground),
      textColor: normalizeColor(styles.textColor),
      hoverBackground: normalizeColor(styles.hoverBackground),
      hoverTextColor: normalizeColor(styles.hoverTextColor),
      submenuBackground: normalizeColor(styles.submenuBackground),
      submenuTextColor: normalizeColor(styles.submenuTextColor),
      submenuHoverBackground: normalizeColor(styles.submenuHoverBackground),
      submenuHoverTextColor: normalizeColor(styles.submenuHoverTextColor),
      barBackgroundImageUrl: normalizeAssetUrl(styles.barBackgroundImageUrl),
      barBackgroundMediaId: isUuid(styles.barBackgroundMediaId) ? styles.barBackgroundMediaId : null,
    },
    topbar: {
      enabled: topbar.enabled === true,
      location: String(topbar.location ?? '').trim().slice(0, 180),
      locationUrl: normalizeAssetUrl(topbar.locationUrl),
      phone: String(topbar.phone ?? '').trim().slice(0, 40),
      email: String(topbar.email ?? '').trim().slice(0, 200),
      whatsapp: String(topbar.whatsapp ?? '').replace(/[^\d+]/g, '').slice(0, 24),
      facebook: normalizeAssetUrl(topbar.facebook),
      instagram: normalizeAssetUrl(topbar.instagram),
      x: normalizeAssetUrl(topbar.x),
    },
  };
}

const menuSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  location: z.enum(['header', 'sidebar', 'footer']),
  items: z.array(z.any()).optional(),
  settings: z.record(z.string(), z.any()).optional(),
  is_active: z.boolean().optional(),
});

const updateSchema = menuSchema.partial();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT m.*, jsonb_array_length(m.items) AS item_count
         FROM menus m
        ORDER BY m.location, m.name`
    );
    res.json({ data: rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM menus WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new ApiError(404, 'Menú no encontrado');
    res.json({ data: rows[0] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(menuSchema, req.body);
    const { rows } = await query(
      `INSERT INTO menus (name, location, items, settings, is_active)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [
        payload.name,
        LOCATIONS.has(payload.location) ? payload.location : 'header',
        JSON.stringify(normalizeItems(payload.items ?? [])),
        JSON.stringify(normalizeMenuSettings(payload.settings)),
        payload.is_active ?? true,
      ]
    );
    res.status(201).json({ data: rows[0] });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(updateSchema, req.body);
    const { rows: currentRows } = await query('SELECT * FROM menus WHERE id = $1', [req.params.id]);
    const current = currentRows[0];
    if (!current) throw new ApiError(404, 'Menú no encontrado');

    const items = payload.items !== undefined ? normalizeItems(payload.items) : current.items;
    if (req.user.role !== 'admin' && payload.items !== undefined) {
      const submittedIds = new Set(collectItemIds(items));
      const removedItem = collectItemIds(current.items).some((id) => !submittedIds.has(id));
      if (removedItem) {
        throw new ApiError(403, 'Los editores no pueden eliminar enlaces ni subenlaces de los menús');
      }
    }

    const { rows } = await query(
      `UPDATE menus
          SET name = $1, location = $2, items = $3, settings = $4, is_active = $5
        WHERE id = $6
        RETURNING *`,
      [
        payload.name ?? current.name,
        payload.location ?? current.location,
        JSON.stringify(items),
        JSON.stringify(
          payload.settings !== undefined ? normalizeMenuSettings(payload.settings) : current.settings
        ),
        payload.is_active ?? current.is_active,
        current.id,
      ]
    );
    res.json({ data: rows[0] });
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query('DELETE FROM menus WHERE id = $1', [req.params.id]);
    if (rowCount === 0) throw new ApiError(404, 'Menú no encontrado');
    res.json({ data: { ok: true } });
  })
);

export default router;
