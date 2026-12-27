import {
  type AuditedRequest,
  type AuditOutcome,
  AuditRecord,
} from '../../audit/domain/audit-record';
import type { AuditRepository } from '../../audit/domain/audit-repository';
import type { Coordinates } from '../domain/coordinates';
import { NoTargetAvailableError } from '../domain/errors';
import type { ProtocolRegistry } from '../domain/protocol-registry';
import type { ScanPoint } from '../domain/scan-point';
import type { TargetSelector } from '../domain/target-selector';

export interface SelectTargetInput {
  protocols: readonly string[];
  scan: readonly ScanPoint[];
  // Opaque: it is only audited, never used to decide.
  originalRequest: unknown;
}

export class SelectTarget {
  constructor(
    private readonly registry: ProtocolRegistry,
    private readonly selector: TargetSelector,
    private readonly auditRepository: AuditRepository,
  ) {}

  // No calculation leaves this method before it is saved.
  async execute(input: SelectTargetInput): Promise<Coordinates> {
    const resolved = this.registry.resolve(input.protocols);

    let target: Coordinates;
    try {
      target = this.selector.select(resolved, input.scan).coordinates;
    } catch (error) {
      if (error instanceof NoTargetAvailableError) {
        const { code, message } = error;
        await this.audit(input, { result: null, error: { code, message } });
      }
      throw error;
    }

    await this.audit(input, { result: { x: target.x, y: target.y } });
    return target;
  }

  private audit(
    { protocols, scan, originalRequest }: SelectTargetInput,
    outcome: AuditOutcome,
  ): Promise<void> {
    const request = toAuditedRequest(protocols, scan);
    return this.auditRepository.save(
      AuditRecord.create({ request, originalRequest, outcome }),
    );
  }
}

function toAuditedRequest(
  protocols: readonly string[],
  scan: readonly ScanPoint[],
): AuditedRequest {
  return {
    protocols: [...new Set(protocols)],
    scan: scan.map(({ coordinates, enemies, allies }) => ({
      coordinates: { x: coordinates.x, y: coordinates.y },
      enemies: { type: enemies.type, number: enemies.number },
      allies,
    })),
  };
}
