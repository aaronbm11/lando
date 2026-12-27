import { z } from 'zod';
import { RequestValidationError } from '../../shared/infrastructure/http/request-validation-error';
import type { SelectTargetInput } from '../application/select-target';
import { Coordinates } from '../domain/coordinates';
import { Enemies } from '../domain/enemies';
import { ScanPoint } from '../domain/scan-point';

const count = z.number().int().min(0);

const scanPoint = z.object({
  coordinates: z.object({ x: z.number(), y: z.number() }),
  enemies: z.object({ type: z.enum(['soldier', 'mech']), number: count }),
  allies: count.optional(),
});

// Protocol names are not checked here: the domain knows which ones exist.
const radarRequest = z.object({
  protocols: z.preprocess(
    (value) => (typeof value === 'string' ? [value] : value),
    z.array(z.string().min(1)).min(1),
  ),
  scan: z.array(scanPoint),
});

export function parseRadarRequest(
  body: unknown,
): Omit<SelectTargetInput, 'originalRequest'> {
  const result = radarRequest.safeParse(body);
  if (!result.success) {
    throw new RequestValidationError(describeFirstIssue(result.error));
  }

  const { protocols, scan } = result.data;
  return { protocols, scan: scan.map(toScanPoint) };
}

function toScanPoint(point: z.infer<typeof scanPoint>): ScanPoint {
  const { coordinates, enemies, allies } = point;
  return new ScanPoint(
    new Coordinates(coordinates.x, coordinates.y),
    new Enemies(enemies.type, enemies.number),
    allies,
  );
}

function describeFirstIssue({ issues: [issue] }: z.ZodError): string {
  const field = issue.path.join('.') || 'body';
  return `${field}: ${issue.message}`;
}
