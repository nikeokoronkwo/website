import { describe, expect, it } from "vitest";
import {
  ArrowSimulation,
  type FieldResult,
} from "../../app/utils/arrow-simulation";
import { createDipoleField } from "../../app/utils/dipole-field";
import { withPoints } from "../../app/utils/point-accel-field";

const options = { separation: 400, strength: 200_000, softening: 40 };
const empty: FieldResult = {
  initialVelocity: { x: 0, y: 0 },
  acceleration: () => ({ x: 0, y: 0 }),
};

describe("shared point acceleration", () => {
  it("uses displacement from the point with opposite attraction and repulsion signs", () => {
    const point = { x: 100, y: 50, strength: 100, softening: 10 };
    const repel = withPoints(empty, [{ ...point, deflect: true }]);
    const attract = withPoints(empty, [{ ...point, deflect: false }]);
    const force = repel.acceleration(120, 50, 0);
    expect(force.x).toBeCloseTo((100 * 20) / 500 ** 1.5);
    expect(force.y).toBe(0);
    expect(attract.acceleration(120, 50, 0).x).toBeCloseTo(-force.x);
  });

  it("keeps an unsoftened or zero-strength point finite at its origin", () => {
    for (const strength of [0, 100]) {
      const field = withPoints(empty, [{ x: 100, y: 50, strength }]);
      expect(field.acceleration(100, 50, 0)).toEqual({ x: 0, y: 0 });
    }
  });
});

describe("dipole field", () => {
  it("adds both opposite poles analytically at their midpoint", () => {
    const field = createDipoleField(options);
    const acceleration = field.acceleration(0, 0, 0);
    expect(acceleration.x).toBeCloseTo(
      (2 * options.strength * 200) / (200 ** 2 + 40 ** 2) ** 1.5,
    );
    expect(acceleration.y).toBe(0);
    expect(field.initialVelocity).toEqual({ x: 0, y: 0 });
  });

  it("is symmetric about its axis and reverses when the axis reverses", () => {
    const field = createDipoleField(options);
    const above = field.acceleration(75, 90, 0);
    const below = field.acceleration(75, -90, 0);
    expect(above.x).toBeCloseTo(below.x);
    expect(above.y).toBeCloseTo(-below.y);
    const reversed = createDipoleField({
      ...options,
      direction: { x: -1, y: 0 },
    });
    expect(reversed.acceleration(0, 0, 0).x).toBeCloseTo(
      -field.acceleration(0, 0, 0).x,
    );
  });

  it("normalizes and translates its axis, with finite forces at either pole", () => {
    const field = createDipoleField({
      ...options,
      center: { x: 80, y: -30 },
      direction: { x: 0, y: 5 },
    });
    const middle = field.acceleration(80, -30, 0);
    expect(middle.x).toBe(0);
    expect(middle.y).toBeGreaterThan(0);
    for (const y of [-230, 170]) {
      expect(
        Object.values(field.acceleration(80, y, 0)).every(Number.isFinite),
      ).toBe(true);
    }
  });

  it("preserves entry velocity and adds interactive points exactly once", () => {
    const velocity = (x: number, y: number) => ({ x: y / 10, y: x / 10 });
    const field = createDipoleField({ ...options, initialVelocity: velocity });
    const composed = withPoints(field, [
      { x: 0, y: 0, strength: 1000, softening: 10, deflect: true },
    ]);
    const base = field.acceleration(100, 0, 0);
    const combined = composed.acceleration(100, 0, 0);
    expect(field.initialVelocity).toBe(velocity);
    expect(composed.initialVelocity).toBe(velocity);
    expect(combined.x).toBeCloseTo(
      base.x + (1000 * 100) / (100 ** 2 + 10 ** 2) ** 1.5,
    );
    expect(combined.y).toBeCloseTo(base.y);
  });

  it("moves a resting particle by integrating acceleration", () => {
    const field = createDipoleField(options);
    const simulation = new ArrowSimulation({
      width: 1000,
      height: 600,
      maxArrows: 1,
      lifetime: [1000, 1000],
      initialVelocity: field.initialVelocity,
    });
    const arrow = simulation.arrows[0]!;
    arrow.x = 0;
    arrow.y = 80;
    arrow.vx = 0;
    arrow.vy = 0;
    arrow.age = 0;
    for (let frame = 1; frame <= 60; frame++) {
      simulation.step(1 / 60, frame / 60, field.acceleration);
    }
    expect(arrow.retiring).toBe(false);
    expect(arrow.x).toBeGreaterThan(0);
    expect(arrow.vx).toBeGreaterThan(0);
  });

  it("handles a disabled dipole and rejects invalid geometry", () => {
    expect(
      createDipoleField({ ...options, strength: 0 }).acceleration(0, 0, 0),
    ).toEqual({ x: 0, y: 0 });
    expect(() =>
      createDipoleField({ ...options, direction: { x: 0, y: 0 } }),
    ).toThrow(RangeError);
    expect(() => createDipoleField({ ...options, separation: 0 })).toThrow(
      RangeError,
    );
    expect(() => createDipoleField({ ...options, softening: -1 })).toThrow(
      RangeError,
    );
  });
});
