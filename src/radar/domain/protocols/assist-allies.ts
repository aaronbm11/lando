import type { ScanPoint } from '../scan-point';
import type { PreferenceProtocol } from '../targeting-protocol';

export class AssistAllies implements PreferenceProtocol {
  readonly name = 'assist-allies';
  readonly phase = 'preference';
  readonly incompatibleWith: readonly string[] = [];

  prefers(point: ScanPoint): boolean {
    return point.allies > 0;
  }
}
