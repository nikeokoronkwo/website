import { describe, expect, it } from "vitest";
import {
  ArrowSimulation,
  type AccelerationField,
} from "../../app/utils/arrow-simulation";

function seededRandom() {
  let seed = 42;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function createSimulation() {
  return new ArrowSimulation({
    width: 960,
    height: 600,
    coreRadius: 12,
    random: seededRandom(),
  });
}

function advance(
  simulation: ArrowSimulation,
  seconds: number,
  field: AccelerationField,
) {
  for (let frame = 1; frame <= seconds * 60; frame++) {
    simulation.step(1 / 60, frame / 60, field);
  }
}

function occupiedCells(simulation: ArrowSimulation) {
  return new Set(
    simulation.arrows
      .filter((arrow) => !arrow.retiring)
      .map(
        (arrow) =>
          `${Math.floor((arrow.x - simulation.minX) / 120)}:${Math.floor((arrow.y - simulation.minY) / 120)}`,
      ),
  ).size;
}

describe("arrow recycling", () => {
  it("initializes velocity at the new position on every respawn", () => {
    const velocity = (x: number, y: number) => ({ x: -0.1 * y, y: 0.1 * x });
    const simulation = new ArrowSimulation({
      width: 960,
      height: 600,
      initialVelocity: velocity,
      random: seededRandom(),
    });
    const arrow = simulation.arrows[0]!;
    expect({ x: arrow.vx, y: arrow.vy }).toEqual(velocity(arrow.x, arrow.y));
    arrow.x = simulation.maxX - 1;
    arrow.y = 100;
    arrow.vx = 1000;
    arrow.opacity = 0;
    simulation.step(1 / 60, 1 / 60, () => ({ x: 0, y: 0 }));
    expect(arrow.age).toBe(0);
    expect(arrow.retiring).toBe(false);
    expect({ x: arrow.vx, y: arrow.vy }).toEqual(velocity(arrow.x, arrow.y));
  });

  it("seeds the full area without synchronized grid rows or lifetimes", () => {
    const simulation = createSimulation();
    expect(occupiedCells(simulation)).toBeGreaterThan(35);
    expect(new Set(simulation.arrows.map((arrow) => arrow.y)).size).toBe(
      simulation.arrows.length,
    );
    expect(new Set(simulation.arrows.map((arrow) => arrow.age)).size).toBe(
      simulation.arrows.length,
    );
    expect(
      simulation.arrows.every((arrow) => Math.hypot(arrow.x, arrow.y) >= 12),
    ).toBe(true);
  });

  it("integrates acceleration and preserves momentum between steps", () => {
    const simulation = createSimulation();
    const arrow = simulation.arrows[0]!;
    arrow.x = 100;
    arrow.y = 100;
    arrow.age = 0;
    arrow.vx = 10;
    arrow.vy = -5;
    simulation.step(1 / 60, 1 / 60, () => ({ x: 20, y: 30 }));
    expect(arrow.vx).toBeCloseTo(10 + 20 / 60);
    expect(arrow.vy).toBeCloseTo(-5 + 30 / 60);
    expect(arrow.x).toBeCloseTo(100 + arrow.vx / 60);
  });

  it("fades an exiting arrow before reusing the same state and SVG slot", () => {
    const simulation = createSimulation();
    const arrow = simulation.arrows[0]!;
    arrow.x = simulation.maxX - 1;
    arrow.y = 100;
    arrow.vx = 1000;
    arrow.opacity = 1;
    simulation.step(1 / 60, 1 / 60, () => ({ x: 0, y: 0 }));
    expect(arrow.retiring).toBe(true);
    expect(arrow.opacity).toBeGreaterThan(0);
    expect(arrow.opacity).toBeLessThan(1);
    advance(simulation, 1, () => ({ x: 0, y: 0 }));
    expect(simulation.arrows[0]).toBe(arrow);
    expect(arrow.retiring).toBe(false);
    expect(arrow.vx).toBe(0);
    expect(arrow.age).toBeLessThan(1);
  });

  it.each([
    ["inward", (x: number, y: number) => ({ x: -0.5 * x, y: -0.5 * y })],
    ["outward", (x: number, y: number) => ({ x: 0.5 * x, y: 0.5 * y })],
  ] as const)(
    "maintains coverage and a finite, reusable pool for %s flow",
    (_, field) => {
      const simulation = createSimulation();
      const original = [...simulation.arrows];
      advance(simulation, 30, field);
      expect(simulation.arrows).toHaveLength(original.length);
      expect(
        simulation.arrows.every((arrow, index) => arrow === original[index]),
      ).toBe(true);
      expect(occupiedCells(simulation)).toBeGreaterThan(25);
      for (const arrow of simulation.arrows) {
        expect(
          [arrow.x, arrow.y, arrow.vx, arrow.vy, arrow.opacity].every(
            Number.isFinite,
          ),
        ).toBe(true);
        expect(arrow.x).toBeGreaterThanOrEqual(simulation.minX);
        expect(arrow.x).toBeLessThan(simulation.maxX);
        expect(arrow.y).toBeGreaterThanOrEqual(simulation.minY);
        expect(arrow.y).toBeLessThan(simulation.maxY);
        expect(arrow.opacity).toBeGreaterThanOrEqual(0);
        expect(arrow.opacity).toBeLessThanOrEqual(1);
      }
    },
  );

  it("recycles invalid field output without poisoning SVG coordinates", () => {
    const simulation = createSimulation();
    advance(simulation, 2, () => ({ x: NaN, y: Infinity }));
    expect(
      simulation.arrows.every((arrow) =>
        [arrow.x, arrow.y, arrow.vx, arrow.vy, arrow.opacity].every(
          Number.isFinite,
        ),
      ),
    ).toBe(true);
  });

  it("refreshes stationary arrows too, without repeatedly evaluating a singular core", () => {
    const simulation = createSimulation();
    const arrow = simulation.arrows[0]!;
    arrow.x = 0;
    arrow.y = 0;
    arrow.opacity = 1;
    advance(simulation, 20, (x, y) => {
      expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(12);
      return { x: 0, y: 0 };
    });
    expect(simulation.arrows[0]).toBe(arrow);
    expect(Math.hypot(arrow.x, arrow.y)).toBeGreaterThanOrEqual(12);
    expect(arrow.age).toBeLessThan(arrow.lifetime + 0.65);
  });

  it("limits long frame gaps and caps the SVG pool on large screens", () => {
    const simulation = new ArrowSimulation({
      width: 8000,
      height: 4000,
      random: seededRandom(),
    });
    const arrow = simulation.arrows[0]!;
    arrow.x = 100;
    arrow.y = 100;
    arrow.age = 0;
    simulation.step(300, 300, () => ({ x: 20, y: 0 }));
    expect(arrow.vx).toBeCloseTo(1);
    expect(simulation.arrows.length).toBeLessThanOrEqual(1200);
  });
});
