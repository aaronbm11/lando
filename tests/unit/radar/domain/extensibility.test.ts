import { IncompatibleProtocolsError } from '../../../../src/radar/domain/errors';
import { ProtocolRegistry } from '../../../../src/radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from '../../../../src/radar/domain/protocols';
import type { ScanPoint } from '../../../../src/radar/domain/scan-point';
import { TargetSelector } from '../../../../src/radar/domain/target-selector';
import type { FilterProtocol } from '../../../../src/radar/domain/targeting-protocol';
import { mechs, soldiers } from './points';

class AvoidSoldiers implements FilterProtocol {
  readonly name = 'avoid-soldiers';
  readonly phase = 'filter';
  readonly incompatibleWith = ['avoid-mech'];

  accepts(point: ScanPoint): boolean {
    return point.enemies.type !== 'soldier';
  }
}

describe('registering a new protocol', () => {
  const registry = new ProtocolRegistry([
    ...TARGETING_PROTOCOLS,
    new AvoidSoldiers(),
  ]);

  it('is applied by the existing TargetSelector', () => {
    const scan = [soldiers(10, 0, 10), mechs(1, 0, 40), mechs(1, 0, 20)];
    const protocols = registry.resolve(['closest-enemies', 'avoid-soldiers']);

    expect(new TargetSelector().select(protocols, scan)).toBe(scan[2]);
  });

  it.each([
    [['avoid-soldiers', 'avoid-mech']],
    [['avoid-mech', 'avoid-soldiers']],
  ])('is rejected with its incompatible protocol: %j', (names) => {
    expect(() => registry.resolve(names)).toThrow(IncompatibleProtocolsError);
  });
});
