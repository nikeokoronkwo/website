import type { FieldResult, InitialVelocity } from "./arrow-simulation";
import { withPoints } from "./point-accel-field";

export type DipoleFieldOptions = {
  /** Midpoint of the poles in centered, Y-up simulation coordinates. */
  center?: { x: number; y: number };
  /** Axis from repeller to attractor; normalized internally. */
  direction?: { x: number; y: number };
  separation: number;
  /** Equal magnitude for both poles, in SVG units³/second². */
  strength: number;
  /** Smooths each pole near its center; defaults to 40 SVG units. */
  softening?: number;
  /** Acceleration alone does not specify velocity; defaults to rest. */
  initialVelocity?: InitialVelocity;
};

/** Opposite point forces sharing the same kernel as interactive points. */
export function createDipoleField(options: DipoleFieldOptions): FieldResult {
  const center = options.center ?? { x: 0, y: 0 };
  const direction = options.direction ?? { x: 1, y: 0 };
  const length = Math.hypot(direction.x, direction.y);
  const softening = options.softening ?? 40;
  if (!Number.isFinite(length) || length === 0) {
    throw new RangeError("Dipole direction must be finite and nonzero.");
  }
  if (!Number.isFinite(options.separation) || options.separation <= 0) {
    throw new RangeError("Dipole separation must be finite and positive.");
  }
  if (!Number.isFinite(options.strength) || options.strength < 0) {
    throw new RangeError("Dipole strength must be finite and nonnegative.");
  }
  if (!Number.isFinite(softening) || softening < 0) {
    throw new RangeError("Dipole softening must be finite and nonnegative.");
  }
  if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) {
    throw new RangeError("Dipole center must be finite.");
  }

  const dx = ((direction.x / length) * options.separation) / 2;
  const dy = ((direction.y / length) * options.separation) / 2;
  return withPoints(
    {
      initialVelocity: options.initialVelocity ?? { x: 0, y: 0 },
      acceleration: () => ({ x: 0, y: 0 }),
    },
    [
      {
        x: center.x - dx,
        y: center.y - dy,
        strength: options.strength,
        softening,
        deflect: true,
      },
      {
        x: center.x + dx,
        y: center.y + dy,
        strength: options.strength,
        softening,
        deflect: false,
      },
    ],
  );
}
