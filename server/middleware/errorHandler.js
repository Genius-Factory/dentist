const logger = require('../lib/logger');

function createHttpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

function notFound(req, res, next) {
  next(createHttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function publicStatus(error) {
  if (['42703', '42P01', 'ECONNREFUSED', 'ETIMEDOUT', 'EAI_AGAIN', 'ENOTFOUND', '57P03', '53300'].includes(error.code) || /^08/.test(error.code || '')) return 503;
  if (error.code === '23503') return 409;
  if (error.code === '23514' && /^(This service is unavailable|Transfer upcoming appointments)/.test(error.message)) return 409;
  if (error.type === 'entity.parse.failed') return 400;
  if (error.type === 'entity.too.large') return 413;
  if (error.code === '23505') return 409;
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 600) return error.status;
  if (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600) return error.statusCode;
  return 500;
}

function publicMessage(error, status) {
  if (['42703', '42P01'].includes(error.code)) return 'This feature needs attention from our team. Please contact support so we can help you continue.';
  if (status === 503) return 'We are having trouble connecting right now. Please try again in a few minutes.';
  if (error.code === '23503') return 'A selected record is no longer available or is still in use. Refresh the page, check your selections, and try again.';
  if (error.type === 'entity.parse.failed') return 'We could not read the information you sent. Please refresh the page and try again.';
  if (error.type === 'entity.too.large') return 'The information you sent is too large. Please use a smaller file and try again.';
  if (error.code === '23505') return 'A record with this value already exists';
  if (status < 500) return error.message || 'Request failed';
  return 'Something went wrong on our side. Please try again in a few minutes. If it keeps happening, contact support.';
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = publicStatus(error);
  const level = status >= 500 ? 'error' : 'warn';
  logger[level](error.message || 'Request failed', {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl?.startsWith('/api/contact') ? req.originalUrl.split('?')[0] : req.originalUrl,
    status,
    error,
  });

  res.status(status).json({
    error: publicMessage(error, status),
    requestId: req.id,
  });
}

module.exports = { createHttpError, errorHandler, notFound };
