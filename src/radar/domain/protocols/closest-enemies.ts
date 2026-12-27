import type { ScanPoint } from '../scan-point';
import type { OrderingProtocol } from '../targeting-protocol';

export class ClosestEnemies implements OrderingProtocol {
  readonly name = 'closest-enemies';
  readonly phase = 'ordering';
  readonly incompatibleWith: readonly string[] = [];

  compare(a: ScanPoint, b: ScanPoint): number {
    return a.coordinates.squaredDistance - b.coordinates.squaredDistance;
  }
}
