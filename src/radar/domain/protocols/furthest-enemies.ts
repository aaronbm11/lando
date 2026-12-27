import type { ScanPoint } from '../scan-point';
import type { OrderingProtocol } from '../targeting-protocol';

export class FurthestEnemies implements OrderingProtocol {
  readonly name = 'furthest-enemies';
  readonly phase = 'ordering';
  readonly incompatibleWith: readonly string[] = [];

  compare(a: ScanPoint, b: ScanPoint): number {
    return b.coordinates.squaredDistance - a.coordinates.squaredDistance;
  }
}
