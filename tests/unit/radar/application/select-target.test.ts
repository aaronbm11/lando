import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SelectTarget } from '../../../../src/radar/application/select-target';
import { Coordinates } from '../../../../src/radar/domain/coordinates';
import { Enemies, type EnemyType } from '../../../../src/radar/domain/enemies';
import {
  IncompatibleProtocolsError,
  NoTargetAvailableError,
} from '../../../../src/radar/domain/errors';
import { ProtocolRegistry } from '../../../../src/radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from '../../../../src/radar/domain/protocols';
import { ScanPoint } from '../../../../src/radar/domain/scan-point';
import { TargetSelector } from '../../../../src/radar/domain/target-selector';
import { soldiers } from '../domain/points';

const selectTarget = new SelectTarget(
  new ProtocolRegistry(TARGETING_PROTOCOLS),
  new TargetSelector(),
);

describe('SelectTarget', () => {
  it('returns the coordinates of the target', () => {
    const target = selectTarget.execute({
      protocols: ['closest-enemies'],
      scan: [soldiers(10, 0, 40), soldiers(10, 0, 20)],
    });

    expect(target).toEqual(new Coordinates(0, 20));
  });

  it('fails if there is no target', () => {
    expect(() =>
      selectTarget.execute({ protocols: ['closest-enemies'], scan: [] }),
    ).toThrow(NoTargetAvailableError);
  });

  it('rejects incompatible protocols even if the scan is empty', () => {
    expect(() =>
      selectTarget.execute({
        protocols: ['avoid-mech', 'prioritize-mech'],
        scan: [],
      }),
    ).toThrow(IncompatibleProtocolsError);
  });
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

  it.each(cases)('passes case $number', ({ input, expected }) => {
    const { protocols, scan } = JSON.parse(input) as OfficialRequest;
    const points = scan.map(
      ({ coordinates, enemies, allies }) =>
        new ScanPoint(
          new Coordinates(coordinates.x, coordinates.y),
          new Enemies(enemies.type, enemies.number),
          allies,
        ),
    );

    const { x, y } = selectTarget.execute({ protocols, scan: points });

    expect({ x, y }).toEqual(JSON.parse(expected));
  });
});
