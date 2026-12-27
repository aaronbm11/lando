import type { ErrorRequestHandler } from 'express';
import { DomainError } from '../../domain/domain-error';
import { sendError } from './error-response';
import { RequestValidationError } from './request-validation-error';

const STATUS_BY_DOMAIN_CODE: ReadonlyMap<string, number> = new Map([
  ['VALIDATION_ERROR', 400],
  ['UNKNOWN_PROTOCOL', 400],
  ['NO_TARGET_AVAILABLE', 404],
  ['AUDIT_RECORD_NOT_FOUND', 404],
]);

interface BodyError {
  type?: string;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof RequestValidationError) {
    sendError(res, 400, 'VALIDATION_ERROR', err.message);
    return;
  }
  if (err instanceof DomainError) {
    const status = STATUS_BY_DOMAIN_CODE.get(err.code);
    if (status !== undefined) {
      sendError(res, status, err.code, err.message);
      return;
    }
  }
  if (!isBodyError(err)) {
    console.error(err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Internal server error');
    return;
  }
  if (err.type === 'entity.too.large') {
    sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds 100 kB');
    return;
  }
  sendError(res, 400, 'VALIDATION_ERROR', 'Request body is not readable JSON');
};

// express.json() reports body problems as exposable errors with a 4xx status.
function isBodyError(err: unknown): err is BodyError {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const { status, expose } = err as { status?: unknown; expose?: unknown };
  return (
    expose === true &&
    typeof status === 'number' &&
    status >= 400 &&
    status < 500
  );
}
