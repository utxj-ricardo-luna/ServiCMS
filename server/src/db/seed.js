import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from '../config/env.js';
import { closePool, withTransaction } from './pool.js';

const blockId = () => crypto.randomUUID();

function textBlock(html) {
  return { id: blockId(), type: 'text', props: { html, align: 'left', size: 'md', color: '' }, style: {} };
}

function buttonBlock(label, href) {
  return {
    id: blockId(),
    type: 'button',
    props: { label, href, target: '_self', variant: 'primary', align: 'left' },
    style: {},
  };
}

async function seedBlankLanding(client, adminId) {
  const existingLanding = await client.query('SELECT id FROM landing_layout LIMIT 1');
  if (existingLanding.rows.length > 0) return;

  const welcome = textBlock(
    '<h1>Tu sitio está listo</h1><p>Inicia sesión en <a href="/admin">Administración</a> para crear tu primera página y personalizar el sitio.</p>'
  );
  welcome.props.align = 'center';
  welcome.props.size = 'xl';

  await client.query(
    `INSERT INTO landing_layout (name, is_active, menu_id, sections, settings, updated_by)
     VALUES ('default', true, NULL, $1, $2, $3)`,
    [
      JSON.stringify([
        {
          id: blockId(),
          name: 'Bienvenida',
          enabled: true,
          layout: 'vertical',
          width: 'container',
          items: [
            {
              id: blockId(),
              kind: 'blocks',
              pageId: null,
              formId: null,
              menuLocation: 'header',
              blocks: [welcome],
            },
          ],
        },
      ]),
      JSON.stringify({
        background: { type: 'color', color: '#ffffff', imageUrl: '', imageMediaId: null, opacity: 1, fixed: false },
        maxWidth: 900,
        paddingY: 72,
        widthPercent: 100,
      }),
      adminId,
    ]
  );
  console.log('[seed] Landing de bienvenida creada');
}

async function main() {
  const seedMode = config.seed.mode || 'blank';
  if (!['blank', 'demo'].includes(seedMode)) {
    throw new Error('[seed] SERVICMS_SEED_MODE debe ser "blank" o "demo"');
  }

  const adminPasswordBytes = Buffer.byteLength(config.seed.adminPassword, 'utf8');
  if (adminPasswordBytes < 16 || adminPasswordBytes > 72) {
    throw new Error('[seed] Define ADMIN_PASSWORD con entre 16 y 72 bytes antes de ejecutar el seed');
  }

  await withTransaction(async (client) => {
    /* ── Administrador ─────────────────────────────────────────────────── */
    const existingAdmin = await client.query('SELECT id FROM users WHERE lower(email) = lower($1)', [
      config.seed.adminEmail,
    ]);

    if (existingAdmin.rows.length === 0) {
      const passwordHash = await bcrypt.hash(config.seed.adminPassword, 12);
      await client.query(
        `INSERT INTO users (name, email, password_hash, role, is_active)
         VALUES ($1,$2,$3,'admin',true)`,
        [config.seed.adminName, config.seed.adminEmail.toLowerCase(), passwordHash]
      );
      console.log(`[seed] Administrador creado: ${config.seed.adminEmail}`);
    } else {
      console.log('[seed] El administrador ya existe; no se modifica su contraseña');
    }

    /* ── Site settings ──────────────────────────────────────────────────── */
    await client.query(
      `INSERT INTO site_settings (key, value) VALUES ('site_name', $1::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(config.seed.siteName)]
    );
    await client.query(
      `INSERT INTO site_settings (key, value) VALUES ('site_tagline', $1::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(config.seed.siteTagline)]
    );
    await client.query(
      `INSERT INTO site_settings (key, value) VALUES ('footer_text', $1::jsonb)
       ON CONFLICT (key) DO NOTHING`,
      [JSON.stringify(`© ${new Date().getFullYear()} ${config.seed.siteName}`)]
    );

    if (seedMode === 'blank') {
      await seedBlankLanding(client, existingAdmin.rows[0]?.id ?? null);
      console.log('[seed] Instalación en blanco completada');
      return;
    }

    /* ── Formulario demo ────────────────────────────────────────────────── */
    let contactForm = (
      await client.query('SELECT id FROM forms WHERE slug = $1', ['contacto'])
    ).rows[0];

    if (!contactForm) {
      const fields = [
        { id: blockId(), type: 'text', name: 'nombre', label: 'Nombre', placeholder: 'Tu nombre', required: true, width: '50', options: [], accept: '', help: '' },
        { id: blockId(), type: 'email', name: 'email', label: 'Email', placeholder: 'tu@email.com', required: true, width: '50', options: [], accept: '', help: '' },
        { id: blockId(), type: 'tel', name: 'telefono', label: 'Teléfono', placeholder: '', required: false, width: '50', options: [], accept: '', help: '' },
        { id: blockId(), type: 'file', name: 'adjunto', label: 'Adjunto', placeholder: '', required: false, width: '50', options: [], accept: '', help: 'PDF o imagen (máx. 10 MB)' },
        { id: blockId(), type: 'textarea', name: 'mensaje', label: 'Mensaje', placeholder: 'Cuéntanos en qué podemos ayudarte', required: true, width: '100', options: [], accept: '', help: '' },
      ];
      const settings = {
        recipients: config.mail.to ? [config.mail.to] : [],
        subject: `Nuevo contacto desde ${config.seed.siteName}`,
        successMessage: '¡Gracias! Hemos recibido tu mensaje.',
        submitLabel: 'Enviar mensaje',
      };
      contactForm = (
        await client.query(
          `INSERT INTO forms (name, slug, description, fields, settings, is_active, created_by)
           VALUES ('Contacto', 'contacto', 'Formulario de contacto del sitio.', $1, $2, true, $3)
           RETURNING id`,
          [JSON.stringify(fields), JSON.stringify(settings), existingAdmin.rows[0]?.id ?? null]
        )
      ).rows[0];
      console.log('[seed] Formulario "Contacto" creado');
    }

    /* ── Páginas demo ───────────────────────────────────────────────────── */
    let aboutPage = (
      await client.query('SELECT id FROM pages WHERE slug = $1', ['acerca-de'])
    ).rows[0];

    if (!aboutPage) {
      aboutPage = (
        await client.query(
          `INSERT INTO pages (title, slug, excerpt, status, blocks, settings, seo, published_at, created_by, updated_by)
           VALUES ($1,'acerca-de',$2,'published',$3,$4,$5,now(),$6,$6)
           RETURNING id`,
          [
            'Acerca de',
            'Una página de ejemplo creada desde el Page Builder.',
            JSON.stringify([
              textBlock('<h1>Acerca de nosotros</h1><p>Esta página se ha creado con el constructor visual. Edita sus bloques desde <strong>/admin/pages</strong>.</p>'),
              textBlock('<h2>Diseño modular</h2><p>Combina textos, imágenes, columnas, botones, carruseles y galerías. Todo se guarda como JSONB en PostgreSQL.</p>'),
              buttonBlock('Volver al inicio', '/'),
            ]),
            JSON.stringify({
              background: { type: 'color', color: '#ffffff', imageUrl: '', imageMediaId: null, opacity: 1, fixed: false },
              maxWidth: 1100,
              paddingY: 64,
            }),
            JSON.stringify({ title: 'Acerca de', description: 'Página de ejemplo del CMS' }),
            existingAdmin.rows[0]?.id ?? null,
          ]
        )
      ).rows[0];
      console.log('[seed] Página "Acerca de" creada');
    }

    let contactPage = (
      await client.query('SELECT id FROM pages WHERE slug = $1', ['contacto'])
    ).rows[0];

    if (!contactPage) {
      contactPage = (
        await client.query(
          `INSERT INTO pages (title, slug, excerpt, status, blocks, settings, seo, published_at, created_by, updated_by)
           VALUES ($1,'contacto',$2,'published',$3,$4,$5,now(),$6,$6)
           RETURNING id`,
          [
            'Contacto',
            'Escríbenos y te responderemos a la brevedad.',
            JSON.stringify([
              textBlock('<h1>Hablemos</h1><p>Completa el formulario y te contactaremos.</p>'),
              {
                id: blockId(),
                type: 'form',
                props: { formId: contactForm.id, align: 'left' },
                style: {},
              },
            ]),
            JSON.stringify({
              background: { type: 'color', color: '#f8fafc', imageUrl: '', imageMediaId: null, opacity: 1, fixed: false },
              maxWidth: 900,
              paddingY: 64,
            }),
            JSON.stringify({ title: 'Contacto', description: 'Formulario de contacto' }),
            existingAdmin.rows[0]?.id ?? null,
          ]
        )
      ).rows[0];
      console.log('[seed] Página "Contacto" creada');
    }

    /* ── Categorías ─────────────────────────────────────────────────────── */
    const defaultCategory = (
      await client.query('SELECT id FROM categories WHERE is_default = true LIMIT 1')
    ).rows[0];

    const pagesToCategorize = [
      [aboutPage.id, defaultCategory?.id],
      [contactPage.id, defaultCategory?.id],
    ].filter(([, categoryId]) => Boolean(categoryId));

    for (const [pageId, categoryId] of pagesToCategorize) {
      await client.query(
        `INSERT INTO page_categories (page_id, category_id) VALUES ($1,$2)
         ON CONFLICT DO NOTHING`,
        [pageId, categoryId]
      );
    }

    /* ── Menús ──────────────────────────────────────────────────────────── */
    let headerMenu = (await client.query('SELECT id FROM menus WHERE location = $1 LIMIT 1', ['header'])).rows[0];

    if (!headerMenu) {
      const items = [
        { id: blockId(), label: 'Inicio', type: 'url', url: '/', target: '_self', children: [] },
        { id: blockId(), label: 'Acerca de', type: 'page', pageId: aboutPage.id, url: null, target: '_self', children: [] },
        { id: blockId(), label: 'Contacto', type: 'page', pageId: contactPage.id, url: null, target: '_self', children: [] },
      ];
      headerMenu = (
        await client.query(
          `INSERT INTO menus (name, location, items, is_active)
           VALUES ('Menú principal', 'header', $1, true)
           RETURNING id`,
          [JSON.stringify(items)]
        )
      ).rows[0];
      console.log('[seed] Menú principal creado');
    }

    const sidebarExists = await client.query('SELECT id FROM menus WHERE location = $1 LIMIT 1', ['sidebar']);
    if (sidebarExists.rows.length === 0) {
      await client.query(
        `INSERT INTO menus (name, location, items, is_active)
         VALUES ('Menú lateral', 'sidebar', $1, true)`,
        [JSON.stringify([
          { id: blockId(), label: 'Acerca de', type: 'page', pageId: aboutPage.id, url: null, target: '_self', children: [] },
          { id: blockId(), label: 'Contacto', type: 'page', pageId: contactPage.id, url: null, target: '_self', children: [] },
        ])]
      );
    }

    /* ── Landing layout ─────────────────────────────────────────────────── */
    const landingExists = await client.query('SELECT id FROM landing_layout LIMIT 1');
    if (landingExists.rows.length === 0) {
      const heroBlocks = [
        textBlock('<h1>Bienvenido a ' + config.seed.siteName + '</h1><p>Un CMS modular con constructor visual, biblioteca de medios y formularios. Todo administrable desde <strong>/admin</strong>.</p>'),
        buttonBlock('Ver página de ejemplo', '/acerca-de'),
      ];

      const sections = [
        {
          id: blockId(),
          name: 'Hero de bienvenida',
          enabled: true,
          layout: 'vertical',
          width: 'container',
          items: [
            { id: blockId(), kind: 'blocks', pageId: null, formId: null, menuLocation: 'header', blocks: heroBlocks },
          ],
        },
        {
          id: blockId(),
          name: 'Página embebida: Acerca de',
          enabled: true,
          layout: 'vertical',
          width: 'container',
          items: [
            { id: blockId(), kind: 'page', pageId: aboutPage.id, formId: null, menuLocation: 'header', blocks: [] },
          ],
        },
        {
          id: blockId(),
          name: 'Llamado a la acción',
          enabled: true,
          layout: 'horizontal',
          width: 'container',
          items: [
            { id: blockId(), kind: 'blocks', pageId: null, formId: null, menuLocation: 'header', blocks: [buttonBlock('Contáctanos', '/contacto')] },
          ],
        },
      ];

      await client.query(
        `INSERT INTO landing_layout (name, is_active, menu_id, sections, settings, updated_by)
         VALUES ('default', true, $1, $2, $3, $4)`,
        [
          headerMenu.id,
          JSON.stringify(sections),
          JSON.stringify({
            background: { type: 'color', color: '#f8fafc', imageUrl: '', imageMediaId: null, opacity: 1, fixed: false },
            maxWidth: 1180,
            paddingY: 72,
            widthPercent: 100,
          }),
          existingAdmin.rows[0]?.id ?? null,
        ]
      );
      console.log('[seed] Landing inicial creada');
    }

    console.log('[seed] Completado');
  });
}

main()
  .catch((error) => {
    console.error('[seed] Error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
