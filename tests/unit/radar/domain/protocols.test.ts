import { AssistAllies } from '../../../../src/radar/domain/protocols/assist-allies';
import { AvoidCrossfire } from '../../../../src/radar/domain/protocols/avoid-crossfire';
import { AvoidMech } from '../../../../src/radar/domain/protocols/avoid-mech';
import { ClosestEnemies } from '../../../../src/radar/domain/protocols/closest-enemies';
import { FurthestEnemies } from '../../../../src/radar/domain/protocols/furthest-enemies';
import { PrioritizeMech } from '../../../../src/radar/domain/protocols/prioritize-mech';
import { mechs, soldiers } from './points';

describe('targeting protocols', () => {
  it('avoid-mech filters out mechs', () => {
    const protocol = new AvoidMech();

    expect(protocol.name).toBe('avoid-mech');
    expect(protocol.phase).toBe('filter');
    expect(protocol.accepts(mechs(1, 0, 10))).toBe(false);
    expect(protocol.accepts(soldiers(1, 0, 10))).toBe(true);
  });

  it('avoid-crossfire filters out points with allies', () => {
    const protocol = new AvoidCrossfire();

    expect(protocol.name).toBe('avoid-crossfire');
    expect(protocol.phase).toBe('filter');
    expect(protocol.accepts(soldiers(1, 0, 10, 1))).toBe(false);
    expect(protocol.accepts(soldiers(1, 0, 10))).toBe(true);
  });

  it('prioritize-mech prefers mechs', () => {
    const protocol = new PrioritizeMech();

    expect(protocol.name).toBe('prioritize-mech');
    expect(protocol.phase).toBe('preference');
    expect(protocol.prefers(mechs(1, 0, 10))).toBe(true);
    expect(protocol.prefers(soldiers(1, 0, 10))).toBe(false);
  });

  it('assist-allies prefers points with allies', () => {
    const protocol = new AssistAllies();

    expect(protocol.name).toBe('assist-allies');
    expect(protocol.phase).toBe('preference');
    expect(protocol.prefers(soldiers(1, 0, 10, 1))).toBe(true);
    expect(protocol.prefers(soldiers(1, 0, 10))).toBe(false);
  });

  it('closest-enemies puts the nearest point first', () => {
    const protocol = new ClosestEnemies();
    const near = soldiers(1, 0, 10);
    const far = soldiers(1, 0, -20);

    expect(protocol.name).toBe('closest-enemies');
    expect(protocol.phase).toBe('ordering');
    expect([far, near].sort(protocol.compare)).toEqual([near, far]);
  });

  it('furthest-enemies puts the furthest point first', () => {
    const protocol = new FurthestEnemies();
    const near = soldiers(1, 0, 10);
    const far = soldiers(1, 0, -20);

    expect(protocol.name).toBe('furthest-enemies');
    expect(protocol.phase).toBe('ordering');
    expect([near, far].sort(protocol.compare)).toEqual([far, near]);
  });
});
