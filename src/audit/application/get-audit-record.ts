import { AuditId } from '../domain/audit-id';
import type { AuditRecord } from '../domain/audit-record';
import type { AuditRepository } from '../domain/audit-repository';
import { AuditRecordNotFoundError } from '../domain/errors';

export class GetAuditRecord {
  constructor(private readonly repository: AuditRepository) {}

  async execute(id: string): Promise<AuditRecord> {
    const record = await this.repository.findById(AuditId.parse(id));
    if (!record) {
      throw new AuditRecordNotFoundError();
    }
    return record;
  }
}
