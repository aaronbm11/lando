import type { Express } from 'express';
import request from 'supertest';
import { InMemoryAuditRepository } from '../../src/audit/infrastructure/in-memory-audit-repository';
import { bootstrap } from '../../src/bootstrap';
import {
  ID_1,
  ID_2,
  ID_3,
  numberedRecords,
  recordOf,
  WITH_TARGET,
  WITHOUT_TARGET,
} from '../support/audit-records';
import {
  AUDIT_FAILURE,
  FailingAuditRepository,
} from '../support/failing-audit-repository';

const SOLDIERS = {
  coordinates: { x: 0, y: 40 },
  enemies: { type: 'soldier', number: 10 },
};
const EXAMPLE = { protocols: ['avoid-mech'], scan: [SOLDIERS] };
const NO_TARGET = { protocols: ['closest-enemies'], scan: [] };

let repository: InMemoryAuditRepository;
let app: Express;

beforeEach(() => {
  repository = new InMemoryAuditRepository();
  app = bootstrap(repository);
});

function postRadar(body: object) {
  return request(app).post('/radar').send(body);
}

async function list(query = '') {
  const response = await request(app).get(`/audit${query}`);
  expect(response.status).toBe(200);
  return response.body;
}

async function detail(id: string) {
  const response = await request(app).get(`/audit/${id}`);
  expect(response.status).toBe(200);
  return response.body;
}

async function auditedDetail(body: object) {
  await postRadar(body);
  const [{ id }] = await list();
  return detail(id);
}

async function expectNotFound(sent: request.Test): Promise<string> {
  const response = await sent;

  expect(response.status).toBe(404);
  expect(response.body.error.code).toBe('AUDIT_RECORD_NOT_FOUND');
  return response.body.error.message;
}

describe('calculations from POST /radar', () => {
  it('registers a calculation with a target', async () => {
    await postRadar(EXAMPLE);

    expect(await list()).toEqual([
      {
        id: expect.any(String),
        protocols: ['avoid-mech'],
        result: { x: 0, y: 40 },
        createdAt: expect.any(String),
      },
    ]);
  });

  it('registers a calculation without a target and its error', async () => {
    const response = await postRadar(NO_TARGET);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NO_TARGET_AVAILABLE');
    expect(await list()).toEqual([
      {
        id: expect.any(String),
        protocols: ['closest-enemies'],
        result: null,
        createdAt: expect.any(String),
        error: response.body.error,
      },
    ]);
  });

  it('registers equal requests separately', async () => {
    await postRadar(EXAMPLE);
    await postRadar(EXAMPLE);

    const [first, second] = await list();

    expect(first.id).not.toBe(second.id);
  });

  it('does not register rejected requests', async () => {
    const rejected = [
      { protocols: ['avoid-mech'] },
      { protocols: ['foo'], scan: [SOLDIERS] },
      { protocols: ['avoid-mech', 'prioritize-mech'], scan: [SOLDIERS] },
    ];
    for (const body of rejected) {
      expect((await postRadar(body)).status).toBe(400);
    }

    expect(await list()).toEqual([]);
  });

  it('normalizes the audited request but keeps the original', async () => {
    const body = { protocols: 'closest-enemies', scan: [SOLDIERS] };

    const record = await auditedDetail(body);

    expect(record.request).toEqual({
      protocols: ['closest-enemies'],
      scan: [{ ...SOLDIERS, allies: 0 }],
    });
    expect(record.originalRequest).toEqual(body);
  });

  it('removes duplicated protocols from the audited request', async () => {
    const record = await auditedDetail({
      protocols: ['closest-enemies', 'avoid-mech', 'closest-enemies'],
      scan: [SOLDIERS],
    });

    const unique = ['closest-enemies', 'avoid-mech'];
    expect(record.request.protocols).toEqual(unique);
    expect((await list())[0].protocols).toEqual(unique);
  });

  it('keeps unknown fields only in the original request', async () => {
    const body = {
      mission: 'Kessel',
      protocols: ['avoid-mech'],
      scan: [{ sector: 7, ...SOLDIERS }],
    };

    const record = await auditedDetail(body);

    expect(record.originalRequest).toEqual(body);
    expect(record.request).toEqual({
      protocols: ['avoid-mech'],
      scan: [{ ...SOLDIERS, allies: 0 }],
    });
  });

  it.each([
    ['unusual keys', '{"$gt":1,"a.b":2,"c\\u0000d":3}'],
    ['200 nested objects', nested(200)],
    ['16000 nested objects', nested(16_000)],
  ])('keeps an unknown field with %s', async (_case, unknown) => {
    const body = `{"extra":${unknown},"protocols":["avoid-mech"],"scan":[${JSON.stringify(SOLDIERS)}]}`;
    const response = await request(app)
      .post('/radar')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(response.status).toBe(200);
    const [{ id }] = await list();
    // Compared as text: recursive matchers overflow with so many levels.
    const { text } = await request(app).get(`/audit/${id}`);
    expect(text.includes(`"originalRequest":${body}`)).toBe(true);
  });
});

function nested(levels: number): string {
  return `${'{"a":'.repeat(levels)}1${'}'.repeat(levels)}`;
}

describe('GET /audit', () => {
  it('returns [] without records', async () => {
    const response = await request(app).get('/audit');

    expect(response.status).toBe(200);
    expect(response.type).toBe('application/json');
    expect(response.text).toBe('[]');
  });

  it('returns the most recent first', async () => {
    await repository.save(recordOf(ID_1, '2026-01-02T10:00:00.000Z'));
    await repository.save(recordOf(ID_2, '2026-01-03T10:00:00.000Z'));
    await repository.save(recordOf(ID_3, '2026-01-01T10:00:00.000Z'));

    const dates = (await list()).map((item: { createdAt: string }) => {
      return item.createdAt;
    });

    expect(dates).toEqual([
      '2026-01-03T10:00:00.000Z',
      '2026-01-02T10:00:00.000Z',
      '2026-01-01T10:00:00.000Z',
    ]);
  });

  it('sorts equal dates by descending id', async () => {
    await repository.save(recordOf(ID_2));
    await repository.save(recordOf(ID_1));

    expect(await list()).toMatchObject([{ id: ID_2 }, { id: ID_1 }]);
  });

  it('returns only the summary fields', async () => {
    await repository.save(recordOf(ID_2, undefined, WITH_TARGET));
    await repository.save(recordOf(ID_1, undefined, WITHOUT_TARGET));

    const [withTarget, withoutTarget] = await list();

    expect(Object.keys(withTarget).sort()).toEqual([
      'createdAt',
      'id',
      'protocols',
      'result',
    ]);
    expect(Object.keys(withoutTarget).sort()).toEqual([
      'createdAt',
      'error',
      'id',
      'protocols',
      'result',
    ]);
    expect(Object.keys(withoutTarget.error).sort()).toEqual([
      'code',
      'message',
    ]);
  });
});

describe('GET /audit limit', () => {
  it.each([
    ['', 50],
    ['?limit=1', 1],
    ['?limit=100', 100],
  ])('with "%s" returns the %i most recent', async (query, count) => {
    const records = numberedRecords(101);
    for (const record of records) {
      await repository.save(record);
    }

    const ids = (await list(query)).map((item: { id: string }) => item.id);

    const latest = records.toReversed().slice(0, count);
    expect(ids).toEqual(latest.map(({ id }) => id.value));
  });

  it('accepts a limit above the number of records', async () => {
    await repository.save(recordOf(ID_1));
    await repository.save(recordOf(ID_2));

    expect(await list('?limit=100')).toHaveLength(2);
  });

  it.each([
    'limit=0',
    'limit=101',
    'limit=-1',
    'limit=1.5',
    'limit=5.0',
    'limit=abc',
    'limit=',
    'limit=5&limit=6',
  ])('rejects %s', async (query) => {
    const response = await request(app).get(`/audit?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain('limit');
    expect(response.body.error.message).not.toContain('abc');
  });
});

describe('GET /audit/:id', () => {
  it('returns exactly the detail fields of a record with a target', async () => {
    await repository.save(recordOf(ID_1, '2026-01-02T10:00:00.000Z'));

    expect(await detail(ID_1)).toEqual({
      id: ID_1,
      request: WITH_TARGET.request,
      originalRequest: WITH_TARGET.originalRequest,
      result: { x: 0, y: 40 },
      createdAt: '2026-01-02T10:00:00.000Z',
    });
  });

  it('adds the error to a record without a target', async () => {
    const record = await auditedDetail(NO_TARGET);

    expect(record.result).toBeNull();
    expect(record.error).toEqual({
      code: 'NO_TARGET_AVAILABLE',
      message: expect.stringMatching(/.+/),
    });
  });

  it('accepts an upper case id', async () => {
    const id = 'a1111111-1111-4111-8111-111111111111';
    await repository.save(recordOf(id));

    expect((await detail(id.toUpperCase())).id).toBe(id);
  });

  it('returns the same date as the list', async () => {
    await repository.save(recordOf(ID_1, '2026-01-02T10:00:00.000Z'));

    const [listed] = await list();

    expect(listed.createdAt).toBe('2026-01-02T10:00:00.000Z');
    expect((await detail(ID_1)).createdAt).toBe('2026-01-02T10:00:00.000Z');
  });
});

describe('DELETE /audit/:id', () => {
  it('deletes only that record', async () => {
    await repository.save(recordOf(ID_1));
    await repository.save(recordOf(ID_2));

    const response = await request(app).delete(`/audit/${ID_1}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    await expectNotFound(request(app).get(`/audit/${ID_1}`));
    expect(await list()).toMatchObject([{ id: ID_2 }]);
  });

  it('returns 404 the second time', async () => {
    await repository.save(recordOf(ID_1));

    expect((await request(app).delete(`/audit/${ID_1}`)).status).toBe(204);
    await expectNotFound(request(app).delete(`/audit/${ID_1}`));
  });
});

describe.each(['get', 'delete'] as const)(
  '%s of a missing record',
  (method) => {
    it.each([ID_3, 'abc', '123', '%zz'])('returns 404 for %s', async (id) => {
      await repository.save(recordOf(ID_1));

      const message = await expectNotFound(
        request(app)[method](`/audit/${id}`),
      );

      expect(message).not.toContain(id);
      expect(await list()).toHaveLength(1);
    });
  },
);

describe('storage failure', () => {
  let stderr: jest.SpyInstance;

  beforeEach(() => {
    stderr = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    stderr.mockRestore();
  });

  it.each([
    ['get', '/audit'],
    ['get', `/audit/${ID_3}`],
    ['delete', `/audit/${ID_3}`],
  ] as const)('%s %s returns a generic 500', async (method, path) => {
    const failingApp = bootstrap(new FailingAuditRepository());

    const response = await request(failingApp)[method](path);

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(response.text).not.toContain(AUDIT_FAILURE);
  });
});
