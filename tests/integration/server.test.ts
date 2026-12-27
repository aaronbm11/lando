import { type ChildProcess, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import {
  type AddressInfo,
  connect,
  createServer,
  type Server,
  type Socket,
} from 'node:net';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { setTimeout as sleep } from 'node:timers/promises';
import { MongoMemoryServer } from 'mongodb-memory-server';

const ROOT = path.resolve(__dirname, '../..');
const LISTENING = 'Listening on port';
const EXAMPLE =
  '{"protocols":["avoid-mech"],"scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}';

let mongo: MongoMemoryServer;
let children: ChildProcess[] = [];
let blocker: Server | undefined;
let socket: Socket | undefined;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
}, 60_000);

afterAll(async () => {
  await mongo?.stop();
});

afterEach(async () => {
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGKILL');
      await exited;
    }
  }
  blocker?.close();
  socket?.destroy();
  children = [];
  blocker = undefined;
  socket = undefined;
});

function newDatabaseUri(): string {
  return mongo.getUri(randomUUID());
}

function startServer(env: { PORT: string; MONGODB_URI: string }) {
  const output = { stdout: '', stderr: '' };
  const started = spawn(
    process.execPath,
    ['--import', 'tsx', 'src/server.ts'],
    { cwd: ROOT, env: { ...process.env, ...env } },
  );
  started.stdout.on('data', (chunk) => (output.stdout += chunk));
  started.stderr.on('data', (chunk) => (output.stderr += chunk));
  children.push(started);
  return { process: started, output };
}

async function startListening(port: number, uri = newDatabaseUri()) {
  const server = startServer({ PORT: String(port), MONGODB_URI: uri });
  await Promise.race([
    once(server.process.stdout, 'data'),
    once(server.process, 'close').then(() => {
      throw new Error(`Server exited early: ${server.output.stderr}`);
    }),
  ]);
  return server;
}

async function occupyFreePort(): Promise<{ server: Server; port: number }> {
  const server = createServer().listen(0);
  await once(server, 'listening');
  return { server, port: (server.address() as AddressInfo).port };
}

async function findFreePort(): Promise<number> {
  const { server, port } = await occupyFreePort();
  server.close();
  await once(server, 'close');
  return port;
}

async function stop(server: ChildProcess): Promise<number | null> {
  const closed = once(server, 'close');
  server.kill('SIGTERM');
  const [exitCode] = await closed;
  return exitCode;
}

async function waitUntilRefused(port: number): Promise<void> {
  for (;;) {
    const probe = connect(port, 'localhost');
    try {
      await once(probe, 'connect');
    } catch {
      return;
    } finally {
      probe.destroy();
    }
    await sleep(20);
  }
}

describe('server process', () => {
  it('answers HTTP requests on the configured PORT', async () => {
    const port = await findFreePort();

    const { output } = await startListening(port);
    const response = await fetch(`http://localhost:${port}/no-existe`);

    expect(output.stdout).toContain(`${LISTENING} ${port}`);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: { code: 'ROUTE_NOT_FOUND' },
    });
  });

  it('exits with an error that names PORT when it is invalid', async () => {
    const { process: started, output } = startServer({
      PORT: 'abc',
      MONGODB_URI: newDatabaseUri(),
    });
    const [exitCode] = await once(started, 'close');

    expect(exitCode).toBeGreaterThan(0);
    expect(output.stderr).toContain('PORT must be an integer');
  });

  it('exits with an error when the port is already in use', async () => {
    const { server, port } = await occupyFreePort();
    blocker = server;

    const { process: started, output } = startServer({
      PORT: String(port),
      MONGODB_URI: newDatabaseUri(),
    });
    const [exitCode] = await once(started, 'close');

    expect(exitCode).toBeGreaterThan(0);
    expect(output.stderr).toContain('EADDRINUSE');
    expect(output.stdout).not.toContain(LISTENING);
  });
});

describe('server process and MongoDB', () => {
  it.each(['', 'http://user:secreto@host'])(
    'exits with an error that names MONGODB_URI when it is "%s"',
    async (uri) => {
      const { process: started, output } = startServer({
        PORT: String(await findFreePort()),
        MONGODB_URI: uri,
      });
      const [exitCode] = await once(started, 'close');

      expect(exitCode).toBeGreaterThan(0);
      expect(output.stderr).toContain('MONGODB_URI');
      expect(output.stderr).not.toContain('secreto');
    },
  );

  it('exits with an error when MongoDB is not available', async () => {
    const { process: started, output } = startServer({
      PORT: String(await findFreePort()),
      MONGODB_URI: 'mongodb://user:secreto@127.0.0.1:1/yvh',
    });
    const [exitCode] = await once(started, 'close');

    expect(exitCode).toBeGreaterThan(0);
    expect(output.stderr).toContain('Could not connect to MongoDB');
    expect(output.stderr).not.toContain('secreto');
    expect(output.stdout).not.toContain(LISTENING);
  }, 15_000);

  it('keeps the records after a restart', async () => {
    const uri = newDatabaseUri();
    const port = await findFreePort();
    const url = `http://localhost:${port}`;

    const first = await startListening(port, uri);
    await fetch(`${url}/radar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: EXAMPLE,
    });
    const before = await (await fetch(`${url}/audit`)).json();
    expect(await stop(first.process)).toBe(0);

    await startListening(port, uri);
    const after = await (await fetch(`${url}/audit`)).json();

    expect(before).toMatchObject([{ result: { x: 0, y: 40 } }]);
    expect(after).toEqual(before);
  }, 15_000);
});

describe('SIGTERM', () => {
  it('ends the process with code 0', async () => {
    const server = await startListening(await findFreePort());

    expect(await stop(server.process)).toBe(0);
  });

  it('finishes the request in progress before exiting', async () => {
    const port = await findFreePort();
    const server = await startListening(port);
    socket = connect(port, 'localhost');
    // The 100 Continue reply proves that the server is handling the request.
    socket.write(
      [
        'POST /radar HTTP/1.1',
        'Host: localhost',
        'Connection: close',
        'Content-Type: application/json',
        `Content-Length: ${EXAMPLE.length}`,
        'Expect: 100-continue',
        '\r\n',
      ].join('\r\n'),
    );
    const [reply] = await once(socket, 'data');
    expect(String(reply)).toContain('100 Continue');
    socket.write(EXAMPLE.slice(0, 20));

    const exitCode = stop(server.process);
    await waitUntilRefused(port);
    const response = text(socket);
    socket.write(EXAMPLE.slice(20));

    expect(await response).toMatch(
      /^HTTP\/1\.1 200 [^]*\r\n\r\n{"x":0,"y":40}$/,
    );
    expect(await exitCode).toBe(0);
  }, 15_000);
});
