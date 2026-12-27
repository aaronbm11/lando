import type { ScanPoint } from '../scan-point';
import type { FilterProtocol } from '../targeting-protocol';

export class AvoidCrossfire implements FilterProtocol {
  readonly name = 'avoid-crossfire';
  readonly phase = 'filter';
  readonly incompatibleWith = ['assist-allies'];

  accepts(point: ScanPoint): boolean {
    return point.allies === 0;
  }
}
