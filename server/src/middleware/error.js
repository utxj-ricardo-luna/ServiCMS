import multer from 'multer';
import { ApiError } from '../utils/http.js';

export function notFound(req, res, next) {
  next(new ApiError(404, `Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.status ?? 500;
  let message = err.message || 'Error interno del servidor';
  let details = err.details;

  if (err instanceof multer.MulterError) {
    status = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      status = 413;
      message = 'El archivo excede el tamaño máximo permitido';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Demasiados archivos en una sola subida';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = `Campo de archivo inesperado: ${err.field}`;
    } else {
      message = `Error de subida: ${err.code}`;
    }
  }

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'JSON inválido en el cuerpo de la petición';
  }

  if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Cuerpo de petición demasiado grande';
  }

  // Errores de PostgreSQL
  if (err.code === '23505') {
    status = 409;
    message = 'Ya existe un registro con ese valor único';
  } else if (err.code === '23503') {
    status = 409;
    message = 'El registro está referenciado por otros datos';
  } else if (err.code === '22P02') {
    status = 400;
    message = 'Identificador o formato inválido';
  } else if (err.code === '23514') {
    status = 400;
    message = 'Los datos no cumplen una restricción de la base de datos';
  }

  if (status >= 500) {
    console.error('[api]', err);
  }

  if (!res.getHeader('Content-Type')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }

  res.status(status).json({
    error: {
      message,
      ...(details ? { details } : {}),
    },
  });
}
