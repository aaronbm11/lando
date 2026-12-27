import type { Express } from 'express';
import { createApp } from './app';
import { DeleteAuditRecord } from './audit/application/delete-audit-record';
import { GetAuditRecord } from './audit/application/get-audit-record';
import { ListAuditRecords } from './audit/application/list-audit-records';
import type { AuditRepository } from './audit/domain/audit-repository';
import { createAuditRouter } from './audit/infrastructure/audit-router';
import { SelectTarget } from './radar/application/select-target';
import { ProtocolRegistry } from './radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from './radar/domain/protocols';
import { TargetSelector } from './radar/domain/target-selector';
import { createRadarRouter } from './radar/infrastructure/radar-router';

export function bootstrap(auditRepository: AuditRepository): Express {
  const selectTarget = new SelectTarget(
    new ProtocolRegistry(TARGETING_PROTOCOLS),
    new TargetSelector(),
    auditRepository,
  );
  const auditRouter = createAuditRouter({
    listAuditRecords: new ListAuditRecords(auditRepository),
    getAuditRecord: new GetAuditRecord(auditRepository),
    deleteAuditRecord: new DeleteAuditRecord(auditRepository),
  });

  return createApp({ routers: [createRadarRouter(selectTarget), auditRouter] });
}
