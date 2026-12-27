import { type ErrorRequestHandler, Router } from 'express';
import type { DeleteAuditRecord } from '../application/delete-audit-record';
import type { GetAuditRecord } from '../application/get-audit-record';
import type { ListAuditRecords } from '../application/list-audit-records';
import { AuditRecordNotFoundError } from '../domain/errors';
import { toAuditDetail, toAuditSummary } from './audit-response';
import { parseListAuditQuery } from './list-audit-query';

export interface AuditUseCases {
  listAuditRecords: ListAuditRecords;
  getAuditRecord: GetAuditRecord;
  deleteAuditRecord: DeleteAuditRecord;
}

export function createAuditRouter(useCases: AuditUseCases): Router {
  const router = Router();

  router.get('/audit', async (req, res) => {
    const { limit } = parseListAuditQuery(req.query);
    const records = await useCases.listAuditRecords.execute(limit);
    res.json(records.map(toAuditSummary));
  });

  router.get('/audit/:id', async (req, res) => {
    const record = await useCases.getAuditRecord.execute(req.params.id);
    res.json(toAuditDetail(record));
  });

  router.delete('/audit/:id', async (req, res) => {
    await useCases.deleteAuditRecord.execute(req.params.id);
    res.sendStatus(204);
  });

  router.use(undecodableIdAsNotFound);

  return router;
}

// Express fails to decode ids such as %zz before reaching the controllers.
const undecodableIdAsNotFound: ErrorRequestHandler = (
  err,
  _req,
  _res,
  next,
) => {
  next(err instanceof URIError ? new AuditRecordNotFoundError() : err);
};
