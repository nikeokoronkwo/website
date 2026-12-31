import type { AccelerationField, FieldResult } from "./arrow-simulation";

export type NormalFieldOptions = {
  /** Normal to the plates, pointing from entry to exit; normalized internally. */
  direction: { x: number; y: number };
  /** Acceleration magnitude in SVG units/second², corresponding to qE/m. */
  acceleration: number;
  /** Distance between the two parallel plates in SVG units. */
  plateSeparation: number;
  /** Midpoint between the plates; defaults to the screen-centered origin. */
  center?: { x: number; y: number };
  /** Speed at the entry plate in SVG units/second; defaults to zero. */
  entrySpeed?: number;
};

/**
 * Ideal parallel plates: uniform acceleration perpendicular to the plates and
 * zero acceleration outside, ignoring fringing. Reverse direction to reverse
 * the particle's acceleration. Spawn speeds follow v² = entrySpeed² + 2ad.
 * Plates define the field region; they do not implement particle collisions.
 */
export function createNormalField(options: NormalFieldOptions): FieldResult {
  const length = Math.hypot(options.direction.x, options.direction.y);
  const magnitude = options.acceleration;
  const separation = options.plateSeparation;
  const entrySpeed = options.entrySpeed ?? 0;
  const center = options.center ?? { x: 0, y: 0 };

  if (!Number.isFinite(length) || length === 0) {
    throw new RangeError("Plate direction must be finite and nonzero.");
  }
  if (!Number.isFinite(magnitude) || magnitude < 0) {
    throw new RangeError(
      "Acceleration must be finite and nonnegative; reverse direction to reverse the field.",
    );
  }
  if (!Number.isFinite(separation) || separation <= 0) {
    throw new RangeError("Plate separation must be finite and positive.");
  }
  if (!Number.isFinite(entrySpeed) || entrySpeed < 0) {
    throw new RangeError("Entry speed must be finite and nonnegative.");
  }
  if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) {
    throw new RangeError("Plate center must be finite.");
  }

  const nx = options.direction.x / length;
  const ny = options.direction.y / length;

  function distanceFromEntry(x: number, y: number) {
    return (x - center.x) * nx + (y - center.y) * ny + separation / 2;
  }

  function initialVelocity(x: number, y: number) {
    const distance = Math.max(0, Math.min(separation, distanceFromEntry(x, y)));
    const speed = Math.sqrt(entrySpeed ** 2 + 2 * magnitude * distance);
    return { x: nx * speed, y: ny * speed };
  }

  const acceleration: AccelerationField = (x, y) => {
    const distance = distanceFromEntry(x, y);
    const inside = distance >= 0 && distance <= separation;
    return { x: inside ? nx * magnitude : 0, y: inside ? ny * magnitude : 0 };
  };

  return { initialVelocity, acceleration };
}
