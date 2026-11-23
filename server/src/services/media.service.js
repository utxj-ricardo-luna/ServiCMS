import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config/env.js';
import { query } from '../db/pool.js';
import { decodeOriginalName } from '../middleware/upload.js';

const IMAGE_MIMES = new Set(config.media.allowedImageTypes);

function toPosix(value) {
  return value.split(path.sep).join('/');
}

export function mediaPublicUrl(relativePath) {
  return `${config.media.urlPrefix}/${relativePath}`;
}

/**
 * Procesa un archivo ya guardado por Multer: genera miniatura (si es imagen),
 * lo registra en PostgreSQL y devuelve la fila creada.
 */
export async function persistUpload(file, userId) {
  const relativePath = `${file.uploadRelDir}/${file.filename}`;
  const absolutePath = path.join(config.media.root, file.uploadRelDir, file.filename);
  const originalName = decodeOriginalName(file.originalname);
  const mimeType = file.mimetype;
  const extension = path.extname(file.filename).toLowerCase();

  let width = null;
  let height = null;
  let thumbnailPath = null;

  if (IMAGE_MIMES.has(mimeType)) {
    try {
      const metadata = await sharp(absolutePath).metadata();
      width = metadata.width ?? null;
      height = metadata.height ?? null;

      const thumbRelative = `thumbs/${file.uploadRelDir}/${path.parse(file.filename).name}.webp`;
      const thumbAbsolute = path.join(config.media.root, thumbRelative);

      await fs.mkdir(path.dirname(thumbAbsolute), { recursive: true });
      await sharp(absolutePath)
        .rotate()
        .resize({ width: config.media.thumbnailWidth, withoutEnlargement: true })
        .webp({ quality: config.media.thumbnailQuality })
        .toFile(thumbAbsolute);

      thumbnailPath = toPosix(thumbRelative);
    } catch (error) {
      // Un archivo dañado no debe impedir la subida; se sirve sin miniatura.
      console.warn('[media] No se pudo generar miniatura:', error.message);
    }
  }

  const { rows } = await query(
    `INSERT INTO media (
       original_name, disk_name, storage_path, public_url,
       thumbnail_path, thumbnail_url, mime_type, extension, size_bytes,
       width, height, alt_text, uploaded_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'',$12)
     RETURNING *`,
    [
      originalName,
      file.filename,
      toPosix(relativePath),
      mediaPublicUrl(toPosix(relativePath)),
      thumbnailPath,
      thumbnailPath ? mediaPublicUrl(thumbnailPath) : null,
      mimeType,
      extension,
      file.size,
      width,
      height,
      userId ?? null,
    ]
  );

  return rows[0];
}

/** Borra archivos físicos de una fila de media (sin tocar la BD). */
export async function removeMediaFiles(mediaRow) {
  const root = path.resolve(config.media.root);
  const targets = [mediaRow.storage_path, mediaRow.thumbnail_path].filter(Boolean);

  for (const relative of targets) {
    const absolute = path.resolve(root, relative);
    // Defensa contra path traversal si la BD estuviera comprometida.
    if (!absolute.startsWith(`${root}${path.sep}`)) continue;
    await fs.unlink(absolute).catch(() => {});
  }
}

/** Borra una fila y sus archivos. */
export async function deleteMediaById(id) {
  const { rows } = await query('DELETE FROM media WHERE id = $1 RETURNING *', [id]);
  const row = rows[0];
  if (!row) return null;
  await removeMediaFiles(row);
  return row;
}
