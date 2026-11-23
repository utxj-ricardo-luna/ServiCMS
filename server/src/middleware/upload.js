import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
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

function safeExtension(originalName) {
  const extension = path.extname(originalName || '').toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(extension) ? extension : '';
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
    const extension = safeExtension(file.originalname) || MIME_EXTENSION[file.mimetype] || '.bin';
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
