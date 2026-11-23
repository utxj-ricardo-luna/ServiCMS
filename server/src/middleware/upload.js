import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TextDecoder } from 'node:util';
import multer from 'multer';
import { fileTypeFromBuffer, fileTypeFromFile } from 'file-type';
import { config } from '../config/env.js';
import { ApiError } from '../utils/http.js';

const MIME_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'audio/mpeg': '.mp3',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/webm': '.weba',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogv',
  'video/quicktime': '.mov',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
};

const TEXT_MIMES = new Set(['text/plain', 'text/csv']);
const OPEN_XML_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);
const LEGACY_OFFICE_MIMES = new Set([
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
]);

const MIME_ALIASES = {
  'audio/wav': new Set(['audio/vnd.wave', 'audio/wave', 'audio/x-wav']),
};

async function isUtf8Text(file) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    if (file.buffer) {
      if (file.buffer.includes(0)) return false;
      decoder.decode(file.buffer);
      return true;
    }

    for await (const chunk of fs.createReadStream(file.path)) {
      if (chunk.includes(0)) return false;
      decoder.decode(chunk, { stream: true });
    }
    decoder.decode();
    return true;
  } catch (error) {
    if (error instanceof TypeError) return false;
    throw error;
  }
}

export async function validateUploadedFile(file) {
  if (!file.path && !file.buffer) {
    throw new ApiError(400, 'No se pudo validar el contenido del archivo');
  }

  if (TEXT_MIMES.has(file.mimetype)) {
    if (await isUtf8Text(file)) return;
    throw new ApiError(415, 'El contenido del archivo no coincide con su tipo declarado');
  }

  const detected = file.path
    ? await fileTypeFromFile(file.path)
    : await fileTypeFromBuffer(file.buffer);
  const matches =
    detected?.mime === file.mimetype ||
    (OPEN_XML_MIMES.has(file.mimetype) && detected?.mime === 'application/zip') ||
    (LEGACY_OFFICE_MIMES.has(file.mimetype) && detected?.mime === 'application/x-cfb') ||
    MIME_ALIASES[file.mimetype]?.has(detected?.mime);

  if (!matches) {
    throw new ApiError(415, 'El contenido del archivo no coincide con su tipo declarado');
  }
}

/** Corrige nombres UTF-8 que Multer/busboy entrega como latin1. */
export function decodeOriginalName(name = '') {
  const clean = String(name).slice(0, 255);
  if (!/[\u0080-\u00ff]/.test(clean)) return clean;
  const decoded = Buffer.from(clean, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? clean : decoded;
}

/* ── Biblioteca de medios (disco) ────────────────────────────────────────── */

const mediaStorage = multer.diskStorage({
  destination(req, file, cb) {
    const now = new Date();
    const relDir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    file.uploadRelDir = relDir;
    const absolute = path.join(config.media.root, relDir);
    try {
      fs.mkdirSync(absolute, { recursive: true });
      cb(null, absolute);
    } catch (error) {
      cb(new ApiError(500, 'No se pudo crear la carpeta de destino de medios'));
    }
  },
  filename(req, file, cb) {
    const extension = MIME_EXTENSION[file.mimetype] || '.bin';
    cb(null, `${crypto.randomUUID()}${extension}`);
  },
});

const mediaFileFilter = (req, file, cb) => {
  if (!config.media.allowedTypes.includes(file.mimetype)) {
    return cb(new ApiError(415, `Tipo de archivo no permitido: ${file.mimetype}`));
  }
  return cb(null, true);
};

export const uploadMedia = multer({
  storage: mediaStorage,
  limits: {
    fileSize: config.media.maxUploadBytes,
    files: config.media.maxFiles,
  },
  fileFilter: mediaFileFilter,
});

/* ── Adjuntos de formularios (memoria, para Nodemailer) ──────────────────── */

const formFileFilter = (req, file, cb) => {
  if (!config.forms.allowedTypes.includes(file.mimetype)) {
    return cb(new ApiError(415, `Adjunto no permitido: ${file.mimetype}`));
  }
  return cb(null, true);
};

export const uploadFormFiles = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.forms.maxFileBytes,
    files: config.forms.maxFiles,
  },
  fileFilter: formFileFilter,
});
