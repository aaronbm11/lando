import type { AuditId } from '../domain/audit-id';
import type { AuditRecord } from '../domain/audit-record';
import type { AuditRepository } from '../domain/audit-repository';

export class InMemoryAuditRepository implements AuditRepository {
  private readonly records = new Map<string, AuditRecord>();

  async save(record: AuditRecord): Promise<void> {
    this.records.set(record.id.value, record);
  }

  async findLatest(limit: number): Promise<AuditRecord[]> {
    return [...this.records.values()].sort(latestFirst).slice(0, limit);
  }

  async findById(id: AuditId): Promise<AuditRecord | undefined> {
    return this.records.get(id.value);
  }

  async delete(id: AuditId): Promise<boolean> {
    return this.records.delete(id.value);
  }
}

function latestFirst(a: AuditRecord, b: AuditRecord): number {
  return (
    b.createdAt.getTime() - a.createdAt.getTime() ||
    (a.id.value < b.id.value ? 1 : -1)
  );
}
