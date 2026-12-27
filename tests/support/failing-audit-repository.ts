import type { AuditRepository } from '../../src/audit/domain/audit-repository';

export const AUDIT_FAILURE = 'clave interna 1234';

export class FailingAuditRepository implements AuditRepository {
  save(): Promise<never> {
    return fail();
  }

  findLatest(): Promise<never> {
    return fail();
  }

  findById(): Promise<never> {
    return fail();
  }

  delete(): Promise<never> {
    return fail();
  }
}

function fail(): Promise<never> {
  return Promise.reject(new Error(AUDIT_FAILURE));
}
