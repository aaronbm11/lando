import { AuditId } from '../../../../src/audit/domain/audit-id';
import { AuditRecordNotFoundError } from '../../../../src/audit/domain/errors';

describe('AuditId', () => {
  it('generates a different valid UUID each time', () => {
    const first = AuditId.generate().value;
    const second = AuditId.generate().value;

    expect(AuditId.parse(first).value).toBe(first);
    expect(second).not.toBe(first);
  });

  it('turns upper case into lower case', () => {
    expect(AuditId.parse('A1111111-1111-4111-8111-111111111111').value).toBe(
      'a1111111-1111-4111-8111-111111111111',
    );
  });

  it.each([
    'abc',
    '123',
    '',
    ' 11111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-1111111111111',
  ])('reports "%s" as a missing record', (text) => {
    expect(() => AuditId.parse(text)).toThrow(AuditRecordNotFoundError);
  });

  it.each(['abc', '123'])('does not echo %s in the message', (text) => {
    expect(() => AuditId.parse(text)).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(text) }),
    );
  });
});
