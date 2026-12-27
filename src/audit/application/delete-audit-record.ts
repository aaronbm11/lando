import { AuditId } from '../domain/audit-id';
import type { AuditRepository } from '../domain/audit-repository';
import { AuditRecordNotFoundError } from '../domain/errors';

export class DeleteAuditRecord {
  constructor(private readonly repository: AuditRepository) {}

  async execute(id: string): Promise<void> {
    const deleted = await this.repository.delete(AuditId.parse(id));
    if (!deleted) {
      throw new AuditRecordNotFoundError();
    }
  }
}
