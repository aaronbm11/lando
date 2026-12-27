import { withTimeout } from '../../../../src/audit/infrastructure/with-timeout';

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('withTimeout', () => {
  it('returns the result and clears its timer', async () => {
    await expect(withTimeout(Promise.resolve('done'), 5000)).resolves.toBe(
      'done',
    );
    expect(jest.getTimerCount()).toBe(0);
  });

  it('keeps the original error and clears its timer', async () => {
    const failed = Promise.reject(new Error('original'));

    await expect(withTimeout(failed, 5000)).rejects.toThrow('original');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('fails only when the time is over', async () => {
    let settled = false;
    const result = withTimeout(new Promise(() => {}), 5000).finally(() => {
      settled = true;
    });
    const rejection = expect(result).rejects.toThrow('5000 ms');

    await jest.advanceTimersByTimeAsync(4999);
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    await rejection;
  });
});
