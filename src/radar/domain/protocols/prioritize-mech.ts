import type { ScanPoint } from '../scan-point';
import type { PreferenceProtocol } from '../targeting-protocol';

export class PrioritizeMech implements PreferenceProtocol {
  readonly name = 'prioritize-mech';
  readonly phase = 'preference';
  readonly incompatibleWith: readonly string[] = [];

  prefers(point: ScanPoint): boolean {
    return point.enemies.type === 'mech';
  }
}
