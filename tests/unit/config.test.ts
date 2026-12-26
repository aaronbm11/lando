import { loadConfig } from '../../src/config';

describe('loadConfig', () => {
  it('uses port 8888 when PORT is not defined', () => {
    expect(loadConfig({})).toEqual({ port: 8888 });
  });

  it.each([
    ['1', 1],
    ['9999', 9999],
    ['65535', 65535],
  ])('accepts PORT=%s', (value, port) => {
    expect(loadConfig({ PORT: value })).toEqual({ port });
  });

  it.each(['abc', '0', '65536', '80.5', ''])('rejects PORT="%s"', (value) => {
    expect(() => loadConfig({ PORT: value })).toThrow(/PORT/);
  });
});
