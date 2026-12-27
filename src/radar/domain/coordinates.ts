const ROUNDING_FACTOR = 1e6;

export class Coordinates {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new RangeError('Coordinates must be finite numbers');
    }
  }

  // Rounded to 6 decimals: raw floats break exact limits and real ties.
  get squaredDistance(): number {
    const squared = this.x ** 2 + this.y ** 2;
    return Math.round(squared * ROUNDING_FACTOR) / ROUNDING_FACTOR;
  }
}
