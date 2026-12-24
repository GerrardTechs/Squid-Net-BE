import type { RequestHandler } from 'express';

function clean(value: unknown, depth = 0): unknown {
  if (depth > 10) return undefined;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([k]) => !k.startsWith('$') && !k.includes('.'))
      .map(([k, v]) => [k, clean(v, depth + 1)]),
  );
}

/** Buang key berawalan `$` atau mengandung `.` (NoSQL injection). */
export const sanitize: RequestHandler = (req, _res, next) => {
  if (req.body !== undefined) req.body = clean(req.body);
  Object.defineProperty(req, 'query', { value: clean(req.query), configurable: true, enumerable: true });
  next();
};
