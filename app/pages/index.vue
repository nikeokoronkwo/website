<script setup lang="ts">
const { t } = useFluent();

// set up head
useHead({
  title: t('home'),
});

// quick links
const quickLinks = [
  {
    name: "GitHub",
    icon: "ph:github-logo-light",
    hoverIcon: "ph:github-logo-bold",
    link: "https://github.com/nikeokoronkwo",
  },
  {
    name: "Bluesky",
    icon: "griddy-icons:bluesky",
    hoverColor: "#1185FE",
    link: "https://x.com/nike_okoronkwo",
  },
  {
    name: "LinkedIn",
    icon: "ph:linkedin-logo-light",
    hoverColor: "#0A66C2",
    hoverIcon: "ph:linkedin-logo-bold",
    link: "https://linkedin.com/in/nikeokoronkwo",
  },
  {
    name: t('source-code'),
    icon: "ph:git-branch-light",
    hoverColor: "#F05032",
    hoverIcon: "ph:git-branch-bold",
    link: "https://github.com/nikeokoronkwo/website",
  },
  {
    name: t("resume"),
    icon: "ph:file-text-light",
    hoverIcon: "ph:file-text-bold",
    action: (_ev: PointerEvent) => {},
  },
];
const hoveredLink = ref<string | null>(null);
const focusedLink = ref<string | null>(null);
</script>

<template>
  <div class="flex flex-1 flex-col items-center justify-center px-8">
    <!-- Name -->
    <span class="py-16 font-mono text-5xl font-bold">Nikechukwu Okoronkwo</span>

    <!-- Quick links -->
    <!-- TODO: Justify spacing for other devices -->
    <div
      class="grid w-full max-w-2xl grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:auto-cols-max xl:grid-flow-col xl:grid-cols-none xl:justify-evenly"
    >
      <div
        v-for="link in quickLinks"
        :key="link.name"
        @pointerenter="hoveredLink = link.name"
        @pointerleave="hoveredLink = null"
        @focusin="focusedLink = link.name"
        @focusout="focusedLink = null"
      >
        <NuxtLink
          v-if="link.link"
          external
          :to="link.link"
          target="_blank"
          rel="noopener noreferrer"
          :title="link.name"
          :aria-label="link.name"
          class="text-dark dark:text-light inline-flex"
        >
          <QuickLinkIcon
            :icon="link.icon"
            :hover-icon="link.hoverIcon"
            :hover-color="link.hoverColor"
            :active="hoveredLink === link.name || focusedLink === link.name"
          />
        </NuxtLink>
        <button
          v-else
          type="button"
          :aria-label="link.name"
          :title="link.name"
          class="text-dark dark:text-light inline-flex"
          @click="link.action"
        >
          <QuickLinkIcon
            :icon="link.icon"
            :hover-icon="link.hoverIcon"
            :hover-color="link.hoverColor"
            :active="hoveredLink === link.name || focusedLink === link.name"
          />
        </button>
      </div>
    </div>
  </div>
</template>

<style lang="css" scoped></style>
