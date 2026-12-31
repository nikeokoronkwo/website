import type {
  AccelerationField,
  FieldResult,
  InitialVelocity,
} from "./arrow-simulation";

export type PointField = {
  x: number;
  y: number;
  strength: number;
  softening?: number;
  deflect?: boolean;
};

function pointAccel(point: PointField): AccelerationField {
  return (x, y, _) => {
    const dx = x - point.x;
    const dy = y - point.y;

    const dsquared =
      dx * dx +
      dy * dy +
      (point.softening ? point.softening * point.softening : 0);
    // Direction is undefined exactly at an unsoftened point; do not emit NaN.
    if (dsquared === 0 || point.strength === 0) return { x: 0, y: 0 };
    const k =
      (((point.deflect ?? false) ? 1 : -1) * point.strength) /
      Math.pow(dsquared, 1.5);

    return { x: k * dx, y: k * dy };
  };
}

export function withPoints(
  initialField: FieldResult,
  points: PointField[],
  initialVelocity?: InitialVelocity,
): FieldResult {
  // keep same initial velocity
  const pointAccelFields = points.map(pointAccel);

  const combinedAccel: AccelerationField = (x, y, t) => {
    let ax = 0;
    let ay = 0;
    for (const p of pointAccelFields) {
      const a = p(x, y, t);
      ax += a.x;
      ay += a.y;
    }

    return { x: ax, y: ay };
  };

  // we just change the accel to add
  return {
    initialVelocity: initialVelocity ?? initialField.initialVelocity,
    acceleration: (x, y, t) => {
      const a0 = initialField.acceleration(x, y, t);
      const amod = combinedAccel(x, y, t);

      return { x: a0.x + amod.x, y: a0.y + amod.y };
    },
  };
}
