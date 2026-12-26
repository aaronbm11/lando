import type { Express } from 'express';
import { createApp } from './app';

export function bootstrap(): Express {
  return createApp({ routers: [] });
}
