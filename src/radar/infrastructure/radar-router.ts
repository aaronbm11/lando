import { Router } from 'express';
import { RequestValidationError } from '../../shared/infrastructure/http/request-validation-error';
import type { SelectTarget } from '../application/select-target';
import { parseRadarRequest } from './radar-request';

export function createRadarRouter(selectTarget: SelectTarget): Router {
  const router = Router();

  router.post('/radar', async (req, res) => {
    // express.json() skips other content types instead of rejecting them.
    if (!req.is('application/json')) {
      throw new RequestValidationError('Content-Type must be application/json');
    }

    const { x, y } = await selectTarget.execute({
      ...parseRadarRequest(req.body),
      originalRequest: req.body,
    });
    res.json({ x, y });
  });

  return router;
}
