<script setup lang="ts">
import { gsap } from "gsap";

const props = defineProps<{
  icon: string;
  hoverIcon?: string;
  hoverColor?: string;
  active: boolean;
}>();

const root = useTemplateRef<HTMLSpanElement>("root");
const baseLayer = useTemplateRef<HTMLSpanElement>("base-layer");
const hoverLayer = useTemplateRef<HTMLSpanElement>("hover-layer");
const swapsIcon = computed(() => Boolean(props.hoverIcon && !props.hoverColor));
let timeline: gsap.core.Timeline | undefined;

function buildTimeline() {
  const element = root.value;
  if (!element) return;

  timeline?.kill();
  element.style.removeProperty("color");
  if (baseLayer.value) gsap.set(baseLayer.value, { opacity: 1 });
  if (hoverLayer.value) gsap.set(hoverLayer.value, { opacity: 0 });

  timeline = gsap.timeline({
    paused: true,
    defaults: { duration: 0.22, ease: "power2.out" },
    onReverseComplete: () => {
      // Restore inheritance for subsequent light/dark mode changes.
      element.style.removeProperty("color");
    },
  });

  if (props.hoverColor) {
    timeline.fromTo(
      element,
      { color: () => getComputedStyle(element.parentElement ?? element).color },
      { color: props.hoverColor, immediateRender: false },
      0,
    );
  } else if (swapsIcon.value && baseLayer.value && hoverLayer.value) {
    // Both layers share the same timeline position and reverse together.
    timeline
      .to(baseLayer.value, { opacity: 0 }, 0)
      .to(hoverLayer.value, { opacity: 1 }, 0);
  }

  updatePlayback();
}

function updatePlayback() {
  if (!timeline || !root.value) return;

  // Refresh color endpoints at rest (or fully hovered) without restarting an
  // in-flight reversal. Function-based colors pick up the current theme.
  if (
    props.hoverColor &&
    (timeline.progress() === 0 || timeline.progress() === 1)
  ) {
    timeline.invalidate();
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    timeline.progress(props.active ? 1 : 0).pause();
    if (!props.active) root.value.style.removeProperty("color");
    return;
  }

  if (props.active) timeline.play();
  else timeline.reverse();
}

watch(() => props.active, updatePlayback, { flush: "post" });
watch(() => [props.icon, props.hoverIcon, props.hoverColor], buildTimeline, {
  flush: "post",
});
onMounted(buildTimeline);
onBeforeUnmount(() => timeline?.kill());
</script>

<template>
  <span
    ref="root"
    class="pointer-events-none relative inline-grid size-8 align-middle"
    aria-hidden="true"
  >
    <span ref="base-layer" class="col-start-1 row-start-1 inline-flex">
      <Icon :name="icon" size="2rem" />
    </span>
    <span
      v-if="swapsIcon && hoverIcon"
      ref="hover-layer"
      class="col-start-1 row-start-1 inline-flex opacity-0"
    >
      <Icon :name="hoverIcon" size="2rem" />
    </span>
  </span>
</template>
