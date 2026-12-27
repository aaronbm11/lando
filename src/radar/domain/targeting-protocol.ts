import type { ScanPoint } from './scan-point';

interface BaseProtocol {
  readonly name: string;
  // Declaring a pair in one of its two protocols is enough.
  readonly incompatibleWith: readonly string[];
}

export interface FilterProtocol extends BaseProtocol {
  readonly phase: 'filter';
  accepts(point: ScanPoint): boolean;
}

export interface PreferenceProtocol extends BaseProtocol {
  readonly phase: 'preference';
  prefers(point: ScanPoint): boolean;
}

export interface OrderingProtocol extends BaseProtocol {
  readonly phase: 'ordering';
  compare(a: ScanPoint, b: ScanPoint): number;
}

export type TargetingProtocol =
  FilterProtocol | PreferenceProtocol | OrderingProtocol;
