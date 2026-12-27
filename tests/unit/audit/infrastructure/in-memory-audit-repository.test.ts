import { AuditId } from '../../../../src/audit/domain/audit-id';
import { InMemoryAuditRepository } from '../../../../src/audit/infrastructure/in-memory-audit-repository';
import {
  ID_1,
  ID_2,
  ID_3,
  numberedRecords,
  recordOf,
} from '../../../support/audit-records';

let repository: InMemoryAuditRepository;

beforeEach(() => {
  repository = new InMemoryAuditRepository();
});

describe('InMemoryAuditRepository', () => {
  it('finds a saved record by its id', async () => {
    const record = recordOf(ID_1);
    await repository.save(record);

    expect(await repository.findById(AuditId.parse(ID_1))).toEqual(record);
    expect(await repository.findById(AuditId.parse(ID_2))).toBeUndefined();
  });

  it('deletes only the requested record, and only once', async () => {
    await repository.save(recordOf(ID_1));
    await repository.save(recordOf(ID_2));

    expect(await repository.delete(AuditId.parse(ID_1))).toBe(true);
    expect(await repository.delete(AuditId.parse(ID_1))).toBe(false);
    expect(await repository.findLatest(50)).toEqual([recordOf(ID_2)]);
  });

  it('lists the most recent first', async () => {
    const second = recordOf(ID_1, '2026-01-02T10:00:00.000Z');
    const third = recordOf(ID_2, '2026-01-03T10:00:00.000Z');
    const first = recordOf(ID_3, '2026-01-01T10:00:00.000Z');
    for (const record of [second, third, first]) {
      await repository.save(record);
    }

    expect(await repository.findLatest(50)).toEqual([third, second, first]);
  });

  it.each([
    [ID_1, ID_2],
    [ID_2, ID_1],
  ])('sorts equal dates by descending id: %s, %s', async (...ids) => {
    for (const id of ids) {
      await repository.save(recordOf(id));
    }

    const latest = await repository.findLatest(50);

    expect(latest.map(({ id }) => id.value)).toEqual([ID_2, ID_1]);
  });

  it('returns at most the requested number of records', async () => {
    const records = numberedRecords(3);
    for (const record of records) {
      await repository.save(record);
    }

    expect(await repository.findLatest(2)).toEqual([records[2], records[1]]);
  });
});
