const DEFAULT_PORT = 8888;
const MAX_PORT = 65535;

export interface Config {
  port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  return { port: parsePort(env.PORT) };
}

function parsePort(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_PORT;
  }

  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > MAX_PORT) {
    throw new Error(
      `PORT must be an integer between 1 and ${MAX_PORT}, received "${value}"`,
    );
  }
  return port;
}
