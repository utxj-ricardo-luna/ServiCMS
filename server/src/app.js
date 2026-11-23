import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { config, ROOT_DIR } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();

  if (config.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          fontSrc: ["'self'", 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          frameSrc: ["'self'", 'https://www.youtube-nocookie.com'],
          connectSrc: ["'self'", ...config.corsOrigins],
          upgradeInsecureRequests: config.isProd ? [] : null,
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  if (config.nodeEnv !== 'test') {
    app.use(
      morgan(config.isProd ? 'combined' : 'dev', {
        skip: (req) => req.path.startsWith(config.media.urlPrefix),
      })
    );
  }

  // El volumen de medios se sirve directamente desde disco (soporta Range para vídeo).
  fs.mkdirSync(config.media.root, { recursive: true });
  app.use(
    config.media.urlPrefix,
    express.static(config.media.root, {
      index: false,
      dotfiles: 'deny',
      fallthrough: false,
      maxAge: '30d',
      immutable: true,
      setHeaders(res) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );

  app.use('/api', apiRoutes);

  // Cliente React compilado (mismo origen en producción).
  const clientDist = path.join(ROOT_DIR, 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        index: false,
        maxAge: '1y',
        immutable: true,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api') ||
        (config.media.urlPrefix && req.path.startsWith(config.media.urlPrefix))
      ) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
