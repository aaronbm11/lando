import type { ScanPoint } from '../scan-point';
import type { FilterProtocol } from '../targeting-protocol';

export class AvoidMech implements FilterProtocol {
  readonly name = 'avoid-mech';
  readonly phase = 'filter';
  readonly incompatibleWith = ['prioritize-mech'];

  accepts(point: ScanPoint): boolean {
    return point.enemies.type !== 'mech';
  }
}
