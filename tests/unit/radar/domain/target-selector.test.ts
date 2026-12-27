import { NoTargetAvailableError } from '../../../../src/radar/domain/errors';
import { ProtocolRegistry } from '../../../../src/radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from '../../../../src/radar/domain/protocols';
import type { ScanPoint } from '../../../../src/radar/domain/scan-point';
import { TargetSelector } from '../../../../src/radar/domain/target-selector';
import { mechs, soldiers } from './points';

const registry = new ProtocolRegistry(TARGETING_PROTOCOLS);
const selector = new TargetSelector();

function targetOf(names: string[], scan: ScanPoint[]): [number, number] {
  const { x, y } = selector.select(registry.resolve(names), scan).coordinates;
  return [x, y];
}

function expectNoTarget(names: string[], scan: ScanPoint[]): void {
  expect(() => targetOf(names, scan)).toThrow(NoTargetAvailableError);
}

function expectSameTargetInBothOrders(
  names: string[],
  scan: ScanPoint[],
  target: [number, number],
): void {
  expect(targetOf(names, scan)).toEqual(target);
  expect(targetOf([...names].reverse(), scan)).toEqual(target);
}

describe('points without enemies', () => {
  it('skips the closest point if it has no enemies', () => {
    const scan = [soldiers(0, 0, 10), soldiers(5, 0, 40)];

    expect(targetOf(['closest-enemies'], scan)).toEqual([0, 40]);
  });

  it('does not count 0 mechs as a mech', () => {
    const scan = [mechs(0, 0, 10), soldiers(5, 0, 40)];

    expect(targetOf(['prioritize-mech'], scan)).toEqual([0, 40]);
  });

  it('has no target if no point has enemies', () => {
    expectNoTarget(['closest-enemies'], [soldiers(0, 0, 10), mechs(0, 0, 40)]);
  });
});

describe('filter protocols', () => {
  it('avoid-mech picks the soldiers', () => {
    const scan = [mechs(1, 0, 10), soldiers(10, 0, 40)];

    expect(targetOf(['avoid-mech'], scan)).toEqual([0, 40]);
  });

  it('avoid-mech has no target if there are only mechs', () => {
    expectNoTarget(['avoid-mech'], [mechs(1, 0, 10)]);
  });

  it('avoid-crossfire picks the point without allies', () => {
    const scan = [soldiers(10, 5, 35, 3), soldiers(20, 35, 5)];

    expect(targetOf(['avoid-crossfire'], scan)).toEqual([35, 5]);
  });

  it('avoid-crossfire has no target if every point has allies', () => {
    expectNoTarget(['avoid-crossfire'], [soldiers(10, 5, 35, 1)]);
  });
});

describe('preference protocols', () => {
  it('prioritize-mech picks the mech', () => {
    const scan = [soldiers(10, 0, 40), mechs(1, 0, 80)];

    expect(targetOf(['prioritize-mech'], scan)).toEqual([0, 80]);
  });

  it('assist-allies picks the point with allies', () => {
    const scan = [soldiers(20, 35, 5), soldiers(10, 5, 35, 3)];

    expect(targetOf(['assist-allies'], scan)).toEqual([5, 35]);
  });

  it.each(['prioritize-mech', 'assist-allies'])(
    '%s discards nothing if no point matches',
    (name) => {
      const scan = [soldiers(10, 0, 40), soldiers(5, 0, 20)];

      expect(targetOf([name], scan)).toEqual([0, 40]);
    },
  );

  it('prioritize-mech ignores a mech out of range', () => {
    const scan = [mechs(1, 0, 150), soldiers(10, 0, 40)];

    expect(targetOf(['prioritize-mech'], scan)).toEqual([0, 40]);
  });
});

describe('precedence between preferences', () => {
  const names = ['assist-allies', 'prioritize-mech'];

  it('picks the mech with allies', () => {
    const scan = [soldiers(10, 0, 10, 3), mechs(1, 0, 20), mechs(1, 0, 30, 2)];

    expectSameTargetInBothOrders(names, scan, [0, 30]);
  });

  it('picks a mech without allies over soldiers with allies', () => {
    const scan = [soldiers(10, 0, 10, 3), mechs(1, 0, 20)];

    expectSameTargetInBothOrders(names, scan, [0, 20]);
  });
});

describe('phases', () => {
  it('applies filters before preferences', () => {
    const scan = [mechs(1, 0, 10, 5), soldiers(10, 0, 40)];

    expectSameTargetInBothOrders(
      ['prioritize-mech', 'avoid-crossfire'],
      scan,
      [0, 40],
    );
  });

  it('applies preferences before ordering', () => {
    const scan = [
      soldiers(10, 0, 10),
      soldiers(10, 0, 60, 2),
      soldiers(10, 0, 30, 4),
    ];

    expectSameTargetInBothOrders(
      ['closest-enemies', 'assist-allies'],
      scan,
      [0, 30],
    );
  });
});

describe('without an ordering protocol', () => {
  it('picks the first valid point of the scan', () => {
    const scan = [mechs(1, 0, 5), soldiers(5, 0, 50), soldiers(50, 0, 10)];

    expect(targetOf(['avoid-mech'], scan)).toEqual([0, 50]);
  });
});

describe('maximum range', () => {
  it.each([
    [60, 80],
    [-60, -80],
    [7.584, 99.712],
  ])('accepts (%d,%d), at exactly 100', (x, y) => {
    expect(targetOf(['closest-enemies'], [soldiers(10, x, y)])).toEqual([x, y]);
  });

  it.each([
    [60, 80.01],
    [-100.01, 0],
  ])('rejects (%d,%d), just over 100', (x, y) => {
    expectNoTarget(['closest-enemies'], [soldiers(10, x, y)]);
  });

  it('furthest-enemies picks the furthest point within range', () => {
    const scan = [
      soldiers(10, 0, 101),
      soldiers(10, 0, 90),
      soldiers(10, 0, 20),
    ];

    expect(targetOf(['furthest-enemies'], scan)).toEqual([0, 90]);
  });
});

describe('ordering protocols', () => {
  it('closest-enemies picks the nearest point', () => {
    const scan = [soldiers(10, 5, 35), soldiers(20, 10, 30)];

    expect(targetOf(['closest-enemies'], scan)).toEqual([10, 30]);
  });

  it('furthest-enemies picks the furthest point', () => {
    const scan = [soldiers(20, 10, 30), soldiers(10, 5, 35)];

    expect(targetOf(['furthest-enemies'], scan)).toEqual([5, 35]);
  });

  it('measures distance with negative coordinates', () => {
    const scan = [soldiers(10, -50, -50), soldiers(10, 0, 20)];

    expect(targetOf(['closest-enemies'], scan)).toEqual([0, 20]);
  });
});

describe('distance ties', () => {
  it('closest-enemies picks the point with more enemies', () => {
    const scan = [soldiers(10, 30, 40), soldiers(20, 0, 50)];

    expect(targetOf(['closest-enemies'], scan)).toEqual([0, 50]);
  });

  it('furthest-enemies picks the point with more enemies', () => {
    const scan = [
      soldiers(10, 30, 40),
      soldiers(20, 0, 50),
      soldiers(90, 0, 10),
    ];

    expect(targetOf(['furthest-enemies'], scan)).toEqual([0, 50]);
  });

  it('keeps the scan order if the tie persists', () => {
    const scan = [soldiers(10, 30, 40), soldiers(10, 0, 50)];

    expect(targetOf(['closest-enemies'], scan)).toEqual([30, 40]);
  });

  it('detects ties between decimal coordinates', () => {
    const scan = [soldiers(10, 0.1, 0.7), soldiers(20, 0.5, 0.5)];

    expect(targetOf(['closest-enemies'], scan)).toEqual([0.5, 0.5]);
  });
});
