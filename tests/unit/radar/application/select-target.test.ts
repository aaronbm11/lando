import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { AuditRepository } from '../../../../src/audit/domain/audit-repository';
import { InMemoryAuditRepository } from '../../../../src/audit/infrastructure/in-memory-audit-repository';
import { SelectTarget } from '../../../../src/radar/application/select-target';
import { Coordinates } from '../../../../src/radar/domain/coordinates';
import { Enemies, type EnemyType } from '../../../../src/radar/domain/enemies';
import {
  IncompatibleProtocolsError,
  NoTargetAvailableError,
  UnknownProtocolError,
} from '../../../../src/radar/domain/errors';
import { ProtocolRegistry } from '../../../../src/radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from '../../../../src/radar/domain/protocols';
import { ScanPoint } from '../../../../src/radar/domain/scan-point';
import { TargetSelector } from '../../../../src/radar/domain/target-selector';
import {
  AUDIT_FAILURE,
  FailingAuditRepository,
} from '../../../support/failing-audit-repository';
import { soldiers } from '../domain/points';

let auditRepository: InMemoryAuditRepository;
let selectTarget: SelectTarget;

function selectTargetWith(repository: AuditRepository): SelectTarget {
  return new SelectTarget(
    new ProtocolRegistry(TARGETING_PROTOCOLS),
    new TargetSelector(),
    repository,
  );
}

beforeEach(() => {
  auditRepository = new InMemoryAuditRepository();
  selectTarget = selectTargetWith(auditRepository);
});

const ORIGINAL = { anything: 'as received' };
const TWO_POINTS = [soldiers(10, 0, 40), soldiers(10, 0, 20, 3)];

describe('SelectTarget', () => {
  it('returns the coordinates of the target', async () => {
    const target = await selectTarget.execute({
      protocols: ['closest-enemies'],
      scan: TWO_POINTS,
      originalRequest: ORIGINAL,
    });

    expect(target).toEqual(new Coordinates(0, 20));
  });

  it('audits a calculation with a target', async () => {
    await selectTarget.execute({
      protocols: ['closest-enemies', 'avoid-mech', 'closest-enemies'],
      scan: TWO_POINTS,
      originalRequest: ORIGINAL,
    });

    const records = await auditRepository.findLatest(50);
    expect(records).toHaveLength(1);
    expect(records[0].request).toEqual({
      protocols: ['closest-enemies', 'avoid-mech'],
      scan: [
        {
          coordinates: { x: 0, y: 40 },
          enemies: { type: 'soldier', number: 10 },
          allies: 0,
        },
        {
          coordinates: { x: 0, y: 20 },
          enemies: { type: 'soldier', number: 10 },
          allies: 3,
        },
      ],
    });
    expect(records[0].originalRequest).toBe(ORIGINAL);
    expect(records[0].outcome).toEqual({ result: { x: 0, y: 20 } });
  });

  it('fails if there is no target, and audits the error', async () => {
    const error = new NoTargetAvailableError();

    await expect(
      selectTarget.execute({
        protocols: ['closest-enemies'],
        scan: [],
        originalRequest: ORIGINAL,
      }),
    ).rejects.toThrow(error);

    const records = await auditRepository.findLatest(50);
    expect(records).toHaveLength(1);
    expect(records[0].request).toEqual({
      protocols: ['closest-enemies'],
      scan: [],
    });
    expect(records[0].outcome).toEqual({
      result: null,
      error: { code: 'NO_TARGET_AVAILABLE', message: error.message },
    });
  });

  it.each([
    [['avoid-mech', 'prioritize-mech'], IncompatibleProtocolsError],
    [['foo'], UnknownProtocolError],
  ])('rejects %j without auditing it', async (protocols, error) => {
    await expect(
      selectTarget.execute({ protocols, scan: [], originalRequest: ORIGINAL }),
    ).rejects.toThrow(error);

    expect(await auditRepository.findLatest(50)).toEqual([]);
  });

  it.each([
    ['with a target', TWO_POINTS],
    ['without a target', []],
  ])(
    'fails with the audit error if a calculation %s cannot be saved',
    async (_case, scan) => {
      const failing = selectTargetWith(new FailingAuditRepository());

      await expect(
        failing.execute({
          protocols: ['closest-enemies'],
          scan,
          originalRequest: ORIGINAL,
        }),
      ).rejects.toThrow(AUDIT_FAILURE);
    },
  );
});

interface OfficialRequest {
  protocols: string[];
  scan: {
    coordinates: { x: number; y: number };
    enemies: { type: EnemyType; number: number };
    allies?: number;
  }[];
}

const OFFICIAL_CASES = path.resolve(
  __dirname,
  '../../../official/test_cases.txt',
);

describe('official cases', () => {
  const cases = readFileSync(OFFICIAL_CASES, 'utf8')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line, index) => {
      const [input, expected] = line.split('|');
      return { number: index + 1, input, expected };
    });

  it('reads the 13 cases', () => {
    expect(cases).toHaveLength(13);
  });

  it.each(cases)('passes case $number', async ({ input, expected }) => {
    const { protocols, scan } = JSON.parse(input) as OfficialRequest;
    const points = scan.map(
      ({ coordinates, enemies, allies }) =>
        new ScanPoint(
          new Coordinates(coordinates.x, coordinates.y),
          new Enemies(enemies.type, enemies.number),
          allies,
        ),
    );

    const { x, y } = await selectTarget.execute({
      protocols,
      scan: points,
      originalRequest: JSON.parse(input),
    });

    expect({ x, y }).toEqual(JSON.parse(expected));
  });
});
