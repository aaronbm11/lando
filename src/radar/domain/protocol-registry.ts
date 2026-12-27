import { IncompatibleProtocolsError, UnknownProtocolError } from './errors';
import type { TargetingProtocol } from './targeting-protocol';

export class ProtocolRegistry {
  private readonly protocols: ReadonlyMap<string, TargetingProtocol>;

  constructor(protocols: readonly TargetingProtocol[]) {
    this.protocols = new Map(
      protocols.map((protocol) => [protocol.name, protocol]),
    );
  }

  // Returns the protocols in registration order, whatever the requested order.
  resolve(names: readonly string[]): TargetingProtocol[] {
    if (names.some((name) => !this.protocols.has(name))) {
      throw new UnknownProtocolError([...this.protocols.keys()]);
    }

    const requested = new Set(names);
    const resolved = [...this.protocols.values()].filter(({ name }) =>
      requested.has(name),
    );
    assertCompatible(resolved);
    return resolved;
  }
}

function assertCompatible(protocols: readonly TargetingProtocol[]): void {
  for (const [index, first] of protocols.entries()) {
    for (const second of protocols.slice(index + 1)) {
      if (areIncompatible(first, second)) {
        throw new IncompatibleProtocolsError(first.name, second.name);
      }
    }
  }
}

function areIncompatible(a: TargetingProtocol, b: TargetingProtocol): boolean {
  // Only one ordering can apply, so two would silently ignore one of them.
  const bothOrder = a.phase === 'ordering' && b.phase === 'ordering';
  return (
    bothOrder ||
    a.incompatibleWith.includes(b.name) ||
    b.incompatibleWith.includes(a.name)
  );
}
