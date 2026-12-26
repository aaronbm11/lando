import { Router } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';

describe('error format', () => {
  it('returns JSON with only error.code and error.message', async () => {
    const response = await request(createApp({ routers: [] })).get(
      '/no-existe',
    );

    expect(response.type).toBe('application/json');
    expect(response.body).toEqual({
      error: {
        code: expect.stringMatching(/.+/),
        message: expect.stringMatching(/.+/),
      },
    });
  });
});

describe('unknown route', () => {
  it('returns 404 ROUTE_NOT_FOUND for an unknown path', async () => {
    const response = await request(createApp({ routers: [] })).get(
      '/no-existe',
    );

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('returns 404 ROUTE_NOT_FOUND for an unexpected method', async () => {
    const router = Router();
    router.get('/conocida', (_req, res) => {
      res.sendStatus(204);
    });
    const app = createApp({ routers: [router] });

    expect((await request(app).get('/conocida')).status).toBe(204);
    const response = await request(app).put('/conocida');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

function postJson(
  path: string,
  body: string,
  headers: Record<string, string> = {},
) {
  return request(createApp({ routers: [] }))
    .post(path)
    .set({ 'Content-Type': 'application/json', ...headers })
    .send(body);
}

describe('unreadable body', () => {
  it.each(['/radar', '/no-existe'])(
    'returns 400 VALIDATION_ERROR for malformed JSON sent to %s',
    async (path) => {
      const response = await postJson(path, '{"scan":');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('does not echo the received body in the message', async () => {
    const response = await postJson('/radar', '{"clave":secreto}');

    expect(response.status).toBe(400);
    expect(response.body.error.message).not.toContain('secreto');
  });

  it.each([
    ['charset', { 'Content-Type': 'application/json; charset=latin1' }],
    ['encoding', { 'Content-Encoding': 'foo' }],
  ])(
    'returns 400 VALIDATION_ERROR for an unsupported %s',
    async (_case, headers) => {
      const response = await postJson('/radar', '{}', headers);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    },
  );
});

describe('body size limit', () => {
  function jsonOfSize(bytes: number): string {
    const wrapper = '{"a":""}';
    return `{"a":"${'x'.repeat(bytes - wrapper.length)}"}`;
  }

  it('returns 413 PAYLOAD_TOO_LARGE for 102401 bytes', async () => {
    const body = jsonOfSize(102_401);
    expect(Buffer.byteLength(body)).toBe(102_401);

    const response = await postJson('/radar', body);

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('accepts exactly 102400 bytes', async () => {
    const body = jsonOfSize(102_400);
    expect(Buffer.byteLength(body)).toBe(102_400);

    const response = await postJson('/no-existe', body);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

describe('unexpected error', () => {
  const SECRET = 'clave interna 1234';
  let stderr: jest.SpyInstance;

  beforeEach(() => {
    stderr = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    stderr.mockRestore();
  });

  function appWithFailingRoutes() {
    const router = Router();
    router.get('/sync', () => {
      throw new Error(SECRET);
    });
    router.get('/async', () => Promise.reject(new Error(SECRET)));
    router.get('/started', (_req, res) => {
      res.write('partial');
      throw new Error(SECRET);
    });
    return createApp({ routers: [router] });
  }

  it.each(['/sync', '/async'])(
    'returns a generic 500 INTERNAL_ERROR for %s',
    async (path) => {
      const response = await request(appWithFailingRoutes()).get(path);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      });
      expect(response.text).not.toContain(SECRET);
    },
  );

  it('writes the original error to the error output', async () => {
    await request(appWithFailingRoutes()).get('/sync');

    expect(stderr).toHaveBeenCalledWith(
      expect.objectContaining({ message: SECRET }),
    );
  });

  it('closes the connection if the response had already started', async () => {
    await expect(
      request(appWithFailingRoutes()).get('/started'),
    ).rejects.toThrow();
  });
});
