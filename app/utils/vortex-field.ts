import type { AccelerationField, FieldResult } from "./arrow-simulation";

type VortexOptions = {
  circulation: number;
  sinkStrength: number;
  referenceRadius: number;
  referenceSpeed: number;
  coreRadius: number;
};

/**
 * Matching velocity and material acceleration for a steady potential vortex/sink.
 * Positive circulation rotates counterclockwise in the simulation's Y-up axes;
 * positive sink strength draws particles inward. Valid outside the retired core.
 */
export function createVortexField(options: VortexOptions): FieldResult {
  // Preserve the circulation/sink ratio while making speed meaningful in pixels/s.
  const magnitude = Math.hypot(options.circulation, options.sinkStrength);
  const scale =
    magnitude > 0
      ? (2 * Math.PI * options.referenceRadius * options.referenceSpeed) /
        magnitude
      : 0;
  const circulation = options.circulation * scale;
  const sink = options.sinkStrength * scale;
  const coreSquared = Math.max(1, options.coreRadius ** 2);

  function initialVelocity(x: number, y: number) {
    const rSquared = Math.max(coreSquared, x * x + y * y);
    const denominator = 2 * Math.PI * rSquared;
    return {
      x: (-sink * x - circulation * y) / denominator,
      y: (-sink * y + circulation * x) / denominator,
    };
  }

  const acceleration: AccelerationField = (x, y) => {
    const rSquared = Math.max(coreSquared, x * x + y * y);
    const k =
      -(circulation ** 2 + sink ** 2) / (4 * Math.PI ** 2 * rSquared ** 2);
    return { x: k * x, y: k * y };
  };

  return { initialVelocity, acceleration };
}
