import { AuditId } from '../domain/audit-id';
import {
  type AuditedRequest,
  type AuditOutcome,
  AuditRecord,
} from '../domain/audit-record';

export type AuditDocument = AuditOutcome & {
  _id: string;
  createdAt: Date;
  request: AuditedRequest;
  // JSON text: MongoDB rejects some valid JSON, such as keys with \u0000.
  originalRequest: string;
};

export function toDocument(record: AuditRecord): AuditDocument {
  return {
    _id: record.id.value,
    createdAt: record.createdAt,
    request: record.request,
    originalRequest: JSON.stringify(record.originalRequest),
    ...record.outcome,
  };
}

export function toRecord(document: AuditDocument): AuditRecord {
  const { _id, createdAt, request, originalRequest, ...outcome } = document;
  return new AuditRecord(AuditId.parse(_id), createdAt, {
    request,
    originalRequest: JSON.parse(originalRequest),
    outcome,
  });
}
