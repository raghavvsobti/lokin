import type { Response } from 'express';

export function fail(res: Response, status: number, error: string, message: string, extra: object = {}) {
  return res.status(status).json({ error, message, ...extra });
}
