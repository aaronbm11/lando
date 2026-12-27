import type { AuditId } from './audit-id';
import type { AuditRecord } from './audit-record';

export interface AuditRepository {
  save(record: AuditRecord): Promise<void>;
  // Most recent first. Records with the same date are sorted by descending id.
  findLatest(limit: number): Promise<AuditRecord[]>;
  findById(id: AuditId): Promise<AuditRecord | undefined>;
  // Returns whether the record existed.
  delete(id: AuditId): Promise<boolean>;
}
