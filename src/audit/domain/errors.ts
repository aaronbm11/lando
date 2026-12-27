import { DomainError } from '../../shared/domain/domain-error';

export class AuditRecordNotFoundError extends DomainError {
  readonly code = 'AUDIT_RECORD_NOT_FOUND';

  constructor() {
    super('Audit record not found');
  }
}
