import { describe, expect, it } from "vitest";
import { ArrowSimulation } from "../../app/utils/arrow-simulation";
import { createVortexField } from "../../app/utils/vortex-field";

const options = {
  circulation: 100,
  sinkStrength: 200,
  referenceRadius: 240,
  referenceSpeed: 40,
  coreRadius: 12,
};

describe("vortex field", () => {
  it("has the requested screen-space speed and turns inward counterclockwise", () => {
    const field = createVortexField(options);
    const velocity = field.initialVelocity(240, 0);
    expect(Math.hypot(velocity.x, velocity.y)).toBeCloseTo(40);
    expect(velocity.x).toBeLessThan(0);
    expect(velocity.y).toBeGreaterThan(0);
    expect(field.acceleration(240, 0, 0).x).toBeCloseTo(-(40 ** 2) / 240);
  });

  it("matches acceleration to the change in velocity along the flow", () => {
    const field = createVortexField(options);
    const x = 180;
    const y = -120;
    const velocity = field.initialVelocity(x, y);
    const h = 0.0001;
    const ahead = field.initialVelocity(x + velocity.x * h, y + velocity.y * h);
    const behind = field.initialVelocity(
      x - velocity.x * h,
      y - velocity.y * h,
    );
    const acceleration = field.acceleration(x, y, 0);
    expect(acceleration.x).toBeCloseTo((ahead.x - behind.x) / (2 * h), 5);
    expect(acceleration.y).toBeCloseTo((ahead.y - behind.y) / (2 * h), 5);
  });

  it("curves a moving particle around the center through acceleration integration", () => {
    const field = createVortexField({ ...options, sinkStrength: 0 });
    const simulation = new ArrowSimulation({
      width: 600,
      height: 600,
      maxArrows: 1,
      coreRadius: 12,
      lifetime: [1000, 1000],
      initialVelocity: field.initialVelocity,
    });
    const arrow = simulation.arrows[0]!;
    arrow.x = 240;
    arrow.y = 0;
    arrow.vx = 0;
    arrow.vy = 40;
    arrow.age = 0;
    for (let frame = 1; frame <= 180; frame++) {
      simulation.step(1 / 60, frame / 60, field.acceleration);
    }
    expect(arrow.retiring).toBe(false);
    expect(arrow.x).toBeLessThan(220);
    expect(arrow.y).toBeGreaterThan(100);
    expect(arrow.vx).toBeLessThan(-10);
    expect(Math.abs(Math.hypot(arrow.x, arrow.y) - 240)).toBeLessThan(2);
  });

  it("handles the center and a disabled field without non-finite output", () => {
    for (const field of [
      createVortexField(options),
      createVortexField({ ...options, circulation: 0, sinkStrength: 0 }),
    ]) {
      expect(
        Object.values(field.initialVelocity(0, 0)).every(Number.isFinite),
      ).toBe(true);
      expect(
        Object.values(field.acceleration(0, 0, 0)).every(Number.isFinite),
      ).toBe(true);
    }
  });
});
