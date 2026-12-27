const DEFAULT_PORT = 8888;
const MAX_PORT = 65535;
const DEFAULT_MONGODB_URI = 'mongodb://localhost:27017/yvh';

export interface Config {
  port: number;
  mongodbUri: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  return {
    port: parsePort(env.PORT),
    mongodbUri: parseMongodbUri(env.MONGODB_URI),
  };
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

function parseMongodbUri(value = DEFAULT_MONGODB_URI): string {
  if (value === '') {
    throw new Error('MONGODB_URI must not be empty');
  }
  return value;
}
