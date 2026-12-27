import type { AuditRecord } from '../domain/audit-record';

export function toAuditSummary(record: AuditRecord) {
  return {
    id: record.id.value,
    protocols: record.request.protocols,
    ...toOutcome(record),
  };
}

export function toAuditDetail(record: AuditRecord) {
  return {
    id: record.id.value,
    request: record.request,
    originalRequest: record.originalRequest,
    ...toOutcome(record),
  };
}

function toOutcome({ outcome: { result, error }, createdAt }: AuditRecord) {
  return {
    result,
    createdAt: createdAt.toISOString(),
    ...(error && { error }),
  };
}
