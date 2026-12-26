import type { RequestHandler } from 'express';
import { sendError } from './error-response';

export const routeNotFound: RequestHandler = (_req, res) => {
  sendError(res, 404, 'ROUTE_NOT_FOUND', 'Route not found');
};
