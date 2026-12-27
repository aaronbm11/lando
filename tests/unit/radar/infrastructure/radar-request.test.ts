import { parseRadarRequest } from '../../../../src/radar/infrastructure/radar-request';
import { RequestValidationError } from '../../../../src/shared/infrastructure/http/request-validation-error';
import { soldiers } from '../domain/points';

const POINT = {
  coordinates: { x: 0, y: 40 },
  enemies: { type: 'soldier', number: 10 },
};

function messageFor(body: unknown): string {
  try {
    parseRadarRequest(body);
  } catch (error) {
    expect(error).toBeInstanceOf(RequestValidationError);
    return (error as Error).message;
  }
  throw new Error('Expected the request to be rejected');
}

function messageForPoint(point: unknown): string {
  return messageFor({ protocols: ['avoid-mech'], scan: [POINT, point] });
}

describe('parseRadarRequest', () => {
  it('converts the request to domain objects', () => {
    const body = {
      protocols: ['avoid-mech', 'closest-enemies'],
      scan: [POINT, { ...POINT, allies: 3 }],
    };

    expect(parseRadarRequest(body)).toEqual({
      protocols: ['avoid-mech', 'closest-enemies'],
      scan: [soldiers(10, 0, 40), soldiers(10, 0, 40, 3)],
    });
  });

  it('converts a text in protocols to a list', () => {
    const body = { protocols: 'avoid-mech', scan: [] };

    expect(parseRadarRequest(body)).toEqual({
      protocols: ['avoid-mech'],
      scan: [],
    });
  });

  it('leaves unknown protocols to the domain', () => {
    const body = { protocols: ['foo'], scan: [] };

    expect(parseRadarRequest(body).protocols).toEqual(['foo']);
  });

  it.each([[undefined], [null], [[]], ['text']])(
    'rejects the body %j',
    (body) => {
      expect(messageFor(body)).toMatch(/^body: /);
    },
  );

  it.each([
    [undefined, 'protocols'],
    [[], 'protocols'],
    ['', 'protocols.0'],
    [[''], 'protocols.0'],
    [null, 'protocols'],
    [5, 'protocols'],
    [{}, 'protocols'],
    [['avoid-mech', 5], 'protocols.1'],
  ])('rejects protocols %j', (protocols, field) => {
    expect(messageFor({ protocols, scan: [POINT] })).toMatch(
      new RegExp(`^${field}: `),
    );
  });

  it.each([[undefined], [null], [{}], ['scan']])('rejects scan %j', (scan) => {
    expect(messageFor({ protocols: ['avoid-mech'], scan })).toMatch(/^scan: /);
  });

  it.each([
    [undefined, 'coordinates'],
    [{ x: 0 }, 'coordinates.y'],
    [{ x: '0', y: 40 }, 'coordinates.x'],
    [{ x: null, y: 40 }, 'coordinates.x'],
    [{ x: Infinity, y: 40 }, 'coordinates.x'],
  ])('rejects coordinates %p', (coordinates, field) => {
    expect(messageForPoint({ ...POINT, coordinates })).toMatch(
      new RegExp(`^scan\\.1\\.${field}: `),
    );
  });

  it.each([
    [undefined, 'enemies'],
    [{ type: 'tank', number: 10 }, 'enemies.type'],
    [{ type: 'mech', number: -1 }, 'enemies.number'],
    [{ type: 'mech', number: 1.5 }, 'enemies.number'],
    [{ type: 'mech', number: '10' }, 'enemies.number'],
    [{ type: 'mech', number: null }, 'enemies.number'],
    [{ type: 'mech', number: 9007199254740992 }, 'enemies.number'],
  ])('rejects enemies %p', (enemies, field) => {
    expect(messageForPoint({ ...POINT, enemies })).toMatch(
      new RegExp(`^scan\\.1\\.${field}: `),
    );
  });

  it.each([null, -1, 1.5, '3'])('rejects allies %p', (allies) => {
    expect(messageForPoint({ ...POINT, allies })).toMatch(/^scan\.1\.allies: /);
  });

  it('names the field without echoing the received value', () => {
    const message = messageForPoint({
      ...POINT,
      enemies: { type: 'intruso', number: 1 },
    });

    expect(message).toContain('scan.1.enemies.type');
    expect(message).not.toContain('intruso');
  });
});
