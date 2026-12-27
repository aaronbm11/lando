export type EnemyType = 'soldier' | 'mech';

export class Enemies {
  constructor(
    readonly type: EnemyType,
    readonly number: number,
  ) {
    if (!Number.isInteger(number) || number < 0) {
      throw new RangeError('Number of enemies must be a non-negative integer');
    }
  }
}
