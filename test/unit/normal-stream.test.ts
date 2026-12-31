import { describe, expect, it } from "vitest";
import { ArrowSimulation } from "../../app/utils/arrow-simulation";
import { createNormalField } from "../../app/utils/normal-field";

function randomSource() {
  let seed = 123;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function createStream() {
  const width = 1280;
  const field = createNormalField({
    direction: { x: 1, y: 0 },
    acceleration: 20,
    entrySpeed: 20,
    plateSeparation: width * 1.1,
  });
  const simulation = new ArrowSimulation({
    width,
    height: 600,
    spawnMode: "left-edge",
    initialVelocity: field.initialVelocity,
    lifetime: [30, 40],
    random: randomSource(),
  });
  return { field, simulation };
}

describe("normal field stream", () => {
  it("starts with moving arrows across the full padded viewport, including the entry side", () => {
    const { field, simulation } = createStream();
    expect(field.initialVelocity(simulation.minX, 0).x).toBe(20);
    expect(field.acceleration(simulation.minX, 0, 0).x).toBe(20);
    const initialX = simulation.arrows.map((arrow) => arrow.x);
    expect(initialX.some((x) => x < -600)).toBe(true);
    simulation.step(1 / 60, 1 / 60, field.acceleration);
    expect(
      simulation.arrows.every(
        (arrow, i) =>
          arrow.x > initialX[i]! ||
          (arrow.age === 0 && arrow.x === simulation.minX),
      ),
    ).toBe(true);
  });

  it("reuses exiting arrows at the entry edge, with no stationary upstream band or middle-of-screen births", () => {
    const { field, simulation } = createStream();
    const references = [...simulation.arrows];
    const previousAges = simulation.arrows.map((arrow) => arrow.age);
    let births = 0;
    for (let frame = 1; frame <= 1200; frame++) {
      simulation.step(1 / 60, frame / 60, field.acceleration);
      for (const arrow of simulation.arrows) {
        if (arrow.age < previousAges[arrow.id]!) {
          births++;
          expect(arrow.x).toBe(simulation.minX);
          expect(arrow.vx).toBe(20);
          expect(arrow.opacity).toBe(0);
        }
        previousAges[arrow.id] = arrow.age;
        expect(arrow.vx).toBeGreaterThanOrEqual(20);
      }
    }
    expect(births).toBeGreaterThan(simulation.arrows.length);
    expect(simulation.arrows.every((arrow, i) => arrow === references[i])).toBe(
      true,
    );
  });

  it("keeps an expiring arrow moving throughout its fade", () => {
    const simulation = new ArrowSimulation({
      width: 1000,
      height: 600,
      maxArrows: 1,
      initialVelocity: { x: 40, y: 0 },
      random: randomSource(),
    });
    const arrow = simulation.arrows[0]!;
    arrow.x = 100;
    arrow.y = 100;
    arrow.age = arrow.lifetime;
    arrow.opacity = 1;
    simulation.step(1 / 60, 0, () => ({ x: 0, y: 0 }));
    expect(arrow.retiring).toBe(true);
    expect(arrow.x).toBeGreaterThan(100);
    expect(arrow.opacity).toBeGreaterThan(0);
    const previous = arrow.x;
    simulation.step(1 / 60, 1 / 60, () => ({ x: 0, y: 0 }));
    expect(arrow.x).toBeGreaterThan(previous);
  });

  it("reads changed stream, lifetime, and core policies without recreating live arrows", () => {
    let stream = false;
    const simulation = new ArrowSimulation({
      width: 1000,
      height: 600,
      maxArrows: 1,
      coreRadius: () => (stream ? 0 : 12),
      spawnMode: () => (stream ? "left-edge" : "coverage"),
      lifetime: () => (stream ? [30, 40] : [10, 18]),
      initialVelocity: { x: 20, y: 0 },
      random: randomSource(),
    });
    const arrow = simulation.arrows[0]!;
    stream = true;
    arrow.x = 0;
    arrow.y = 0;
    arrow.age = 0;
    simulation.step(1 / 60, 0, () => ({ x: 0, y: 0 }));
    expect(arrow.retiring).toBe(false);
    expect(arrow.x).toBeCloseTo(20 / 60);
    arrow.retiring = true;
    arrow.opacity = 0;
    simulation.step(1 / 60, 1 / 60, () => ({ x: 0, y: 0 }));
    expect(simulation.arrows[0]).toBe(arrow);
    expect(arrow.x).toBe(simulation.minX);
    expect(arrow.lifetime).toBeGreaterThanOrEqual(30);
  });
});
