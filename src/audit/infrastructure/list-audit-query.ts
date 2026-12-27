import { z } from 'zod';
import { RequestValidationError } from '../../shared/infrastructure/http/request-validation-error';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const listAuditQuery = z.object({
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().min(1).max(MAX_LIMIT))
    .default(DEFAULT_LIMIT),
});

export function parseListAuditQuery(query: unknown): { limit: number } {
  const result = listAuditQuery.safeParse(query);
  if (!result.success) {
    throw new RequestValidationError(
      `limit must be an integer between 1 and ${MAX_LIMIT}`,
    );
  }
  return result.data;
}
