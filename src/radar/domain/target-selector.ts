import { ALWAYS_ACTIVE_FILTERS } from './always-active-filters';
import { NoTargetAvailableError } from './errors';
import type { ScanPoint } from './scan-point';
import type { TargetingProtocol } from './targeting-protocol';

export class TargetSelector {
  // Expects protocols already resolved by ProtocolRegistry.
  select(
    protocols: readonly TargetingProtocol[],
    scan: readonly ScanPoint[],
  ): ScanPoint {
    const allowed = applyFilters(protocols, scan);
    const preferred = applyPreferences(protocols, allowed);
    const [target] = applyOrdering(protocols, preferred);

    if (!target) {
      throw new NoTargetAvailableError();
    }
    return target;
  }
}

function applyFilters(
  protocols: readonly TargetingProtocol[],
  points: readonly ScanPoint[],
): readonly ScanPoint[] {
  const filters = protocols.filter((protocol) => protocol.phase === 'filter');
  return points.filter(
    (point) =>
      ALWAYS_ACTIVE_FILTERS.every((accepts) => accepts(point)) &&
      filters.every((filter) => filter.accepts(point)),
  );
}

function applyPreferences(
  protocols: readonly TargetingProtocol[],
  points: readonly ScanPoint[],
): readonly ScanPoint[] {
  const preferences = protocols.filter(
    (protocol) => protocol.phase === 'preference',
  );
  return preferences.reduce((candidates, preference) => {
    const preferred = candidates.filter((point) => preference.prefers(point));
    return preferred.length > 0 ? preferred : candidates;
  }, points);
}

function applyOrdering(
  protocols: readonly TargetingProtocol[],
  points: readonly ScanPoint[],
): readonly ScanPoint[] {
  const ordering = protocols.find((protocol) => protocol.phase === 'ordering');
  if (!ordering) {
    return points;
  }
  // The sort is stable, so a full tie keeps the scan order.
  return points.toSorted(
    (a, b) => ordering.compare(a, b) || b.enemies.number - a.enemies.number,
  );
}
