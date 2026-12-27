import { Coordinates } from '../../../../src/radar/domain/coordinates';
import { Enemies } from '../../../../src/radar/domain/enemies';
import { ScanPoint } from '../../../../src/radar/domain/scan-point';

export function soldiers(number: number, x: number, y: number, allies = 0) {
  return new ScanPoint(
    new Coordinates(x, y),
    new Enemies('soldier', number),
    allies,
  );
}

export function mechs(number: number, x: number, y: number, allies = 0) {
  return new ScanPoint(
    new Coordinates(x, y),
    new Enemies('mech', number),
    allies,
  );
}
