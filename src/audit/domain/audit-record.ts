import { AuditId } from './audit-id';

export interface AuditedPoint {
  readonly coordinates: { readonly x: number; readonly y: number };
  readonly enemies: { readonly type: string; readonly number: number };
  readonly allies: number;
}

export interface AuditedRequest {
  readonly protocols: readonly string[];
  readonly scan: readonly AuditedPoint[];
}

export type AuditOutcome =
  | {
      readonly result: { readonly x: number; readonly y: number };
      readonly error?: undefined;
    }
  | {
      readonly result: null;
      readonly error: { readonly code: string; readonly message: string };
    };

export interface AuditedCalculation {
  readonly request: AuditedRequest;
  readonly originalRequest: unknown;
  readonly outcome: AuditOutcome;
}

export class AuditRecord implements AuditedCalculation {
  readonly request: AuditedRequest;
  readonly originalRequest: unknown;
  readonly outcome: AuditOutcome;

  constructor(
    readonly id: AuditId,
    readonly createdAt: Date,
    calculation: AuditedCalculation,
  ) {
    this.request = calculation.request;
    this.originalRequest = calculation.originalRequest;
    this.outcome = calculation.outcome;
  }

  static create(calculation: AuditedCalculation): AuditRecord {
    return new AuditRecord(AuditId.generate(), new Date(), calculation);
  }
}
