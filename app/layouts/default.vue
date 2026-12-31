<script setup lang="ts">
const showBackground = ref<boolean>(false);
const points = ref<PointField[]>([]);
const fieldType = ref<"vortex" | "normal" | "dipole" | "wave">(randomField());

function randomField(): "vortex" | "normal" | "dipole" | "wave" {
  const elements: ("vortex" | "normal" | "dipole" | "wave")[] = [
    "vortex",
    "normal",
    // "dipole",
    "wave",
  ];

  const idx = Math.floor(Math.random() * elements.length);

  return elements[idx]!;
}

function addPoint(ev: PointerEvent) {
  if (!showBackground.value) return;

  const x = ev.clientX - window.innerWidth / 2;
  const y = window.innerHeight / 2 - ev.clientY;

  points.value.push({
    x,
    y,
    strength: 200_000,
    softening: 40,
    deflect: true,
  });
}
</script>

<template>
  <div class="isolate flex min-h-dvh flex-col">
    <div class="motion-background pointer-events-none" aria-hidden="true">
      <Transition>
        <MotionBackground
          v-if="showBackground"
          v-model:can-click="showBackground"
          v-model:points="points"
          v-model:field-type="fieldType"
          class="block h-full w-full"
        />
      </Transition>
    </div>

    <AppHeader v-model:show-background="showBackground" />
    <!-- Handle width and other layouts here so we do not have to deal with it later -->
    <main class="flex w-full flex-1 flex-col" @click="addPoint">
      <div class="mx-auto flex w-full max-w-3xl flex-1 flex-col">
        <slot />
      </div>
    </main>

    <AppFooter />
  </div>
</template>

<style lang="css" scoped>
.motion-background {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}

.v-enter-active,
.v-leave-active {
  transition: opacity 0.5s ease;
}

.v-enter-from,
.v-leave-to {
  opacity: 0;
}
</style>
