import type { AuditRecord } from '../domain/audit-record';
import type { AuditRepository } from '../domain/audit-repository';

export class ListAuditRecords {
  constructor(private readonly repository: AuditRepository) {}

  execute(limit: number): Promise<AuditRecord[]> {
    return this.repository.findLatest(limit);
  }
}
