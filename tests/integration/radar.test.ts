import request from 'supertest';
import { InMemoryAuditRepository } from '../../src/audit/infrastructure/in-memory-audit-repository';
import { bootstrap } from '../../src/bootstrap';
import { FailingAuditRepository } from '../support/failing-audit-repository';

const auditRepository = new InMemoryAuditRepository();
const app = bootstrap(auditRepository);

const EXAMPLE =
  '{"protocols":["avoid-mech"],"scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}';

function point(type: string, number: number, x: number, y: number) {
  return { coordinates: { x, y }, enemies: { type, number } };
}

const VALID_POINT = point('soldier', 10, 0, 40);

function postText(
  body: string,
  contentType = 'application/json',
  target = app,
) {
  return request(target)
    .post('/radar')
    .set('Content-Type', contentType)
    .send(body);
}

function postRadar(protocols: unknown, scan: unknown = [VALID_POINT]) {
  return postText(JSON.stringify({ protocols, scan }));
}

async function expectTarget(sent: request.Test, text: string): Promise<void> {
  const response = await sent;

  expect(response.status).toBe(200);
  expect(response.type).toBe('application/json');
  expect(response.text).toBe(text);
}

async function expectError(
  sent: request.Test,
  status: number,
  code: string,
): Promise<string> {
  const response = await sent;

  expect(response.status).toBe(status);
  expect(response.body.error.code).toBe(code);
  return response.body.error.message;
}

describe('POST /radar target', () => {
  it('returns the exact text for the example of the statement', async () => {
    await expectTarget(postText(EXAMPLE), '{"x":0,"y":40}');
  });

  it('writes x before y whatever the received order', async () => {
    const body =
      '{"protocols":["avoid-mech"],"scan":[{"enemies":{"number":10,"type":"soldier"},"coordinates":{"y":35,"x":5}}]}';

    await expectTarget(postText(body), '{"x":5,"y":35}');
  });

  it('returns negative and decimal coordinates', async () => {
    await expectTarget(
      postRadar(['avoid-mech'], [point('soldier', 10, -12.5, 30)]),
      '{"x":-12.5,"y":30}',
    );
  });

  it('ignores unknown fields', async () => {
    const body =
      '{"extra":1,"protocols":["avoid-mech"],"scan":[{"extra":1,"coordinates":{"extra":1,"x":0,"y":40},"enemies":{"extra":1,"type":"soldier","number":10}}]}';

    await expectTarget(postText(body), '{"x":0,"y":40}');
  });
});

describe('POST /radar without a target', () => {
  it.each([
    ['an empty scan', ['closest-enemies'], []],
    [
      'every point discarded',
      ['avoid-mech'],
      [point('mech', 1, 0, 10), point('soldier', 10, 0, 101)],
    ],
  ])('returns 404 for %s', async (_case, protocols, scan) => {
    await expectError(postRadar(protocols, scan), 404, 'NO_TARGET_AVAILABLE');
  });
});

describe('POST /radar protocols', () => {
  it.each([['closest-enemies'], [['closest-enemies', 'closest-enemies']]])(
    'accepts %j',
    async (protocols) => {
      const scan = [VALID_POINT, point('soldier', 10, 0, 20)];

      await expectTarget(postRadar(protocols, scan), '{"x":0,"y":20}');
    },
  );

  it.each([
    [undefined],
    [[]],
    [''],
    [['']],
    [null],
    [5],
    [{}],
    [['avoid-mech', 5]],
  ])('returns 400 VALIDATION_ERROR for %j', async (protocols) => {
    await expectError(postRadar(protocols), 400, 'VALIDATION_ERROR');
  });

  it.each([
    [['foo']],
    ['foo'],
    [['closest-enemies', 'foo']],
    [['Avoid-Mech']],
    [['constructor']],
  ])('returns 400 UNKNOWN_PROTOCOL for %j', async (protocols) => {
    await expectError(postRadar(protocols), 400, 'UNKNOWN_PROTOCOL');
  });

  it.each([
    ['closest-enemies', 'furthest-enemies'],
    ['avoid-mech', 'prioritize-mech'],
    ['avoid-crossfire', 'assist-allies'],
  ])('names the incompatible pair %s and %s', async (first, second) => {
    const message = await expectError(
      postRadar([first, second]),
      400,
      'VALIDATION_ERROR',
    );

    expect(message).toContain(first);
    expect(message).toContain(second);
  });
});

describe('POST /radar scan', () => {
  it.each([
    ['{"protocols":["closest-enemies"]}'],
    ['{"protocols":["closest-enemies"],"scan":null}'],
    ['{"protocols":["closest-enemies"],"scan":{}}'],
    ['{"protocols":["closest-enemies"],"scan":"scan"}'],
  ])('returns 400 for %s', async (body) => {
    await expectError(postText(body), 400, 'VALIDATION_ERROR');
  });

  const ENEMIES = '"enemies":{"type":"soldier","number":10}';
  const COORDINATES = '"coordinates":{"x":0,"y":40}';

  it.each([
    [`{${ENEMIES}}`],
    [`{"coordinates":{"x":0},${ENEMIES}}`],
    [`{"coordinates":{"x":"0","y":40},${ENEMIES}}`],
    [`{"coordinates":{"x":null,"y":40},${ENEMIES}}`],
    [`{"coordinates":{"x":1e400,"y":40},${ENEMIES}}`],
    [`{${COORDINATES}}`],
    [`{${COORDINATES},"enemies":{"type":"tank","number":10}}`],
    [`{${COORDINATES},"enemies":{"type":"mech","number":-1}}`],
    [`{${COORDINATES},"enemies":{"type":"mech","number":1.5}}`],
    [`{${COORDINATES},"enemies":{"type":"mech","number":"10"}}`],
    [`{${COORDINATES},"enemies":{"type":"mech","number":null}}`],
    [`{${COORDINATES},"enemies":{"type":"mech","number":9007199254740992}}`],
    [`{${COORDINATES},${ENEMIES},"allies":null}`],
    [`{${COORDINATES},${ENEMIES},"allies":-1}`],
    [`{${COORDINATES},${ENEMIES},"allies":1.5}`],
    [`{${COORDINATES},${ENEMIES},"allies":"3"}`],
  ])('returns 400 for the point %s', async (invalid) => {
    const body = `{"protocols":["closest-enemies"],"scan":[${invalid}]}`;

    await expectError(postText(body), 400, 'VALIDATION_ERROR');
  });

  it('rejects the whole request for one invalid point', async () => {
    const scan = [VALID_POINT, point('soldier', -1, 0, 20)];

    await expectError(
      postRadar(['closest-enemies'], scan),
      400,
      'VALIDATION_ERROR',
    );
  });

  it.each([[VALID_POINT], [{ ...VALID_POINT, allies: 0 }]])(
    'treats missing allies as 0: %j',
    async (scanned) => {
      await expectTarget(
        postRadar(['avoid-crossfire'], [scanned]),
        '{"x":0,"y":40}',
      );
    },
  );
});

describe('POST /radar with several failures', () => {
  it('reports the invalid point before the unknown protocol', async () => {
    await expectError(
      postRadar(['foo'], [point('soldier', -1, 0, 40)]),
      400,
      'VALIDATION_ERROR',
    );
  });

  it('reports the unknown protocol before the incompatible pair', async () => {
    await expectError(
      postRadar(['closest-enemies', 'furthest-enemies', 'foo']),
      400,
      'UNKNOWN_PROTOCOL',
    );
  });

  it('reports the incompatible pair before the missing target', async () => {
    await expectError(
      postRadar(['avoid-mech', 'prioritize-mech'], []),
      400,
      'VALIDATION_ERROR',
    );
  });
});

describe('POST /radar error messages', () => {
  it('names the invalid field without echoing its value', async () => {
    const message = await expectError(
      postRadar(['avoid-mech'], [VALID_POINT, point('intruso', 1, 0, 20)]),
      400,
      'VALIDATION_ERROR',
    );

    expect(message).toContain('scan.1.enemies.type');
    expect(message).not.toContain('intruso');
  });

  it('lists the available protocols without echoing the unknown', async () => {
    const message = await expectError(
      postRadar(['intruso']),
      400,
      'UNKNOWN_PROTOCOL',
    );

    expect(message).toContain('protocols');
    for (const name of [
      'closest-enemies',
      'furthest-enemies',
      'assist-allies',
      'avoid-crossfire',
      'prioritize-mech',
      'avoid-mech',
    ]) {
      expect(message).toContain(name);
    }
    expect(message).not.toContain('intruso');
  });
});

describe('POST /radar content type and body', () => {
  it.each(['text/plain', 'application/x-www-form-urlencoded'])(
    'returns 400 for the content type %s',
    async (contentType) => {
      const message = await expectError(
        postText(EXAMPLE, contentType),
        400,
        'VALIDATION_ERROR',
      );

      expect(message).toContain('Content-Type');
    },
  );

  it('returns 400 without a content type', async () => {
    // Supertest adds a content type to strings, but not to buffers.
    const sent = request(app).post('/radar').send(Buffer.from(EXAMPLE));
    const message = await expectError(sent, 400, 'VALIDATION_ERROR');

    expect(message).toContain('Content-Type');
  });

  it('accepts JSON with a charset', async () => {
    await expectTarget(
      postText(EXAMPLE, 'application/json; charset=utf-8'),
      '{"x":0,"y":40}',
    );
  });

  it.each(['', '[]'])('returns 400 for the body "%s"', async (body) => {
    await expectError(postText(body), 400, 'VALIDATION_ERROR');
  });
});

describe('POST /radar audit', () => {
  const NO_TARGET = '{"protocols":["closest-enemies"],"scan":[]}';
  const failingApp = bootstrap(new FailingAuditRepository());
  let stderr: jest.SpyInstance;

  beforeEach(() => {
    stderr = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    stderr.mockRestore();
  });

  it.each([
    ['with a target', EXAMPLE],
    ['without a target', NO_TARGET],
  ])(
    'returns only a 500 if a calculation %s cannot be saved',
    async (_case, body) => {
      const response = await postText(body, 'application/json', failingApp);

      expect(response.status).toBe(500);
      expect(response.text).toBe(
        '{"error":{"code":"INTERNAL_ERROR","message":"Internal server error"}}',
      );
    },
  );

  it('still reports an invalid request if the audit is down', async () => {
    await expectError(
      postText(
        '{"protocols":["foo"],"scan":[]}',
        'application/json',
        failingApp,
      ),
      400,
      'UNKNOWN_PROTOCOL',
    );
  });

  it('does not reveal the record in the response', async () => {
    const response = await postText(EXAMPLE);
    const [record] = await auditRepository.findLatest(1);

    expect(response.status).toBe(200);
    expect(response.text).toBe('{"x":0,"y":40}');
    expect(JSON.stringify(response.headers)).not.toContain(record.id.value);
  });
});
