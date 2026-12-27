import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  accessSync,
  constants,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer as createHttpServer, type Server } from 'node:http';
import { type AddressInfo, createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import type { AuditRecord } from '../../src/audit/domain/audit-record';
import { InMemoryAuditRepository } from '../../src/audit/infrastructure/in-memory-audit-repository';
import { bootstrap } from '../../src/bootstrap';
import {
  ID_1,
  ID_2,
  ID_3,
  numberedRecords,
  recordOf,
  WITHOUT_TARGET,
} from '../support/audit-records';

const SCRIPTS = path.resolve(__dirname, '../../scripts');
const REQUIRED_PROGRAMS = ['bash', 'curl', 'dirname'];
const NOBODY_LISTENS = 'http://127.0.0.1:1';
const NOT_FOUND = {
  error: { code: 'AUDIT_RECORD_NOT_FOUND', message: 'Audit record not found' },
};

let repository: InMemoryAuditRepository;
let server: Server;
let apiUrl: string;
let receivedRequests: number;
let binFolders: string[];

beforeEach(async () => {
  repository = new InMemoryAuditRepository();
  receivedRequests = 0;
  binFolders = [];
  server = createHttpServer(bootstrap(repository));
  server.on('request', () => (receivedRequests += 1));
  server.listen(0);
  await once(server, 'listening');
  apiUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  for (const folder of binFolders) {
    rmSync(folder, { recursive: true });
  }
  server.close();
  await once(server, 'close');
});

function findProgram(name: string): string | undefined {
  return (process.env.PATH ?? '')
    .split(path.delimiter)
    .map((folder) => path.join(folder, name))
    .find((file) => {
      try {
        accessSync(file, constants.X_OK);
        return true;
      } catch {
        return false;
      }
    });
}

// A PATH with only these programs: the result does not depend on the machine.
function pathWith(programs: string[]): string {
  const folder = mkdtempSync(path.join(tmpdir(), 'audit-scripts-'));
  binFolders.push(folder);
  for (const name of programs) {
    const program = findProgram(name);
    if (!program) {
      throw new Error(`${name} is required to run these tests`);
    }
    symlinkSync(program, path.join(folder, name));
  }
  return folder;
}

// Asynchronous on purpose: the API runs in this process and has to answer.
async function run(
  script: string,
  args: string[] = [],
  env: { API_URL?: string; PATH?: string } = {},
) {
  const child = spawn(path.join(SCRIPTS, script), args, {
    env: { API_URL: apiUrl, PATH: pathWith(REQUIRED_PROGRAMS), ...env },
  });
  const [stdout, stderr, [exitCode]] = await Promise.all([
    text(child.stdout),
    text(child.stderr),
    once(child, 'close'),
  ]);
  return { stdout, stderr, exitCode };
}

async function save(records: AuditRecord[]): Promise<void> {
  for (const record of records) {
    await repository.save(record);
  }
}

async function fetchText(route: string): Promise<string> {
  return (await fetch(`${apiUrl}${route}`)).text();
}

function idsOf(stdout: string): string[] {
  return JSON.parse(stdout).map(({ id }: { id: string }) => id);
}

function newestIds(records: AuditRecord[], count: number): string[] {
  return records
    .map(({ id }) => id.value)
    .reverse()
    .slice(0, count);
}

describe('audit-list.sh', () => {
  it('lists the 50 most recent records without a limit', async () => {
    const records = numberedRecords(51);
    await save(records);

    const { stdout, stderr, exitCode } = await run('audit-list.sh');

    expect(idsOf(stdout)).toEqual(newestIds(records, 50));
    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
  });

  it('lists as many records as the limit', async () => {
    const records = numberedRecords(51);
    await save(records);

    const { stdout, exitCode } = await run('audit-list.sh', ['2']);

    expect(idsOf(stdout)).toEqual(newestIds(records, 2));
    expect(exitCode).toBe(0);
  });

  it('prints an empty list when there are no records', async () => {
    const { stdout, exitCode } = await run('audit-list.sh');

    expect(stdout).toBe('[]\n');
    expect(exitCode).toBe(0);
  });

  it.each(['0', '101', 'abc', '', '5&limit=6', '1&otro=x'])(
    'shows the error of the API when the limit is "%s"',
    async (limit) => {
      await save(numberedRecords(2));

      const { stdout, stderr, exitCode } = await run('audit-list.sh', [limit]);

      expect(JSON.parse(stderr)).toMatchObject({
        error: { code: 'VALIDATION_ERROR' },
      });
      expect(stdout).toBe('');
      expect(exitCode).toBe(1);
    },
  );
});

describe('audit-get.sh', () => {
  it('shows a record with a target', async () => {
    await save([recordOf(ID_1)]);

    const { stdout, stderr, exitCode } = await run('audit-get.sh', [ID_1]);

    const shown = JSON.parse(stdout);
    expect(shown).toEqual(JSON.parse(await fetchText(`/audit/${ID_1}`)));
    expect(shown.result).toEqual({ x: 0, y: 40 });
    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
  });

  it('succeeds with a record without a target', async () => {
    await save([recordOf(ID_2, undefined, WITHOUT_TARGET)]);

    const { stdout, exitCode } = await run('audit-get.sh', [ID_2]);

    expect(JSON.parse(stdout)).toMatchObject({
      result: null,
      error: { code: 'NO_TARGET_AVAILABLE' },
    });
    expect(exitCode).toBe(0);
  });
});

describe('audit-delete.sh', () => {
  it('deletes only the given record', async () => {
    await save([recordOf(ID_1), recordOf(ID_2)]);

    const { stdout, stderr, exitCode } = await run('audit-delete.sh', [ID_1]);

    expect(stdout).toBe(`Deleted ${ID_1}\n`);
    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
    expect(idsOf(await fetchText('/audit'))).toEqual([ID_2]);
  });

  it('fails the second time', async () => {
    await save([recordOf(ID_1)]);

    const first = await run('audit-delete.sh', [ID_1]);
    const second = await run('audit-delete.sh', [ID_1]);

    expect(first.exitCode).toBe(0);
    expect(second.exitCode).toBe(1);
    expect(JSON.parse(second.stderr)).toEqual(NOT_FOUND);
  });
});

describe.each(['audit-get.sh', 'audit-delete.sh'])(
  '%s with a missing record',
  (script) => {
    it.each([ID_3, 'abc', '%zz', '?limit=1', '../audit', `${ID_1}?x`])(
      'shows the error of the API when the id is "%s"',
      async (id) => {
        await save([recordOf(ID_1)]);

        const { stdout, stderr, exitCode } = await run(script, [id]);

        expect(JSON.parse(stderr)).toEqual(NOT_FOUND);
        expect(stdout).toBe('');
        expect(exitCode).toBe(1);
        expect(idsOf(await fetchText('/audit'))).toEqual([ID_1]);
      },
    );
  },
);

describe('output without jq', () => {
  it('is the exact text of the API', async () => {
    await save([recordOf(ID_1)]);

    const { stdout, stderr, exitCode } = await run('audit-get.sh', [ID_1]);

    expect(stdout).toBe(`${await fetchText(`/audit/${ID_1}`)}\n`);
    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
  });

  it('shows the errors in one line', async () => {
    const { stderr, exitCode } = await run('audit-get.sh', ['abc']);

    expect(stderr).toBe(`${JSON.stringify(NOT_FOUND)}\n`);
    expect(exitCode).toBe(1);
  });
});

// jq is optional, so these tests are skipped on a machine without it.
(findProgram('jq') ? describe : describe.skip)('output with jq', () => {
  it('is indented', async () => {
    await save([recordOf(ID_1)]);

    const { stdout, exitCode } = await run('audit-get.sh', [ID_1], {
      PATH: pathWith([...REQUIRED_PROGRAMS, 'jq']),
    });

    expect(stdout.split('\n')).toContain('  "result": {');
    expect(JSON.parse(stdout)).toEqual(
      JSON.parse(await fetchText(`/audit/${ID_1}`)),
    );
    expect(exitCode).toBe(0);
  });

  it('shows the errors indented', async () => {
    const { stderr, exitCode } = await run('audit-get.sh', ['abc'], {
      PATH: pathWith([...REQUIRED_PROGRAMS, 'jq']),
    });

    expect(stderr).toBe(`${JSON.stringify(NOT_FOUND, null, 2)}\n`);
    expect(exitCode).toBe(1);
  });
});

describe('API_URL', () => {
  it.each(['', '/'])('is used when it ends in "%s"', async (ending) => {
    await save([recordOf(ID_1)]);

    const { stdout, exitCode } = await run('audit-list.sh', [], {
      API_URL: `${apiUrl}${ending}`,
    });

    expect(idsOf(stdout)).toEqual([ID_1]);
    expect(exitCode).toBe(0);
  });

  it('is http://localhost:8888 by default', async () => {
    const bin = pathWith(['bash', 'dirname']);
    // Port 8888 may be in use, so this curl only prints its last argument.
    writeFileSync(
      path.join(bin, 'curl'),
      '#!/usr/bin/env bash\nprintf "%s\\n200" "${@: -1}"\n',
      { mode: 0o755 },
    );

    const { stdout } = await run('audit-list.sh', [], {
      API_URL: undefined,
      PATH: bin,
    });

    expect(stdout).toBe('http://localhost:8888/audit\n');
  });
});

describe('wrong arguments', () => {
  it.each([
    ['audit-list.sh', ['1', '2'], 'Usage: audit-list.sh [limit]\n'],
    ['audit-get.sh', [], 'Usage: audit-get.sh <id>\n'],
    ['audit-get.sh', [''], 'Usage: audit-get.sh <id>\n'],
    ['audit-get.sh', ['a', 'b'], 'Usage: audit-get.sh <id>\n'],
    ['audit-delete.sh', [], 'Usage: audit-delete.sh <id>\n'],
    ['audit-delete.sh', [''], 'Usage: audit-delete.sh <id>\n'],
    ['audit-delete.sh', ['a', 'b'], 'Usage: audit-delete.sh <id>\n'],
  ])(
    '%s %j shows the usage without calling the API',
    async (script, args, usage) => {
      const { stdout, stderr, exitCode } = await run(script, args);

      expect(stderr).toBe(usage);
      expect(stdout).toBe('');
      expect(exitCode).toBe(2);
      expect(receivedRequests).toBe(0);
    },
  );
});

describe('API not available', () => {
  it.each([
    ['audit-list.sh', []],
    ['audit-get.sh', [ID_1]],
    ['audit-delete.sh', [ID_1]],
  ])('%s fails when nobody listens', async (script, args) => {
    const { stdout, stderr, exitCode } = await run(script, args, {
      API_URL: NOBODY_LISTENS,
    });

    expect(stderr).toContain(
      `Could not get a response from the API at ${NOBODY_LISTENS}\n`,
    );
    expect(stdout).toBe('');
    expect(exitCode).toBe(1);
  });

  it('fails after 10 seconds when the API does not answer', async () => {
    const sockets: Socket[] = [];
    const silent = createServer((socket) => sockets.push(socket)).listen(0);
    await once(silent, 'listening');
    const url = `http://localhost:${(silent.address() as AddressInfo).port}`;

    try {
      const start = performance.now();
      const { stdout, stderr, exitCode } = await run('audit-list.sh', [], {
        API_URL: url,
      });
      const seconds = (performance.now() - start) / 1000;

      expect(seconds).toBeGreaterThanOrEqual(10);
      expect(seconds).toBeLessThan(12);
      expect(sockets).toHaveLength(1);
      expect(stderr).toContain(
        `Could not get a response from the API at ${url}\n`,
      );
      expect(stdout).toBe('');
      expect(exitCode).toBe(1);
    } finally {
      sockets.forEach((socket) => socket.destroy());
      silent.close();
    }
  }, 15_000);
});
