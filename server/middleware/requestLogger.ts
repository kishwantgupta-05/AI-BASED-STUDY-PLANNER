import pino from 'pino';
import pinoHttp from 'pino-http';
import type { Request, Response } from 'express';
import { getEnv, isProduction, isTestEnv } from '../config/env.ts';

export const logger = pino({
  level: isTestEnv() ? 'silent' : getEnv('LOG_LEVEL', isProduction() ? 'info' : 'debug'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["svix-signature"]',
      'res.headers["set-cookie"]',
      '*.password',
      '*.token',
      '*.apiKey',
      '*.secretKey',
    ],
    censor: '[REDACTED]',
  },
});

export const requestLogger = pinoHttp({
  logger,
  autoLogging: {
    ignore: (req) => req.url === '/api/health' || req.url?.startsWith('/src/') || false,
  },
  customLogLevel: (_req: Request, res: Response, err?: Error) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  serializers: {
    req(req: Request) {
      return {
        method: req.method,
        url: req.url,
        remoteAddress: req.ip,
      };
    },
    res(res: Response) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});
