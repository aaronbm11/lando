import { Coordinates } from '../../../../src/radar/domain/coordinates';
import { Enemies } from '../../../../src/radar/domain/enemies';
import { ScanPoint } from '../../../../src/radar/domain/scan-point';

describe('Coordinates', () => {
  it.each([
    [NaN, 0],
    [0, Infinity],
    [-Infinity, 0],
  ])('rejects (%d,%d)', (x, y) => {
    expect(() => new Coordinates(x, y)).toThrow(RangeError);
  });

  it.each([
    [60, 80],
    [-60, -80],
    [7.584, 99.712],
  ])('has a squared distance of exactly 10000 at (%d,%d)', (x, y) => {
    expect(new Coordinates(x, y).squaredDistance).toBe(10_000);
  });

  it('gives the same squared distance to equidistant decimals', () => {
    expect(new Coordinates(0.1, 0.7).squaredDistance).toBe(
      new Coordinates(0.5, 0.5).squaredDistance,
    );
  });
});

describe('Enemies', () => {
  it('accepts 0', () => {
    expect(new Enemies('mech', 0).number).toBe(0);
  });

  it.each([-1, 1.5, NaN, Infinity])('rejects a number of %d', (number) => {
    expect(() => new Enemies('soldier', number)).toThrow(RangeError);
  });
});

describe('ScanPoint', () => {
  const coordinates = new Coordinates(0, 40);
  const enemies = new Enemies('soldier', 10);

  it('has 0 allies by default', () => {
    expect(new ScanPoint(coordinates, enemies).allies).toBe(0);
  });

  it.each([-1, 1.5, NaN, Infinity])('rejects %d allies', (allies) => {
    expect(() => new ScanPoint(coordinates, enemies, allies)).toThrow(
      RangeError,
    );
  });
});
