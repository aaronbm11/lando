import { AuditId } from '../../src/audit/domain/audit-id';
import {
  type AuditedCalculation,
  AuditRecord,
} from '../../src/audit/domain/audit-record';

export const ID_1 = '11111111-1111-4111-8111-111111111111';
export const ID_2 = '22222222-2222-4222-8222-222222222222';
export const ID_3 = '33333333-3333-4333-8333-333333333333';

export const WITH_TARGET: AuditedCalculation = {
  request: {
    protocols: ['avoid-mech'],
    scan: [
      {
        coordinates: { x: 0, y: 40 },
        enemies: { type: 'soldier', number: 10 },
        allies: 0,
      },
    ],
  },
  originalRequest: {
    protocols: 'avoid-mech',
    scan: [
      {
        coordinates: { x: 0, y: 40 },
        enemies: { type: 'soldier', number: 10 },
      },
    ],
  },
  outcome: { result: { x: 0, y: 40 } },
};

export const WITHOUT_TARGET: AuditedCalculation = {
  request: { protocols: ['closest-enemies'], scan: [] },
  originalRequest: { protocols: ['closest-enemies'], scan: [] },
  outcome: {
    result: null,
    error: { code: 'NO_TARGET_AVAILABLE', message: 'No target' },
  },
};

export function recordOf(
  id: string,
  createdAt = '2026-01-01T10:00:00.000Z',
  calculation = WITH_TARGET,
): AuditRecord {
  return new AuditRecord(AuditId.parse(id), new Date(createdAt), calculation);
}

// Record number n is n seconds more recent than record 0.
export function numberedRecords(count: number): AuditRecord[] {
  const start = Date.parse('2026-01-01T10:00:00.000Z');
  return Array.from({ length: count }, (_, n) =>
    recordOf(
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      new Date(start + n * 1000).toISOString(),
    ),
  );
}
