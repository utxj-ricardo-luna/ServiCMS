import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { parseSchema } from '../utils/validate.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

const color = z.string().regex(/^#[\da-f]{6}$/i);
const paletteSchema = z.object({
  brand: color,
  brandDark: color,
  brandSoft: color,
  background: color,
  surface: color,
  surfaceAlt: color,
  text: color,
  textSoft: color,
  muted: color,
  border: color,
  borderStrong: color,
});
const themeSchema = z.object({
  mode: z.enum(['light', 'dark']),
  light: paletteSchema,
  dark: paletteSchema,
});
const footerSchema = z.object({
  footer_text: z.string().max(2000),
});

router.get(
  '/theme',
  asyncHandler(async (_req, res) => {
    const { rows } = await query('SELECT value FROM site_settings WHERE key = $1', ['theme']);
    res.json({ data: { theme: rows[0]?.value ?? null } });
  })
);

router.put(
  '/theme',
  asyncHandler(async (req, res) => {
    const theme = parseSchema(themeSchema, req.body?.theme);
    const { rows } = await query(
      `INSERT INTO site_settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
       RETURNING value`,
      ['theme', JSON.stringify(theme)]
    );
    res.json({ data: { theme: rows[0].value } });
  })
);

router.get(
  '/footer',
  asyncHandler(async (_req, res) => {
    const { rows } = await query('SELECT value FROM site_settings WHERE key = $1', ['footer_text']);
    res.json({ data: { footer_text: rows[0]?.value ?? '' } });
  })
);

router.put(
  '/footer',
  asyncHandler(async (req, res) => {
    const { footer_text } = parseSchema(footerSchema, req.body);
    const { rows } = await query(
      `INSERT INTO site_settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
       RETURNING value`,
      ['footer_text', JSON.stringify(footer_text)]
    );
    res.json({ data: { footer_text: rows[0].value } });
  })
);

export default router;
