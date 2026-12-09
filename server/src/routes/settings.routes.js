import { Router } from 'express';
import { z } from 'zod';
import { FONT_MIME_FORMATS } from '../config/env.js';
import { query } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { sanitizeBlocks, sanitizeRichText } from '../utils/blocks.js';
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
const fontFamilySchema = z.union([
  z.enum(['system', 'arial', 'verdana', 'georgia', 'times', 'trebuchet']),
  z.string().regex(/^custom:[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i),
]);
const themeSchema = z.object({
  mode: z.enum(['light', 'dark']),
  fontFamily: fontFamilySchema.default('system'),
  customFonts: z.array(z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(80),
  })).max(30).default([]),
  light: paletteSchema,
  dark: paletteSchema,
});
const footerDesignSchema = z.object({
  html: z.string().max(20000),
  blocks: z.array(z.unknown()).max(400).default([]),
  layout: z.enum(['split', 'stacked', 'centered']).default('split'),
  backgroundColor: color.or(z.literal('')).default(''),
  textColor: color.or(z.literal('')).default(''),
  paddingY: z.number().int().min(8).max(80).default(24),
  showMenu: z.boolean().default(true),
});
const footerSchema = z.object({
  footer_text: z.string().max(2000).optional(),
  design: footerDesignSchema.optional(),
}).refine((value) => value.footer_text !== undefined || value.design !== undefined, 'Debes especificar un cambio');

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
    const parsedTheme = parseSchema(themeSchema, req.body?.theme);
    const fontIds = parsedTheme.customFonts.map((font) => font.id);
    if (new Set(fontIds).size !== fontIds.length) {
      throw new ApiError(400, 'No se puede registrar una tipografía más de una vez');
    }

    const fontRows = fontIds.length
      ? (await query(
          'SELECT id, public_url, mime_type FROM media WHERE id = ANY($1::uuid[])',
          [fontIds]
        )).rows
      : [];
    if (fontRows.length !== fontIds.length || fontRows.some((font) => !Object.hasOwn(FONT_MIME_FORMATS, font.mime_type))) {
      throw new ApiError(400, 'Una tipografía seleccionada no existe o no tiene un formato permitido');
    }

    const fontsById = new Map(fontRows.map((font) => [font.id, font]));
    const customFonts = parsedTheme.customFonts.map((font) => {
      const media = fontsById.get(font.id);
      return {
        ...font,
        url: media.public_url,
        format: FONT_MIME_FORMATS[media.mime_type],
      };
    });
    const selectedCustomFont = parsedTheme.fontFamily.match(/^custom:(.+)$/i)?.[1];
    if (selectedCustomFont && !customFonts.some((font) => font.id.toLowerCase() === selectedCustomFont.toLowerCase())) {
      throw new ApiError(400, 'La tipografía global debe estar incluida en las tipografías del proyecto');
    }
    const theme = { ...parsedTheme, customFonts };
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
    const { rows } = await query(
      'SELECT key, value FROM site_settings WHERE key = ANY($1::text[])',
      [['footer_text', 'footer_design']]
    );
    const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    res.json({ data: { footer_text: values.footer_text ?? '', design: values.footer_design ?? null } });
  })
);

router.put(
  '/footer',
  asyncHandler(async (req, res) => {
    const payload = parseSchema(footerSchema, req.body);
    const data = {};
    if (payload.design) {
      const { rows } = await query(
        `INSERT INTO site_settings (key, value)
         VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
         RETURNING value`,
        ['footer_design', JSON.stringify({
          ...payload.design,
          html: sanitizeRichText(payload.design.html),
          blocks: sanitizeBlocks(payload.design.blocks),
        })]
      );
      data.design = rows[0].value;
    }
    if (payload.footer_text !== undefined) {
      const { rows } = await query(
        `INSERT INTO site_settings (key, value)
         VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
         RETURNING value`,
        ['footer_text', JSON.stringify(payload.footer_text)]
      );
      data.footer_text = rows[0].value;
    }
    res.json({ data });
  })
);

export default router;
