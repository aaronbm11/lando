import { Router } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { AuditRecordNotFoundError } from '../../src/audit/domain/errors';
import {
  IncompatibleProtocolsError,
  NoTargetAvailableError,
  UnknownProtocolError,
} from '../../src/radar/domain/errors';
import { DomainError } from '../../src/shared/domain/domain-error';
import { RequestValidationError } from '../../src/shared/infrastructure/http/request-validation-error';

function requestThatFailsWith(error: Error) {
  const router = Router();
  router.get('/fails', () => {
    throw error;
  });
  return request(createApp({ routers: [router] })).get('/fails');
}

describe('error translation', () => {
  it.each([
    [new RequestValidationError('scan: is wrong'), 400, 'VALIDATION_ERROR'],
    [new IncompatibleProtocolsError('a', 'b'), 400, 'VALIDATION_ERROR'],
    [new UnknownProtocolError(['a']), 400, 'UNKNOWN_PROTOCOL'],
    [new NoTargetAvailableError(), 404, 'NO_TARGET_AVAILABLE'],
    [new AuditRecordNotFoundError(), 404, 'AUDIT_RECORD_NOT_FOUND'],
  ])('translates %p', async (error, status, code) => {
    const response = await requestThatFailsWith(error);

    expect(response.status).toBe(status);
    expect(response.body).toEqual({ error: { code, message: error.message } });
  });

  it('treats a domain error without a known status as unexpected', async () => {
    class UnmappedError extends DomainError {
      readonly code = 'UNMAPPED';
    }
    const error = new UnmappedError('clave interna 1234');
    const stderr = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const response = await requestThatFailsWith(error);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      });
      expect(stderr).toHaveBeenCalledWith(error);
    } finally {
      stderr.mockRestore();
    }
  });
});
