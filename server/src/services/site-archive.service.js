import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import unzipper from 'unzipper';
import yazl from 'yazl';
import { z } from 'zod';
import { config, ROOT_DIR } from '../config/env.js';
import { query, withTransaction } from '../db/pool.js';
import { normalizeFields, normalizeSettings as normalizeFormSettings } from '../routes/forms.routes.js';
import { normalizeSections } from '../routes/landing.routes.js';
import { normalizeItems, normalizeMenuSettings } from '../routes/menus.routes.js';
import { normalizeSettings as normalizeLayoutSettings } from '../utils/settings.js';
import { ApiError } from '../utils/http.js';
import { sanitizeBlocks, sanitizeRichText } from '../utils/blocks.js';
import { validateUploadedFile } from '../middleware/upload.js';

const ARCHIVE_FORMAT = 'servicms-site';
const LEGACY_ARCHIVE_FORMAT = 'nodepress-site';
const ARCHIVE_VERSION = 1;
const MAX_ARCHIVE_ENTRIES = 20_000;
const MAX_MANIFEST_BYTES = 25 * 1024 * 1024;
const UUID = z.string().uuid();
const JSON_OBJECT = z.record(z.string(), z.unknown());
const ARCHIVE_MANIFEST_PATH = 'manifest.json';

const manifestSchema = z.object({
  format: z.enum([ARCHIVE_FORMAT, LEGACY_ARCHIVE_FORMAT]),
  version: z.literal(ARCHIVE_VERSION),
  kind: z.enum(['backup', 'template']),
  exportedAt: z.string().max(64),
  content: z.object({
    pages: z.array(z.object({
      id: UUID,
      title: z.string().max(200),
      slug: z.string().max(160),
      excerpt: z.string().max(2000),
      cover_media_id: UUID.nullable(),
      status: z.enum(['draft', 'published']),
      template: z.string().max(60),
      blocks: z.array(z.unknown()).max(400),
      settings: JSON_OBJECT,
      seo: JSON_OBJECT,
      published_at: z.string().nullable(),
      version: z.number().int().min(1),
      created_at: z.string(),
      updated_at: z.string(),
    })).max(2_000),
    categories: z.array(z.object({
      id: UUID,
      title: z.string().max(160),
      slug: z.string().max(160),
      description: z.string().max(5_000),
      featured_media_id: UUID.nullable(),
      is_default: z.boolean(),
      sort_order: z.number().int(),
      created_at: z.string(),
      updated_at: z.string(),
    })).max(500),
    pageCategories: z.array(z.object({ page_id: UUID, category_id: UUID })).max(10_000),
    forms: z.array(z.object({
      id: UUID,
      name: z.string().max(160),
      slug: z.string().max(160),
      description: z.string().max(3_000),
      fields: z.array(z.unknown()).max(60),
      settings: JSON_OBJECT,
      is_active: z.boolean(),
      created_at: z.string(),
      updated_at: z.string(),
    })).max(500),
    menus: z.array(z.object({
      id: UUID,
      name: z.string().max(120),
      location: z.enum(['header', 'sidebar', 'footer']),
      items: z.array(z.unknown()).max(500),
      settings: JSON_OBJECT,
      is_active: z.boolean(),
      created_at: z.string(),
      updated_at: z.string(),
    })).max(500),
    landingLayouts: z.array(z.object({
      id: UUID,
      name: z.string().max(120),
      is_active: z.boolean(),
      menu_id: UUID.nullable(),
      sections: z.array(z.unknown()).max(60),
      settings: JSON_OBJECT,
      created_at: z.string(),
      updated_at: z.string(),
    })).max(100),
    siteSettings: z.array(z.object({
      key: z.string().min(1).max(200),
      value: z.unknown(),
    })).max(1_000),
  }).strict(),
  media: z.array(z.object({
    id: UUID,
    original_name: z.string().max(255),
    storage_path: z.string().max(500),
    public_url: z.string().max(2_000),
    thumbnail_path: z.string().max(500).nullable(),
    thumbnail_url: z.string().max(2_000).nullable(),
    mime_type: z.string().max(120),
    extension: z.string().max(20),
    size_bytes: z.union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)]),
    width: z.number().int().nullable(),
    height: z.number().int().nullable(),
    duration_sec: z.union([z.number(), z.string(), z.null()]),
    alt_text: z.string().max(500),
    title: z.string().max(200).nullable(),
    folder: z.string().max(120),
    created_at: z.string(),
  })).max(20_000),
}).strict();

function assertSafeRelativePath(relativePath) {
  if (
    typeof relativePath !== 'string' ||
    !relativePath ||
    relativePath.includes('\\') ||
    relativePath.startsWith('/') ||
    relativePath.includes('\0') ||
    /^[a-z]:/i.test(relativePath)
  ) {
    throw new ApiError(400, 'La ruta de un archivo del ZIP no es válida');
  }
  const parts = relativePath.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    throw new ApiError(400, 'La ruta de un archivo del ZIP no es válida');
  }
  return parts;
}

function pathUnder(rootPath, relativePath) {
  const parts = assertSafeRelativePath(relativePath);
  const root = path.resolve(rootPath);
  const target = path.resolve(root, ...parts);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new ApiError(400, 'La ruta de un archivo queda fuera de su carpeta permitida');
  }
  return target;
}

function collectMediaReferences(value, mediaById, mediaByUrl, references) {
  if (typeof value === 'string') {
    if (mediaById.has(value)) references.add(value);
    if (mediaByUrl.has(value)) references.add(mediaByUrl.get(value));
    try {
      const pathname = new URL(value, 'http://servicms.local').pathname;
      if (mediaByUrl.has(pathname)) references.add(mediaByUrl.get(pathname));
    } catch {
      return;
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectMediaReferences(item, mediaById, mediaByUrl, references);
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) {
      collectMediaReferences(item, mediaById, mediaByUrl, references);
    }
  }
}

export async function buildSiteManifest(kind = 'backup') {
  const coverMediaColumn = await query(
    `SELECT EXISTS (
       SELECT 1
         FROM pg_attribute
        WHERE attrelid = to_regclass('pages')
          AND attname = $1
          AND NOT attisdropped
     ) AS exists`,
    ['cover_media_id']
  );
  const coverMediaSelect = coverMediaColumn.rows[0].exists
    ? 'cover_media_id'
    : 'NULL::uuid';
  const [
    pagesResult,
    categoriesResult,
    pageCategoriesResult,
    formsResult,
    menusResult,
    landingResult,
    settingsResult,
    mediaResult,
  ] = await Promise.all([
    query(`SELECT id, title, slug, excerpt, ${coverMediaSelect} AS cover_media_id,
                  status, template, blocks, settings, seo, published_at, version,
                  created_at, updated_at FROM pages ORDER BY created_at`),
    query(`SELECT id, title, slug, description, featured_media_id, is_default, sort_order,
                  created_at, updated_at FROM categories ORDER BY sort_order, title`),
    query('SELECT page_id, category_id FROM page_categories ORDER BY page_id, category_id'),
    query(`SELECT id, name, slug, description, fields, settings, is_active, created_at, updated_at
             FROM forms ORDER BY created_at`),
    query(`SELECT id, name, location, items, settings, is_active, created_at, updated_at
             FROM menus ORDER BY location, name`),
    query(`SELECT id, name, is_active, menu_id, sections, settings, created_at, updated_at
             FROM landing_layout ORDER BY name`),
    query('SELECT key, value FROM site_settings ORDER BY key'),
    query(`SELECT id, original_name, storage_path, public_url, thumbnail_path, thumbnail_url,
                  mime_type, extension, size_bytes, width, height, duration_sec, alt_text,
                  title, folder, created_at FROM media ORDER BY created_at`),
  ]);

  const content = {
    pages: pagesResult.rows,
    categories: categoriesResult.rows,
    pageCategories: pageCategoriesResult.rows,
    forms: formsResult.rows,
    menus: menusResult.rows,
    landingLayouts: landingResult.rows,
    siteSettings: settingsResult.rows,
  };
  const mediaById = new Map(mediaResult.rows.map((item) => [item.id, item]));
  const mediaByUrl = new Map();
  for (const item of mediaResult.rows) {
    if (item.public_url) {
      mediaByUrl.set(item.public_url, item.id);
      try {
        mediaByUrl.set(new URL(item.public_url, 'http://servicms.local').pathname, item.id);
      } catch {
        // A media URL that is not parseable remains available through its media ID.
      }
    }
    if (item.thumbnail_url) mediaByUrl.set(item.thumbnail_url, item.id);
  }
  const referencedMediaIds = new Set();
  collectMediaReferences(content, mediaById, mediaByUrl, referencedMediaIds);
  const media = mediaResult.rows
    .filter((item) => referencedMediaIds.has(item.id))
    .map(({ uploaded_by, ...item }) => item);

  const mediaFiles = [];
  for (const item of media) {
    for (const relativePath of [item.storage_path, item.thumbnail_path].filter(Boolean)) {
      const absolutePath = pathUnder(config.media.root, relativePath);
      const stat = await fsPromises.stat(absolutePath).catch((error) => {
        if (error.code === 'ENOENT') {
          throw new ApiError(500, `Falta un archivo multimedia requerido para el respaldo: ${path.basename(relativePath)}`);
        }
        throw error;
      });
      if (!stat.isFile()) throw new ApiError(500, 'Un archivo multimedia del respaldo no es un archivo regular');
      mediaFiles.push({ archivePath: `media/${relativePath}`, absolutePath });
    }
  }

  return {
    manifest: {
      format: ARCHIVE_FORMAT,
      version: ARCHIVE_VERSION,
      kind,
      exportedAt: new Date().toISOString(),
      content,
      media,
    },
    mediaFiles,
  };
}

export async function writeSiteArchive(response, manifest, mediaFiles, filename) {
  const manifestBuffer = Buffer.from(JSON.stringify(manifest, null, 2));
  if (manifestBuffer.length > MAX_MANIFEST_BYTES) {
    throw new ApiError(413, 'El manifiesto del respaldo supera el tamaño máximo permitido');
  }
  let expandedBytes = manifestBuffer.length;
  for (const file of mediaFiles) {
    const stat = await fsPromises.stat(file.absolutePath);
    if (!stat.isFile()) throw new ApiError(500, 'Un archivo multimedia del respaldo no es un archivo regular');
    if (stat.size > config.media.maxUploadBytes) {
      throw new ApiError(413, 'Un archivo multimedia supera el límite de carga de esta instalación');
    }
    expandedBytes += stat.size;
    if (expandedBytes > config.backup.maxExpandedBytes) {
      throw new ApiError(413, 'El respaldo supera el tamaño máximo descomprimido permitido');
    }
  }

  const archive = new yazl.ZipFile();
  response.setHeader('Content-Type', 'application/zip');
  response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const completion = pipeline(archive.outputStream, response);
  try {
    archive.addBuffer(manifestBuffer, ARCHIVE_MANIFEST_PATH);
    for (const file of mediaFiles) {
      archive.addFile(file.absolutePath, file.archivePath);
    }
    archive.end();
    await completion;
  } catch (error) {
    response.destroy(error);
    throw error;
  }
}

async function writeEntryToDisk(entry, targetPath, limitState) {
  let entryBytes = 0;
  const limiter = new Transform({
    transform(chunk, _encoding, callback) {
      entryBytes += chunk.length;
      limitState.expandedBytes += chunk.length;
      if (entryBytes > config.media.maxUploadBytes || limitState.expandedBytes > config.backup.maxExpandedBytes) {
        callback(new ApiError(413, 'El contenido descomprimido del ZIP supera el límite permitido'));
        return;
      }
      callback(null, chunk);
    },
  });
  await fsPromises.mkdir(path.dirname(targetPath), { recursive: true });
  await pipeline(entry.stream(), limiter, fs.createWriteStream(targetPath, { flags: 'wx' }));
  return entryBytes;
}

async function readManifestEntry(entry, limitState) {
  let entryBytes = 0;
  const chunks = [];
  const collector = new Writable({
    write(chunk, _encoding, callback) {
      entryBytes += chunk.length;
      limitState.expandedBytes += chunk.length;
      if (entryBytes > MAX_MANIFEST_BYTES) {
        callback(new ApiError(413, 'El manifiesto del ZIP supera el tamaño máximo permitido'));
        return;
      }
      if (limitState.expandedBytes > config.backup.maxExpandedBytes) {
        callback(new ApiError(413, 'El ZIP supera el tamaño descomprimido máximo permitido'));
        return;
      }
      chunks.push(Buffer.from(chunk));
      callback();
    },
  });
  await pipeline(entry.stream(), collector);
  return Buffer.concat(chunks);
}

function assertUnique(values, label) {
  if (new Set(values).size !== values.length) throw new ApiError(400, `El ZIP contiene ${label} duplicados`);
}

function validateManifestReferences(manifest) {
  const { content, media } = manifest;
  assertUnique(content.pages.map((item) => item.id), 'identificadores de página');
  assertUnique(content.categories.map((item) => item.id), 'identificadores de categoría');
  assertUnique(content.forms.map((item) => item.id), 'identificadores de formulario');
  assertUnique(content.menus.map((item) => item.id), 'identificadores de menú');
  assertUnique(media.map((item) => item.id), 'identificadores de medios');
  assertUnique(media.map((item) => item.storage_path), 'rutas de archivo');
  if (content.categories.filter((item) => item.is_default).length > 1) {
    throw new ApiError(400, 'El ZIP contiene más de una categoría predeterminada');
  }

  const pageIds = new Set(content.pages.map((item) => item.id));
  const categoryIds = new Set(content.categories.map((item) => item.id));
  const mediaIds = new Set(media.map((item) => item.id));
  for (const relation of content.pageCategories) {
    if (!pageIds.has(relation.page_id) || !categoryIds.has(relation.category_id)) {
      throw new ApiError(400, 'El ZIP contiene una relación de página y categoría incompleta');
    }
  }
  for (const item of content.pages) {
    if (item.cover_media_id && !mediaIds.has(item.cover_media_id)) {
      throw new ApiError(400, 'El ZIP no incluye todos los medios de las páginas');
    }
  }
  for (const item of content.categories) {
    if (item.featured_media_id && !mediaIds.has(item.featured_media_id)) {
      throw new ApiError(400, 'El ZIP no incluye todos los medios de las categorías');
    }
  }
  for (const item of media) {
    assertSafeRelativePath(item.storage_path);
    if (item.thumbnail_path) assertSafeRelativePath(item.thumbnail_path);
    if (!config.media.allowedTypes.includes(item.mime_type)) {
      throw new ApiError(400, `El tipo multimedia "${item.mime_type}" no está permitido en esta instalación`);
    }
  }
}

export async function stageSiteArchive(archivePath) {
  const archiveStat = await fsPromises.stat(archivePath);
  if (archiveStat.size > config.backup.maxUploadBytes) {
    throw new ApiError(413, 'El ZIP supera el tamaño máximo permitido');
  }
  const header = Buffer.alloc(4);
  const handle = await fsPromises.open(archivePath, 'r');
  try {
    await handle.read(header, 0, header.length, 0);
  } finally {
    await handle.close();
  }
  if (header[0] !== 0x50 || header[1] !== 0x4b) {
    throw new ApiError(415, 'El archivo no parece ser un ZIP válido');
  }

  const stagingDirectory = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'servicms-import-'));
  try {
    const directory = await unzipper.Open.file(archivePath);
    if (directory.files.length > MAX_ARCHIVE_ENTRIES) {
      throw new ApiError(413, 'El ZIP contiene demasiados archivos');
    }

    let manifestBuffer = null;
    const stagedFiles = new Map();
    const limitState = { expandedBytes: 0 };
    for (const entry of directory.files) {
      const entryName = entry.path;
      if (entry.type === 'Directory') {
        if (entryName !== 'media/') assertSafeRelativePath(entryName.replace(/\/$/, ''));
        continue;
      }
      if (entryName === ARCHIVE_MANIFEST_PATH) {
        if (manifestBuffer) throw new ApiError(400, 'El ZIP contiene más de un manifiesto');
        manifestBuffer = await readManifestEntry(entry, limitState);
        continue;
      }
      if (!entryName.startsWith('media/')) {
        throw new ApiError(400, `El ZIP contiene una ruta no permitida: ${entryName}`);
      }
      const relativePath = entryName.slice('media/'.length);
      const targetPath = pathUnder(stagingDirectory, relativePath);
      if (stagedFiles.has(entryName)) throw new ApiError(400, 'El ZIP contiene rutas multimedia duplicadas');
      await writeEntryToDisk(entry, targetPath, limitState);
      stagedFiles.set(entryName, targetPath);
    }

    if (!manifestBuffer) throw new ApiError(400, 'El ZIP no contiene manifest.json');
    let parsed;
    try {
      parsed = JSON.parse(manifestBuffer.toString('utf8'));
    } catch {
      throw new ApiError(400, 'El manifiesto del ZIP no contiene JSON válido');
    }
    const manifest = manifestSchema.parse(parsed);
    validateManifestReferences(manifest);

    const expectedFiles = new Set();
    for (const item of manifest.media) {
      expectedFiles.add(`media/${item.storage_path}`);
      if (item.thumbnail_path) expectedFiles.add(`media/${item.thumbnail_path}`);
    }
    if (
      stagedFiles.size !== expectedFiles.size ||
      [...stagedFiles.keys()].some((entryName) => !expectedFiles.has(entryName))
    ) {
      throw new ApiError(400, 'Los archivos del ZIP no coinciden con el manifiesto');
    }

    for (const item of manifest.media) {
      const mainPath = stagedFiles.get(`media/${item.storage_path}`);
      const stat = await fsPromises.stat(mainPath);
      if (stat.size !== Number(item.size_bytes)) {
        throw new ApiError(400, `El tamaño de "${item.original_name}" no coincide con el manifiesto`);
      }
      await validateUploadedFile({ path: mainPath, mimetype: item.mime_type, size: stat.size });
      if (item.thumbnail_path) {
        const thumbnailPath = stagedFiles.get(`media/${item.thumbnail_path}`);
        const thumbnailStat = await fsPromises.stat(thumbnailPath);
        await validateUploadedFile({ path: thumbnailPath, mimetype: 'image/webp', size: thumbnailStat.size });
      }
    }

    return { manifest, stagingDirectory, stagedFiles };
  } catch (error) {
    await fsPromises.rm(stagingDirectory, { recursive: true, force: true });
    if (error instanceof z.ZodError) throw new ApiError(400, 'La estructura del ZIP no es compatible con ServiCMS');
    throw error;
  }
}

function mapMediaUrls(value, urlMap, pathMap) {
  if (typeof value === 'string') {
    if (urlMap.has(value)) return urlMap.get(value);
    try {
      const url = new URL(value, 'http://servicms.local');
      if (pathMap.has(url.pathname)) return pathMap.get(url.pathname);
    } catch {
      return value;
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => mapMediaUrls(item, urlMap, pathMap));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, mapMediaUrls(item, urlMap, pathMap)])
    );
  }
  return value;
}

function newMediaLocation(media) {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const directory = `imports/${now.getFullYear()}/${month}`;
  const id = crypto.randomUUID();
  const extension = /^\.[a-z\d]{1,10}$/i.test(media.extension) ? media.extension : '';
  return {
    storage_path: `${directory}/${id}${extension}`,
    thumbnail_path: media.thumbnail_path ? `thumbs/${directory}/${id}.webp` : null,
  };
}

async function removeMediaFiles(mediaRows) {
  const warnings = [];
  for (const row of mediaRows) {
    for (const relativePath of [row.storage_path, row.thumbnail_path].filter(Boolean)) {
      let absolutePath;
      try {
        absolutePath = pathUnder(config.media.root, relativePath);
        await fsPromises.unlink(absolutePath);
      } catch (error) {
        if (error.code !== 'ENOENT') warnings.push(`No se pudo borrar un archivo multimedia: ${path.basename(relativePath)}`);
      }
    }
  }
  return warnings;
}

function normalizeImportedContent(manifest, urlMap, pathMap) {
  const content = mapMediaUrls(manifest.content, urlMap, pathMap);
  const pages = content.pages.map((page) => ({
    ...page,
    blocks: sanitizeBlocks(page.blocks),
  }));
  const forms = content.forms.map((form) => ({
    ...form,
    fields: normalizeFields(form.fields),
    settings: normalizeFormSettings(form.settings),
  }));
  const menus = content.menus.map((menu) => ({
    ...menu,
    items: normalizeItems(menu.items),
    settings: normalizeMenuSettings(menu.settings),
  }));
  const landingLayouts = content.landingLayouts.map((layout) => ({
    ...layout,
    sections: normalizeSections(layout.sections),
    settings: normalizeLayoutSettings(layout.settings),
    menu_id: layout.menu_id && content.menus.some((menu) => menu.id === layout.menu_id)
      ? layout.menu_id
      : null,
  }));
  const siteSettings = content.siteSettings.map((setting) => {
    if (setting.key !== 'footer_design' || !setting.value || typeof setting.value !== 'object') {
      return setting;
    }
    return {
      ...setting,
      value: {
        ...setting.value,
        html: sanitizeRichText(setting.value.html ?? ''),
        blocks: sanitizeBlocks(setting.value.blocks ?? []),
      },
    };
  });
  return { ...content, pages, forms, menus, landingLayouts, siteSettings };
}

export async function replaceSiteContent(stagedArchive) {
  const { manifest, stagingDirectory, stagedFiles } = stagedArchive;
  const urlMap = new Map();
  const pathMap = new Map();
  const importedMedia = manifest.media.map((item) => {
    const location = newMediaLocation(item);
    const publicUrl = `${config.media.urlPrefix}/${location.storage_path}`;
    const thumbnailUrl = location.thumbnail_path
      ? `${config.media.urlPrefix}/${location.thumbnail_path}`
      : null;
    if (item.public_url) {
      urlMap.set(item.public_url, publicUrl);
      try {
        pathMap.set(new URL(item.public_url, 'http://servicms.local').pathname, publicUrl);
      } catch {
        // Media IDs still preserve references when an older archive has a custom URL.
      }
    }
    if (item.thumbnail_url && thumbnailUrl) {
      urlMap.set(item.thumbnail_url, thumbnailUrl);
      try {
        pathMap.set(new URL(item.thumbnail_url, 'http://servicms.local').pathname, thumbnailUrl);
      } catch {
        // See the public URL handling above.
      }
    }
    return { ...item, ...location, public_url: publicUrl, thumbnail_url: thumbnailUrl };
  });
  const content = normalizeImportedContent(manifest, urlMap, pathMap);

  const addedFiles = [];
  try {
    for (const item of manifest.media) {
      const imported = importedMedia.find((media) => media.id === item.id);
      for (const [sourceRelative, targetRelative] of [
        [item.storage_path, imported.storage_path],
        [item.thumbnail_path, imported.thumbnail_path],
      ]) {
        if (!sourceRelative || !targetRelative) continue;
        const targetPath = pathUnder(config.media.root, targetRelative);
        await fsPromises.mkdir(path.dirname(targetPath), { recursive: true });
        await fsPromises.copyFile(
          stagedFiles.get(`media/${sourceRelative}`),
          targetPath,
          fs.constants.COPYFILE_EXCL
        );
        addedFiles.push(targetPath);
      }
    }

    const oldMedia = await withTransaction(async (client) => {
      const oldMediaRows = (await client.query('SELECT * FROM media FOR UPDATE')).rows;
      await client.query('DELETE FROM form_submissions');
      await client.query('DELETE FROM page_categories');
      await client.query('DELETE FROM landing_layout');
      await client.query('DELETE FROM forms');
      await client.query('DELETE FROM pages');
      await client.query('DELETE FROM categories');
      await client.query('DELETE FROM menus');
      await client.query('DELETE FROM media');
      await client.query('DELETE FROM site_settings');
      await client.query('DELETE FROM user_permissions');
      await client.query('DELETE FROM user_access');

      for (const item of importedMedia) {
        await client.query(
          `INSERT INTO media (
             id, original_name, disk_name, storage_path, public_url, thumbnail_path,
             thumbnail_url, mime_type, extension, size_bytes, width, height, duration_sec,
             alt_text, title, folder, uploaded_by, created_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NULL,$17)`,
          [
            item.id,
            item.original_name,
            path.basename(item.storage_path),
            item.storage_path,
            item.public_url,
            item.thumbnail_path,
            item.thumbnail_url,
            item.mime_type,
            item.extension,
            String(item.size_bytes),
            item.width,
            item.height,
            item.duration_sec,
            item.alt_text,
            item.title,
            item.folder,
            item.created_at,
          ]
        );
      }
      for (const item of content.categories) {
        await client.query(
          `INSERT INTO categories (
             id, title, slug, description, featured_media_id, is_default, sort_order, created_at, updated_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [item.id, item.title, item.slug, item.description, item.featured_media_id, item.is_default, item.sort_order, item.created_at, item.updated_at]
        );
      }
      for (const item of content.pages) {
        await client.query(
          `INSERT INTO pages (
             id, title, slug, excerpt, cover_media_id, status, template, blocks, settings, seo,
             published_at, version, created_at, updated_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
          [
            item.id,
            item.title,
            item.slug,
            item.excerpt,
            item.cover_media_id,
            item.status,
            item.template,
            JSON.stringify(item.blocks),
            JSON.stringify(item.settings),
            JSON.stringify(item.seo),
            item.published_at,
            item.version,
            item.created_at,
            item.updated_at,
          ]
        );
      }
      for (const item of content.pageCategories) {
        await client.query(
          'INSERT INTO page_categories (page_id, category_id) VALUES ($1,$2)',
          [item.page_id, item.category_id]
        );
      }
      for (const item of content.forms) {
        await client.query(
          `INSERT INTO forms (id, name, slug, description, fields, settings, is_active, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [item.id, item.name, item.slug, item.description, JSON.stringify(item.fields), JSON.stringify(item.settings), item.is_active, item.created_at, item.updated_at]
        );
      }
      for (const item of content.menus) {
        await client.query(
          `INSERT INTO menus (id, name, location, items, settings, is_active, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [item.id, item.name, item.location, JSON.stringify(item.items), JSON.stringify(item.settings), item.is_active, item.created_at, item.updated_at]
        );
      }
      for (const item of content.landingLayouts) {
        await client.query(
          `INSERT INTO landing_layout (id, name, is_active, menu_id, sections, settings, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [item.id, item.name, item.is_active, item.menu_id, JSON.stringify(item.sections), JSON.stringify(item.settings), item.created_at, item.updated_at]
        );
      }
      for (const item of content.siteSettings) {
        await client.query(
          'INSERT INTO site_settings (key, value) VALUES ($1,$2)',
          [item.key, JSON.stringify(item.value)]
        );
      }
      return oldMediaRows;
    });

    const cleanupWarnings = await removeMediaFiles(oldMedia);
    return { imported: true, cleanupWarnings };
  } catch (error) {
    for (const filePath of addedFiles) {
      await fsPromises.unlink(filePath).catch(() => {});
    }
    throw error;
  }
}

export async function clearSiteContent() {
  const oldMedia = await withTransaction(async (client) => {
    const mediaRows = (await client.query('SELECT * FROM media FOR UPDATE')).rows;
    await client.query('DELETE FROM form_submissions');
    await client.query('DELETE FROM page_categories');
    await client.query('DELETE FROM landing_layout');
    await client.query('DELETE FROM forms');
    await client.query('DELETE FROM pages');
    await client.query('DELETE FROM categories');
    await client.query('DELETE FROM menus');
    await client.query('DELETE FROM media');
    await client.query('DELETE FROM site_settings');
    await client.query('DELETE FROM user_permissions');
    await client.query('DELETE FROM user_access');
    return mediaRows;
  });
  const cleanupWarnings = await removeMediaFiles(oldMedia);
  return { cleared: true, cleanupWarnings };
}

export async function createExampleTemplate() {
  const templatePath = path.join(ROOT_DIR, 'templates', 'starter', 'manifest.json');
  let manifest;
  try {
    manifest = JSON.parse(await fsPromises.readFile(templatePath, 'utf8'));
  } catch (error) {
    throw new ApiError(500, `No se pudo leer la plantilla de ejemplo: ${error.message}`);
  }
  const parsed = manifestSchema.parse(manifest);
  return { manifest: parsed, mediaFiles: [] };
}

export async function removeStagingDirectory(directory) {
  await fsPromises.rm(directory, { recursive: true, force: true });
}
