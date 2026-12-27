import { AuditRecordNotFoundError } from './errors';

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export class AuditId {
  private constructor(readonly value: string) {}

  static generate(): AuditId {
    return new AuditId(crypto.randomUUID());
  }

  // No record can have a malformed id, so it is reported as a missing record.
  static parse(text: string): AuditId {
    const value = text.toLowerCase();
    if (!UUID.test(value)) {
      throw new AuditRecordNotFoundError();
    }
    return new AuditId(value);
  }
}
