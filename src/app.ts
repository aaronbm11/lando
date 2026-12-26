import express, { type Express, type Router } from 'express';
import { errorHandler } from './shared/infrastructure/http/error-handler';
import { routeNotFound } from './shared/infrastructure/http/route-not-found';

const BODY_LIMIT = '100kb';

export interface AppDependencies {
  routers: Router[];
}

export function createApp({ routers }: AppDependencies): Express {
  const app = express();

  app.use(express.json({ limit: BODY_LIMIT }));
  for (const router of routers) {
    app.use(router);
  }
  app.use(routeNotFound);
  app.use(errorHandler);

  return app;
}
