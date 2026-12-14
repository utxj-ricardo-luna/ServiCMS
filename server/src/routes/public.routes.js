import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query } from '../db/pool.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { isUuid } from '../middleware/auth.js';
import { decodeOriginalName, uploadFormFiles, validateUploadedFile } from '../middleware/upload.js';
import { sendFormEmail } from '../services/mailer.service.js';

const router = Router();

/* ── Helpers ─────────────────────────────────────────────────────────────── */

async function getSiteSettings() {
  const { rows } = await query('SELECT key, value FROM site_settings');
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

async function getPublicCategories() {
  const { rows } = await query(
    `SELECT c.id, c.title, c.slug, c.description, c.featured_media_id, c.is_default,
            CASE WHEN m.id IS NULL THEN NULL ELSE
              json_build_object(
                'id', m.id,
                'public_url', m.public_url,
                'thumbnail_url', m.thumbnail_url,
                'alt_text', m.alt_text
              )
            END AS featured_media
       FROM categories c
       LEFT JOIN media m ON m.id = c.featured_media_id
      ORDER BY c.is_default DESC, c.sort_order ASC, c.title ASC`
  );
  return rows;
}

/** Convierte items JSONB (pageId) en enlaces resueltos, omitiendo páginas inexistentes. */
function resolveMenuItems(items, pagesById, depth = 0) {
  if (!Array.isArray(items) || depth > 8) return [];
  return items
    .map((item) => {
      const page = item.type === 'page' ? pagesById.get(item.pageId) : null;
      const href = item.type === 'page' ? (page ? `/${page.slug}` : null) : item.url;
      if (!href) return null;
      return {
        id: item.id,
        label: page?.title || item.label,
        href,
        target: item.target === '_blank' ? '_blank' : '_self',
        icon: String(item.icon ?? '').slice(0, 16),
        children: resolveMenuItems(item.children, pagesById, depth + 1),
      };
    })
    .filter(Boolean);
}

/** Devuelve los menús públicos resueltos, priorizando el menú elegido en la landing. */
async function getPublicMenus(preferredMenuId = null) {
  const [menusResult, pagesResult] = await Promise.all([
    query('SELECT * FROM menus WHERE is_active = true ORDER BY location, name'),
    query("SELECT id, title, slug FROM pages WHERE status = 'published'"),
  ]);

  const pagesById = new Map(pagesResult.rows.map((page) => [page.id, page]));
  const resolved = menusResult.rows.map((menu) => ({
    id: menu.id,
    name: menu.name,
    location: menu.location,
    settings: menu.settings ?? {},
    items: resolveMenuItems(menu.items, pagesById),
  }));

  const pick = (location) => resolved.find((menu) => menu.location === location) ?? null;
  const preferred = preferredMenuId
    ? resolved.find((menu) => menu.id === preferredMenuId) ?? null
    : null;

  return {
    header: preferred?.location === 'header' ? preferred : pick('header'),
    sidebar: pick('sidebar'),
    footer: pick('footer'),
  };
}

function publicForm(form) {
  const settings = form.settings ?? {};
  return {
    id: form.id,
    name: form.name,
    slug: form.slug,
    description: form.description,
    fields: form.fields ?? [],
    settings: {
      submitLabel: settings.submitLabel ?? 'Enviar',
      successMessage: settings.successMessage ?? 'Gracias por tu mensaje.',
      subject: settings.subject ?? '',
    },
  };
}

function findPageCoverImage(blocks, depth = 0) {
  if (!Array.isArray(blocks) || depth > 8) return null;

  for (const block of blocks) {
    const props = block?.props ?? {};
    if (block?.type === 'image' && props.url) {
      return { url: props.url, alt: props.alt ?? '' };
    }
    if ((block?.type === 'slider' || block?.type === 'gallery') && props.items?.[0]?.url) {
      return { url: props.items[0].url, alt: props.items[0].alt ?? '' };
    }
    if (block?.type === 'columns') {
      for (const column of props.columns ?? []) {
        const image = findPageCoverImage(column.blocks, depth + 1);
        if (image) return image;
      }
    }
  }
  return null;
}

/* ── Bootstrap público (menús, sitio, categorías) ────────────────────────── */

router.get(
  '/site',
  asyncHandler(async (req, res) => {
    const layoutResult = await query('SELECT menu_id FROM landing_layout WHERE is_active = true LIMIT 1');
    const [site, categories, menus] = await Promise.all([
      getSiteSettings(),
      getPublicCategories(),
      getPublicMenus(layoutResult.rows[0]?.menu_id ?? null),
    ]);

    res.json({
      data: {
        site: {
          name: site.site_name ?? 'ServiCMS',
          tagline: site.site_tagline ?? '',
          logo_url: site.logo_url ?? null,
          footer_text: site.footer_text ?? '',
          footer_design: site.footer_design ?? null,
          theme: site.theme ?? null,
        },
        menus,
        categories,
      },
    });
  })
);

router.get(
  '/categories/:id/pages',
  asyncHandler(async (req, res) => {
    if (!isUuid(req.params.id)) throw new ApiError(400, 'Identificador de categoría inválido');

    const { rows: categoryRows } = await query(
      `SELECT c.id, c.title, c.slug, c.description,
              CASE WHEN m.id IS NULL THEN NULL ELSE
                json_build_object(
                  'url', COALESCE(m.thumbnail_url, m.public_url),
                  'alt', m.alt_text
                )
              END AS featured_media
         FROM categories c
         LEFT JOIN media m ON m.id = c.featured_media_id
        WHERE c.id = $1`,
      [req.params.id]
    );
    const category = categoryRows[0];
    if (!category) throw new ApiError(404, 'Categoría no encontrada');

    const { rows } = await query(
      `SELECT p.id, p.title, p.slug, p.excerpt, p.blocks,
              CASE WHEN m.id IS NULL THEN NULL ELSE
                json_build_object(
                  'url', COALESCE(m.thumbnail_url, m.public_url),
                  'alt', m.alt_text
                )
              END AS cover_media
         FROM pages p
         JOIN page_categories pc ON pc.page_id = p.id
         LEFT JOIN media m ON m.id = p.cover_media_id
        WHERE pc.category_id = $1 AND p.status = 'published'
        ORDER BY p.title ASC, p.updated_at DESC`,
      [category.id]
    );

    const pages = rows.map((page) => ({
      id: page.id,
      title: page.title,
      slug: page.slug,
      excerpt: page.excerpt,
      coverImage: page.cover_media ?? category.featured_media ?? findPageCoverImage(page.blocks),
    }));

    res.json({ data: { category, pages } });
  })
);

/* ── Landing page ────────────────────────────────────────────────────────── */

router.get(
  '/landing',
  asyncHandler(async (req, res) => {
    const layoutResult = await query('SELECT * FROM landing_layout WHERE is_active = true LIMIT 1');
    const layout = layoutResult.rows[0];

    if (!layout) {
      return res.json({ data: { sections: [], settings: {}, menus: await getPublicMenus() } });
    }

    const sections = Array.isArray(layout.sections) ? layout.sections : [];
    const pageIds = new Set();
    const formIds = new Set();

    for (const section of sections) {
      for (const item of Array.isArray(section.items) ? section.items : []) {
        if (item.kind === 'page' && isUuid(item.pageId)) pageIds.add(item.pageId);
        if (item.kind === 'form' && isUuid(item.formId)) formIds.add(item.formId);
      }
    }

    const [pagesResult, formsResult, menus] = await Promise.all([
      pageIds.size > 0
        ? query(
            `SELECT id, title, slug, excerpt, blocks, settings, seo
               FROM pages WHERE status = 'published' AND id = ANY($1::uuid[])`,
            [[...pageIds]]
          )
        : { rows: [] },
      formIds.size > 0
        ? query(
            `SELECT id, name, slug, description, fields, settings
               FROM forms WHERE is_active = true AND id = ANY($1::uuid[])`,
            [[...formIds]]
          )
        : { rows: [] },
      getPublicMenus(layout.menu_id),
    ]);

    const pagesById = new Map(pagesResult.rows.map((page) => [page.id, page]));
    const formsById = new Map(formsResult.rows.map((form) => [form.id, publicForm(form)]));

    const hydrated = sections.map((section) => ({
      ...section,
      items: (Array.isArray(section.items) ? section.items : []).map((item) => {
        if (item.kind === 'page') {
          return { ...item, page: pagesById.get(item.pageId) ?? null };
        }
        if (item.kind === 'form') {
          return { ...item, form: formsById.get(item.formId) ?? null };
        }
        if (item.kind === 'menu') {
          return { ...item, menu: menus[item.menuLocation] ?? null };
        }
        return item;
      }),
    }));

    res.json({
      data: {
        id: layout.id,
        menu_id: layout.menu_id,
        sections: hydrated,
        settings: layout.settings ?? {},
        menus,
      },
    });
  })
);

/* ── Página por slug ─────────────────────────────────────────────────────── */

router.get(
  '/pages/:slug',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, title, slug, excerpt, status, template, blocks, settings, seo,
              published_at, updated_at
         FROM pages
        WHERE slug = $1 AND status = 'published'
        LIMIT 1`,
      [req.params.slug]
    );
    const page = rows[0];
    if (!page) throw new ApiError(404, 'Página no encontrada');

    const categories = await query(
      `SELECT c.id, c.title, c.slug
         FROM page_categories pc JOIN categories c ON c.id = pc.category_id
        WHERE pc.page_id = $1 ORDER BY c.title`,
      [page.id]
    );

    res.json({ data: { ...page, categories: categories.rows } });
  })
);

/* ── Formulario público ──────────────────────────────────────────────────── */

router.get(
  '/forms/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, name, slug, description, fields, settings
         FROM forms WHERE id = $1 AND is_active = true LIMIT 1`,
      [req.params.id]
    );
    if (!rows[0]) throw new ApiError(404, 'Formulario no disponible');
    res.json({ data: publicForm(rows[0]) });
  })
);

const submitLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Demasiados envíos. Intenta de nuevo más tarde.' } },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post(
  '/forms/:id/submit',
  submitLimiter,
  uploadFormFiles.array('files', 5),
  asyncHandler(async (req, res) => {
    const files = req.files ?? [];

    // Honeypot anti-spam: responder como éxito sin procesar.
    if (req.body?._hp) {
      return res.json({ data: { ok: true, message: 'Gracias por tu mensaje.' } });
    }

    for (const file of files) {
      await validateUploadedFile(file);
    }

    const { rows } = await query('SELECT * FROM forms WHERE id = $1 AND is_active = true LIMIT 1', [
      req.params.id,
    ]);
    const form = rows[0];
    if (!form) throw new ApiError(404, 'Formulario no disponible');

    const data = {};
    const emailData = {};

    for (const field of form.fields ?? []) {
      const raw = req.body?.[field.name];
      let value;

      if (field.type === 'checkbox') {
        value = raw === 'on' || raw === 'true' || raw === '1' || raw === true;
      } else if (Array.isArray(raw)) {
        value = raw.map((entry) => String(entry).slice(0, 2000)).join(', ');
      } else {
        value = typeof raw === 'string' ? raw.trim().slice(0, 5000) : '';
      }

      if (field.required) {
        const empty = field.type === 'checkbox' ? !value : !String(value).trim();
        if (empty) throw new ApiError(422, `El campo "${field.label}" es obligatorio`);
      }

      if (field.type === 'file' && field.required && files.length === 0) {
        throw new ApiError(422, `Adjunta un archivo en "${field.label}"`);
      }

      if (value && field.type === 'email' && !EMAIL_RE.test(String(value))) {
        throw new ApiError(422, `El campo "${field.label}" no contiene un email válido`);
      }

      if (value && field.type === 'select' && field.options?.length && !field.options.includes(value)) {
        throw new ApiError(422, `Valor no válido en "${field.label}"`);
      }

      data[field.name] = value;
      if (value !== '' && value !== false) emailData[field.label] = value;
    }

    const fileMeta = files.map((file) => ({
      field: 'files',
      original_name: decodeOriginalName(file.originalname),
      mime_type: file.mimetype,
      size_bytes: file.size,
    }));

    const submission = await query(
      `INSERT INTO form_submissions (form_id, data, files, ip, user_agent, mail_status)
       VALUES ($1,$2,$3,$4,$5,'pending')
       RETURNING id`,
      [
        form.id,
        JSON.stringify(data),
        JSON.stringify(fileMeta),
        req.ip ?? null,
        String(req.get('user-agent') ?? '').slice(0, 500),
      ]
    );

    const mailResult = await sendFormEmail({
      form,
      data: emailData,
      files,
    });

    await query(
      'UPDATE form_submissions SET mail_status = $1, mail_error = $2 WHERE id = $3',
      [mailResult.status, mailResult.error ?? null, submission.rows[0].id]
    );

    const successMessage =
      form.settings?.successMessage || 'Gracias por tu mensaje. Te contactaremos pronto.';

    res.json({
      data: {
        ok: true,
        message: successMessage,
        mail_status: mailResult.status,
      },
    });
  })
);

export default router;
