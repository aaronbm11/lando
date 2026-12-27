import os from 'node:os';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { AuditId } from '../../src/audit/domain/audit-id';
import { MongoAuditRepository } from '../../src/audit/infrastructure/mongo-audit-repository';
import {
  ID_1,
  ID_2,
  ID_3,
  numberedRecords,
  recordOf,
  WITH_TARGET,
  WITHOUT_TARGET,
} from '../support/audit-records';

const DATE = '2026-01-02T10:00:00.000Z';

let mongo: MongoMemoryServer;
let client: MongoClient;
let repository: MongoAuditRepository;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // The driver loads os with import(), which Jest does not support.
  client = new MongoClient(mongo.getUri(), { runtimeAdapters: { os } });
  await client.connect();
}, 60_000);

afterAll(async () => {
  await client?.close();
  await mongo?.stop();
});

beforeEach(async () => {
  await client.db().dropDatabase();
  repository = new MongoAuditRepository(client.db());
});

function nested(levels: number): string {
  return `${'{"a":'.repeat(levels)}1${'}'.repeat(levels)}`;
}

describe('MongoAuditRepository', () => {
  it.each([
    ['with a target', WITH_TARGET],
    ['without a target', WITHOUT_TARGET],
  ])('restores a saved record %s', async (_case, calculation) => {
    const record = recordOf(ID_1, DATE, calculation);
    await repository.save(record);

    expect(await repository.findById(AuditId.parse(ID_1))).toEqual(record);
    expect(await repository.findLatest(50)).toEqual([record]);
  });

  it('returns undefined for a missing record', async () => {
    await repository.save(recordOf(ID_1));

    expect(await repository.findById(AuditId.parse(ID_2))).toBeUndefined();
  });

  it('returns an empty list without records', async () => {
    expect(await repository.findLatest(50)).toEqual([]);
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

  it('deletes only the requested record, and only once', async () => {
    await repository.save(recordOf(ID_1));
    await repository.save(recordOf(ID_2));

    expect(await repository.delete(AuditId.parse(ID_1))).toBe(true);
    expect(await repository.delete(AuditId.parse(ID_1))).toBe(false);
    expect(await repository.findLatest(50)).toEqual([recordOf(ID_2)]);
  });

  it.each([
    ['unusual keys', '{"$gt":1,"a.b":2,"c\\u0000d":3}'],
    ['200 nested objects', nested(200)],
    ['16000 nested objects', nested(16_000)],
  ])('keeps an original request with %s', async (_case, text) => {
    const calculation = { ...WITH_TARGET, originalRequest: JSON.parse(text) };
    await repository.save(recordOf(ID_1, DATE, calculation));

    const record = await repository.findById(AuditId.parse(ID_1));

    // Compared as text: recursive matchers overflow with so many levels.
    expect(JSON.stringify(record?.originalRequest) === text).toBe(true);
  });

  it('fails after 5 seconds if MongoDB stops responding', async () => {
    await repository.save(recordOf(ID_1));
    const pid = mongo.instanceInfo?.instance.mongodProcess?.pid;
    if (!pid) {
      throw new Error('MongoDB is not running');
    }

    process.kill(pid, 'SIGSTOP');
    try {
      const start = performance.now();
      await expect(repository.save(recordOf(ID_2))).rejects.toThrow('5000 ms');
      const elapsed = performance.now() - start;

      expect(elapsed).toBeGreaterThan(4900);
      expect(elapsed).toBeLessThan(6000);
    } finally {
      process.kill(pid, 'SIGCONT');
    }
  }, 15_000);
});
