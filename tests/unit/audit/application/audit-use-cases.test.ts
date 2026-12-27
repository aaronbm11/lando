import { DeleteAuditRecord } from '../../../../src/audit/application/delete-audit-record';
import { GetAuditRecord } from '../../../../src/audit/application/get-audit-record';
import { ListAuditRecords } from '../../../../src/audit/application/list-audit-records';
import { AuditRecordNotFoundError } from '../../../../src/audit/domain/errors';
import { InMemoryAuditRepository } from '../../../../src/audit/infrastructure/in-memory-audit-repository';
import {
  ID_1,
  ID_2,
  numberedRecords,
  recordOf,
} from '../../../support/audit-records';

let repository: InMemoryAuditRepository;

beforeEach(() => {
  repository = new InMemoryAuditRepository();
});

describe('ListAuditRecords', () => {
  it('returns the latest records up to the limit', async () => {
    const records = numberedRecords(3);
    for (const record of records) {
      await repository.save(record);
    }

    const listed = await new ListAuditRecords(repository).execute(2);

    expect(listed).toEqual([records[2], records[1]]);
  });
});

describe('GetAuditRecord', () => {
  it('returns the record with that id', async () => {
    await repository.save(recordOf(ID_1));

    const record = await new GetAuditRecord(repository).execute(ID_1);

    expect(record).toEqual(recordOf(ID_1));
  });

  it.each([ID_2, 'abc'])('fails if %s does not exist', async (id) => {
    await repository.save(recordOf(ID_1));

    await expect(new GetAuditRecord(repository).execute(id)).rejects.toThrow(
      AuditRecordNotFoundError,
    );
  });
});

describe('DeleteAuditRecord', () => {
  it('deletes the record, and fails the second time', async () => {
    const deleteAuditRecord = new DeleteAuditRecord(repository);
    await repository.save(recordOf(ID_1));

    await deleteAuditRecord.execute(ID_1);

    expect(await repository.findLatest(50)).toEqual([]);
    await expect(deleteAuditRecord.execute(ID_1)).rejects.toThrow(
      AuditRecordNotFoundError,
    );
  });

  it.each([ID_2, 'abc'])('fails if %s does not exist', async (id) => {
    await repository.save(recordOf(ID_1));

    await expect(new DeleteAuditRecord(repository).execute(id)).rejects.toThrow(
      AuditRecordNotFoundError,
    );
    expect(await repository.findLatest(50)).toHaveLength(1);
  });
});
