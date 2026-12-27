import type { ScanPoint } from './scan-point';

const MAX_RANGE = 100;

export const ALWAYS_ACTIVE_FILTERS: readonly ((point: ScanPoint) => boolean)[] =
  [isWithinRange, hasEnemies];

function isWithinRange(point: ScanPoint): boolean {
  return point.coordinates.squaredDistance <= MAX_RANGE ** 2;
}

function hasEnemies(point: ScanPoint): boolean {
  return point.enemies.number > 0;
}
