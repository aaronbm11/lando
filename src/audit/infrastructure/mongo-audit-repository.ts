import type { Collection, Db } from 'mongodb';
import type { AuditId } from '../domain/audit-id';
import type { AuditRecord } from '../domain/audit-record';
import type { AuditRepository } from '../domain/audit-repository';
import { type AuditDocument, toDocument, toRecord } from './audit-document';
import { withTimeout } from './with-timeout';

const COLLECTION = 'audit_records';
const OPERATION_TIMEOUT_MS = 5000;

export class MongoAuditRepository implements AuditRepository {
  private readonly collection: Collection<AuditDocument>;

  constructor(db: Db) {
    this.collection = db.collection<AuditDocument>(COLLECTION);
  }

  async save(record: AuditRecord): Promise<void> {
    await withTimeout(
      this.collection.insertOne(toDocument(record)),
      OPERATION_TIMEOUT_MS,
    );
  }

  async findLatest(limit: number): Promise<AuditRecord[]> {
    const documents = await withTimeout(
      this.collection
        .find()
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .toArray(),
      OPERATION_TIMEOUT_MS,
    );
    return documents.map(toRecord);
  }

  async findById(id: AuditId): Promise<AuditRecord | undefined> {
    const document = await withTimeout(
      this.collection.findOne({ _id: id.value }),
      OPERATION_TIMEOUT_MS,
    );
    return document ? toRecord(document) : undefined;
  }

  async delete(id: AuditId): Promise<boolean> {
    const { deletedCount } = await withTimeout(
      this.collection.deleteOne({ _id: id.value }),
      OPERATION_TIMEOUT_MS,
    );
    return deletedCount === 1;
  }
}
