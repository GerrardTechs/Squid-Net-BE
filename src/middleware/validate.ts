import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/**
 * body -> req.body; params hanya divalidasi; query -> res.locals.query
 * (req.query di Express 5 adalah getter). Error Zod ditangani errorHandler.
 */
export const validate =
  (schema: ZodType, source: 'body' | 'query' | 'params' = 'body'): RequestHandler =>
  (req, res, next) => {
    const data = schema.parse(req[source] ?? {});
    if (source === 'body') req.body = data;
    if (source === 'query') res.locals.query = data;
    next();
  };
