import type { Coordinates } from '../domain/coordinates';
import type { ProtocolRegistry } from '../domain/protocol-registry';
import type { ScanPoint } from '../domain/scan-point';
import type { TargetSelector } from '../domain/target-selector';

export interface SelectTargetInput {
  protocols: readonly string[];
  scan: readonly ScanPoint[];
}

export class SelectTarget {
  constructor(
    private readonly registry: ProtocolRegistry,
    private readonly selector: TargetSelector,
  ) {}

  execute({ protocols, scan }: SelectTargetInput): Coordinates {
    const resolved = this.registry.resolve(protocols);
    return this.selector.select(resolved, scan).coordinates;
  }
}
