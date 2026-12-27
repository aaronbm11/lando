import type { Coordinates } from './coordinates';
import type { Enemies } from './enemies';

export class ScanPoint {
  constructor(
    readonly coordinates: Coordinates,
    readonly enemies: Enemies,
    readonly allies = 0,
  ) {
    if (!Number.isInteger(allies) || allies < 0) {
      throw new RangeError('Number of allies must be a non-negative integer');
    }
  }
}
