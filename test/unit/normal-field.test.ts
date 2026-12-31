import { describe, expect, it } from "vitest";
import { ArrowSimulation } from "../../app/utils/arrow-simulation";
import { createNormalField } from "../../app/utils/normal-field";

const options = {
  direction: { x: 1, y: 0 },
  acceleration: 20,
  plateSeparation: 1000,
  entrySpeed: 10,
};

describe("parallel plate field", () => {
  it("is uniform between the plates and zero outside, independently of time", () => {
    const field = createNormalField(options);
    expect(field.acceleration(-400, 0, 0)).toEqual({ x: 20, y: 0 });
    expect(field.acceleration(0, -200, 10)).toEqual({ x: 20, y: 0 });
    expect(field.acceleration(400, 2000, 100)).toEqual({ x: 20, y: 0 });
    expect(field.acceleration(-501, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(field.acceleration(501, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it("initializes velocity from distance to the entry plate", () => {
    const field = createNormalField(options);
    expect(field.initialVelocity(-600, 0).x).toBe(10);
    expect(field.initialVelocity(-500, 0).x).toBe(10);
    expect(field.initialVelocity(0, 0).x).toBeCloseTo(
      Math.sqrt(100 + 2 * 20 * 500),
    );
    expect(field.initialVelocity(500, 0).x).toBeCloseTo(
      Math.sqrt(100 + 2 * 20 * 1000),
    );
    expect(field.initialVelocity(600, 0)).toEqual(
      field.initialVelocity(500, 0),
    );
  });

  it("supports normalized, translated and reversed plate normals", () => {
    const vertical = createNormalField({
      ...options,
      direction: { x: 0, y: 3 },
      center: { x: 50, y: 100 },
    });
    expect(vertical.acceleration(3000, 100, 0)).toEqual({ x: 0, y: 20 });
    expect(vertical.initialVelocity(50, -400)).toEqual({ x: 0, y: 10 });
    expect(vertical.acceleration(50, 601, 0)).toEqual({ x: 0, y: 0 });
    const reversed = createNormalField({
      ...options,
      direction: { x: -1, y: 0 },
    });
    expect(reversed.acceleration(0, 0, 0).x).toBe(-20);
    expect(reversed.initialVelocity(500, 0).x).toBe(-10);
  });

  it("matches spawn velocity to the acceleration along the flow", () => {
    const field = createNormalField(options);
    const velocity = field.initialVelocity(0, 0);
    const h = 0.0001;
    const ahead = field.initialVelocity(h * velocity.x, 0);
    const behind = field.initialVelocity(-h * velocity.x, 0);
    expect((ahead.x - behind.x) / (2 * h)).toBeCloseTo(
      field.acceleration(0, 0, 0).x,
      5,
    );
  });

  it("integrates with the arrow pool without introducing sideways movement", () => {
    const field = createNormalField(options);
    const simulation = new ArrowSimulation({
      width: 1200,
      height: 600,
      maxArrows: 1,
      lifetime: [1000, 1000],
      initialVelocity: field.initialVelocity,
    });
    const arrow = simulation.arrows[0]!;
    arrow.x = -400;
    arrow.y = 80;
    arrow.age = 0;
    const initial = field.initialVelocity(arrow.x, arrow.y);
    arrow.vx = initial.x;
    arrow.vy = initial.y;
    for (let frame = 1; frame <= 60; frame++) {
      simulation.step(1 / 60, frame / 60, field.acceleration);
    }
    expect(arrow.vx).toBeCloseTo(initial.x + 20);
    expect(arrow.x).toBeGreaterThan(-400);
    expect(arrow.y).toBe(80);
    expect(arrow.retiring).toBe(false);
  });

  it("supports a disabled field and rejects undefined geometry", () => {
    const field = createNormalField({
      ...options,
      acceleration: 0,
      entrySpeed: 0,
    });
    expect(field.initialVelocity(0, 0)).toEqual({ x: 0, y: 0 });
    expect(field.acceleration(0, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(() =>
      createNormalField({ ...options, direction: { x: 0, y: 0 } }),
    ).toThrow(RangeError);
    expect(() => createNormalField({ ...options, plateSeparation: 0 })).toThrow(
      RangeError,
    );
    expect(() => createNormalField({ ...options, acceleration: -1 })).toThrow(
      RangeError,
    );
    expect(() => createNormalField({ ...options, entrySpeed: -1 })).toThrow(
      RangeError,
    );
  });
});
