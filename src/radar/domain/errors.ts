import { DomainError } from '../../shared/domain/domain-error';

export class UnknownProtocolError extends DomainError {
  readonly code = 'UNKNOWN_PROTOCOL';

  // The received name is left out on purpose: errors never echo the input.
  constructor(available: readonly string[]) {
    super(
      `protocols contains an unknown protocol, expected: ${available.join(', ')}`,
    );
  }
}

export class IncompatibleProtocolsError extends DomainError {
  readonly code = 'VALIDATION_ERROR';

  constructor(first: string, second: string) {
    super(`protocols cannot combine ${first} with ${second}`);
  }
}

export class NoTargetAvailableError extends DomainError {
  readonly code = 'NO_TARGET_AVAILABLE';

  constructor() {
    super('No scanned point can be attacked');
  }
}
