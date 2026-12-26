import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { type AddressInfo, createServer, type Server } from 'node:net';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const LISTENING = 'Listening on port';

let child: ChildProcess | undefined;
let blocker: Server | undefined;

afterEach(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGKILL');
    await exited;
  }
  blocker?.close();
  child = undefined;
  blocker = undefined;
});

function startServer(port: string) {
  const output = { stdout: '', stderr: '' };
  const started = spawn(
    process.execPath,
    ['--import', 'tsx', 'src/server.ts'],
    {
      cwd: ROOT,
      env: { ...process.env, PORT: port },
    },
  );
  started.stdout.on('data', (chunk) => (output.stdout += chunk));
  started.stderr.on('data', (chunk) => (output.stderr += chunk));
  child = started;
  return { process: started, output };
}

async function occupyFreePort(): Promise<{ server: Server; port: number }> {
  const server = createServer().listen(0);
  await once(server, 'listening');
  return { server, port: (server.address() as AddressInfo).port };
}

describe('server process', () => {
  it('answers HTTP requests on the configured PORT', async () => {
    const { server, port } = await occupyFreePort();
    server.close();
    await once(server, 'close');

    const { process: started, output } = startServer(String(port));
    await Promise.race([
      once(started.stdout, 'data'),
      once(started, 'close').then(() => {
        throw new Error(`Server exited early: ${output.stderr}`);
      }),
    ]);
    const response = await fetch(`http://localhost:${port}/no-existe`);

    expect(output.stdout).toContain(`${LISTENING} ${port}`);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: { code: 'ROUTE_NOT_FOUND' },
    });
  });

  it('exits with an error that names PORT when it is invalid', async () => {
    const { process: started, output } = startServer('abc');
    const [exitCode] = await once(started, 'close');

    expect(exitCode).toBeGreaterThan(0);
    expect(output.stderr).toContain('PORT must be an integer');
  });

  it('exits with an error when the port is already in use', async () => {
    const { server, port } = await occupyFreePort();
    blocker = server;

    const { process: started, output } = startServer(String(port));
    const [exitCode] = await once(started, 'close');

    expect(exitCode).toBeGreaterThan(0);
    expect(output.stderr).toContain('EADDRINUSE');
    expect(output.stdout).not.toContain(LISTENING);
  });
});
