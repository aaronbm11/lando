import {
  IncompatibleProtocolsError,
  UnknownProtocolError,
} from '../../../../src/radar/domain/errors';
import { ProtocolRegistry } from '../../../../src/radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from '../../../../src/radar/domain/protocols';
import type { OrderingProtocol } from '../../../../src/radar/domain/targeting-protocol';

const registry = new ProtocolRegistry(TARGETING_PROTOCOLS);

function resolvedNames(names: string[]): string[] {
  return registry.resolve(names).map(({ name }) => name);
}

function errorOf(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  throw new Error('Expected an error');
}

describe('ProtocolRegistry', () => {
  it.each([
    [['assist-allies', 'prioritize-mech']],
    [['prioritize-mech', 'assist-allies']],
  ])('resolves %j in registration order', (names) => {
    expect(resolvedNames(names)).toEqual(['prioritize-mech', 'assist-allies']);
  });

  it('ignores duplicates', () => {
    expect(resolvedNames(['closest-enemies', 'closest-enemies'])).toEqual([
      'closest-enemies',
    ]);
  });

  it.each(['foo', 'Avoid-Mech', 'constructor'])(
    'rejects the unknown protocol %s without echoing it',
    (name) => {
      const error = errorOf(() => registry.resolve(['closest-enemies', name]));

      expect(error).toBeInstanceOf(UnknownProtocolError);
      expect(error).toMatchObject({ code: 'UNKNOWN_PROTOCOL' });
      const { message } = error as Error;
      expect(message).not.toContain(name);
      expect(message).toContain('protocols');
      for (const available of TARGETING_PROTOCOLS) {
        expect(message).toContain(available.name);
      }
    },
  );

  function expectIncompatible(
    target: ProtocolRegistry,
    names: string[],
    pair: string[],
  ): void {
    const error = errorOf(() => target.resolve(names));

    expect(error).toBeInstanceOf(IncompatibleProtocolsError);
    expect(error).toMatchObject({ code: 'VALIDATION_ERROR' });
    for (const name of pair) {
      expect((error as Error).message).toContain(name);
    }
  }

  it.each([
    ['closest-enemies', 'furthest-enemies'],
    ['avoid-mech', 'prioritize-mech'],
    ['avoid-crossfire', 'assist-allies'],
  ])('rejects %s with %s in both orders', (first, second) => {
    expectIncompatible(registry, [first, second], [first, second]);
    expectIncompatible(registry, [second, first], [first, second]);
  });

  it('rejects an incompatible pair next to another protocol', () => {
    expectIncompatible(
      registry,
      ['avoid-mech', 'closest-enemies', 'prioritize-mech'],
      ['avoid-mech', 'prioritize-mech'],
    );
  });

  it('rejects two ordering protocols even if neither declares it', () => {
    const mostEnemies: OrderingProtocol = {
      name: 'most-enemies',
      phase: 'ordering',
      incompatibleWith: [],
      compare: (a, b) => b.enemies.number - a.enemies.number,
    };
    const extended = new ProtocolRegistry([
      ...TARGETING_PROTOCOLS,
      mostEnemies,
    ]);
    const pair = ['closest-enemies', 'most-enemies'];

    expectIncompatible(extended, pair, pair);
    expectIncompatible(extended, [...pair].reverse(), pair);
  });

  it('reports an unknown protocol before an incompatible pair', () => {
    expect(
      errorOf(() =>
        registry.resolve(['closest-enemies', 'furthest-enemies', 'foo']),
      ),
    ).toBeInstanceOf(UnknownProtocolError);
  });
});
