<script setup lang="ts">
import { gsap } from "gsap";

type FieldType = "vortex" | "normal" | "dipole" | "wave";

// These models can be assigned to local refs when their handlers are added.
const canClick = defineModel<boolean>("canClick", { default: false });
const fieldType = defineModel<FieldType>("fieldType", { default: "vortex" });
const points = defineModel<PointField[]>("points", { default: () => [] });

const bgElement = useTemplateRef<HTMLDivElement>("motion-background");
const viewport = shallowRef({
  width: window.innerWidth,
  height: window.innerHeight,
});

// Keep motion in the acceleration field; the simulation handles particle coverage.
const spacing = 60;
const coreRadius = 12;
const fadeDuration = 0.65;
const lifetime: [number, number] = [10, 18];
const normalAcceleration = 20;
const normalEntrySpeed = 20;

function normalCrossingTime() {
  const distance = viewport.value.width * 1.1;
  return (
    (Math.sqrt(normalEntrySpeed ** 2 + 2 * normalAcceleration * distance) -
      normalEntrySpeed) /
    normalAcceleration
  );
}

function createField(): FieldResult {
  switch (fieldType.value) {
    case "vortex": {
      // TODO: Center around mouse
      const vortexConst = 100;
      const sinkConst = 200;
      const flowSpeed = 40;

      return createVortexField({
        circulation: vortexConst,
        sinkStrength: sinkConst,
        referenceRadius:
          Math.min(viewport.value.width, viewport.value.height) / 2,
        referenceSpeed: flowSpeed,
        coreRadius,
      });
    }
    case "normal": {
      // TODO: Point normal based on where mouse is
      return createNormalField({
        direction: { x: 1, y: 0 },
        acceleration: normalAcceleration,
        plateSeparation: viewport.value.width * 1.1,
        entrySpeed: normalEntrySpeed,
      });
    }
    case "dipole": {
      return createDipoleField({
        separation: Math.min(viewport.value.width, viewport.value.height) * 0.5,
        strength: 200_000,
        softening: 40,
      });
    }
    case "wave": {
      return createWaveField({
        amplitude: 7.5,
        wavelength: 600,
        period: 12,
      });
    }
  }
}

const field = computed(() => {
  return withPoints(createField(), canClick.value ? points.value : []);
});

function createSimulation() {
  return new ArrowSimulation({
    ...viewport.value,
    spacing,
    coreRadius: () => (fieldType.value === "vortex" ? coreRadius : 0),
    fadeDuration,
    lifetime: () => {
      // Ordinary stream particles should reach the far edge before expiring.
      if (fieldType.value === "normal") {
        const crossing = normalCrossingTime();
        return [crossing * 2 + fadeDuration, crossing * 3 + fadeDuration];
      }
      return lifetime;
    },
    spawnMode: () => (fieldType.value === "normal" ? "left-edge" : "coverage"),
    // Resolve the current initializer on respawn; existing arrows keep momentum.
    initialVelocity: (x, y) => {
      const velocity = field.value.initialVelocity;
      return typeof velocity === "function" ? velocity(x, y) : velocity;
    },
  });
}

const simulation = shallowRef(createSimulation());
const referenceSpeed = 50;
const minScale = 0.3;
const maxScale = 1.5;
const arrowSize = 16;
let groups: SVGGElement[] = [];
let ready = false;
let disposed = false;
let resizeFrame = 0;

function renderArrows() {
  for (const state of simulation.value.arrows) {
    const element = groups[state.id];
    if (!element) continue;
    const speed = Math.hypot(state.vx, state.vy);
    const angle = (-Math.atan2(state.vy, state.vx) * 180) / Math.PI;
    const scale = Math.max(
      minScale,
      Math.min(maxScale, speed / referenceSpeed),
    );
    // Simulation coordinates are Y-up; SVG coordinates are Y-down.
    element.setAttribute(
      "transform",
      `translate(${state.x} ${-state.y}) rotate(${angle}) scale(${scale})`,
    );
    element.setAttribute("opacity", String(state.opacity));
  }
}

function tick(time: number, deltaMs: number) {
  if (!ready || document.hidden) return;
  simulation.value.step(deltaMs / 1000, time, field.value.acceleration);
  renderArrows();
}

async function bindGroups() {
  // Nuxt's .client wrapper makes the real template available after mounting.
  await nextTick();
  if (disposed || !bgElement.value) return;
  groups = Array.from(bgElement.value.querySelectorAll<SVGGElement>(".arrow"));
  renderArrows();
  ready = true;
}

function onResize() {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(async () => {
    if (disposed) return;
    ready = false;
    viewport.value = { width: window.innerWidth, height: window.innerHeight };
    simulation.value = createSimulation();
    await bindGroups();
  });
}

onMounted(async () => {
  await bindGroups();
  if (disposed) return;
  gsap.ticker.add(tick);
  window.addEventListener("resize", onResize);
});

onUnmounted(() => {
  disposed = true;
  ready = false;
  gsap.ticker.remove(tick);
  window.removeEventListener("resize", onResize);
  cancelAnimationFrame(resizeFrame);
});
</script>

<template>
  <div ref="motion-background" class="flex h-full w-full flex-1">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="text-dark/50 dark:text-light/50"
      :width="viewport.width"
      :height="viewport.height"
      :viewBox="`${-viewport.width / 2} ${-viewport.height / 2} ${viewport.width} ${viewport.height}`"
    >
      <defs>
        <symbol id="arrow-bg" viewBox="0 0 24 24">
          <path
            d="M4 12H20M20 12L16 8M20 12L16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="0.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </symbol>
      </defs>
      <g id="arrows">
        <g
          v-for="arrow in simulation.arrows"
          :key="arrow.id"
          class="arrow"
          opacity="0"
        >
          <use
            href="#arrow-bg"
            :width="arrowSize"
            :height="arrowSize"
            :x="-arrowSize / 2"
            :y="-arrowSize / 2"
          />
        </g>
      </g>
    </svg>
  </div>
</template>
