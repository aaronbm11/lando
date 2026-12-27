import { loadConfig } from '../../src/config';

describe('loadConfig', () => {
  it('uses port 8888 when PORT is not defined', () => {
    expect(loadConfig({}).port).toBe(8888);
  });

  it.each([
    ['1', 1],
    ['9999', 9999],
    ['65535', 65535],
  ])('accepts PORT=%s', (value, port) => {
    expect(loadConfig({ PORT: value }).port).toBe(port);
  });

  it.each(['abc', '0', '65536', '80.5', ''])('rejects PORT="%s"', (value) => {
    expect(() => loadConfig({ PORT: value })).toThrow(/PORT/);
  });

  it('uses the local MongoDB when MONGODB_URI is not defined', () => {
    expect(loadConfig({}).mongodbUri).toBe('mongodb://localhost:27017/yvh');
  });

  it('accepts a MONGODB_URI', () => {
    const uri = 'mongodb://mongo:27017/yvh';

    expect(loadConfig({ MONGODB_URI: uri }).mongodbUri).toBe(uri);
  });

  it('rejects an empty MONGODB_URI', () => {
    expect(() => loadConfig({ MONGODB_URI: '' })).toThrow(/MONGODB_URI/);
  });
});
