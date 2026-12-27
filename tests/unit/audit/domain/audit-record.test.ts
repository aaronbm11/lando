import { AuditRecord } from '../../../../src/audit/domain/audit-record';
import { WITH_TARGET, WITHOUT_TARGET } from '../../../support/audit-records';

describe('AuditRecord', () => {
  it.each([
    ['with a target', WITH_TARGET],
    ['without a target', WITHOUT_TARGET],
  ])('registers a calculation %s with the current date', (_case, data) => {
    const before = Date.now();
    const record = AuditRecord.create(data);
    const after = Date.now();

    expect(record).toMatchObject(data);
    expect(record.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(record.createdAt.getTime()).toBeLessThanOrEqual(after);
  });

  it('gives each record its own id', () => {
    const first = AuditRecord.create(WITH_TARGET);
    const second = AuditRecord.create(WITH_TARGET);

    expect(first.id.value).not.toBe(second.id.value);
  });
});
