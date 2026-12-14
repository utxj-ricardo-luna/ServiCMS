import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import multer from 'multer';
import { Router } from 'express';
import { config } from '../config/env.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { parseSchema } from '../utils/validate.js';
import {
  buildSiteManifest,
  clearSiteContent,
  createExampleTemplate,
  removeStagingDirectory,
  replaceSiteContent,
  stageSiteArchive,
  writeSiteArchive,
} from '../services/site-archive.service.js';
import { z } from 'zod';

const router = Router();
router.use(authenticate, requireRole('admin'));

const uploadArchive = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (_req, _file, callback) => callback(null, `servicms-${crypto.randomUUID()}.zip`),
  }),
  limits: { fileSize: config.backup.maxUploadBytes, files: 1 },
});

router.get(
  '/backup',
  asyncHandler(async (_req, res) => {
    const { manifest, mediaFiles } = await buildSiteManifest('backup');
    await writeSiteArchive(res, manifest, mediaFiles, `servicms-backup-${new Date().toISOString().slice(0, 10)}.zip`);
  })
);

router.get(
  '/example-template',
  asyncHandler(async (_req, res) => {
    const { manifest, mediaFiles } = await createExampleTemplate();
    await writeSiteArchive(res, manifest, mediaFiles, 'servicms-starter-template.zip');
  })
);

router.post(
  '/import',
  uploadArchive.single('archive'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, 'Selecciona un archivo ZIP');
    parseSchema(z.object({ confirmation: z.literal('REPLACE_NODEPRESS_SITE') }), req.body);

    let stagedArchive;
    try {
      stagedArchive = await stageSiteArchive(req.file.path);
      const result = await replaceSiteContent(stagedArchive);
      res.json({
        data: {
          ok: true,
          message: 'Sitio importado. Las cuentas de usuario se conservaron.',
          warnings: result.cleanupWarnings,
        },
      });
    } finally {
      if (stagedArchive?.stagingDirectory) {
        await removeStagingDirectory(stagedArchive.stagingDirectory);
      }
      await fs.unlink(req.file.path).catch((error) => {
        if (error.code !== 'ENOENT') console.error('[site-admin] No se pudo borrar el ZIP temporal:', error.message);
      });
    }
  })
);

router.post(
  '/reset',
  asyncHandler(async (req, res) => {
    parseSchema(z.object({ confirmation: z.literal('CLEAR_NODEPRESS_SITE') }), req.body);
    const result = await clearSiteContent();
    res.json({
      data: {
        ok: true,
        message: 'El contenido del sitio se eliminó. Las cuentas de usuario se conservaron.',
        warnings: result.cleanupWarnings,
      },
    });
  })
);

export default router;
