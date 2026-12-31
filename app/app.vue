<script setup lang="ts">
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { SplitText } from "gsap/SplitText";

import { TanStackDevtools } from '@tanstack/vue-devtools'

// register gsap plugins
gsap.registerPlugin(SplitText, ScrambleTextPlugin);
</script>

<template>
  <NuxtPwaManifest />
  <NuxtLoadingIndicator />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <TanStackDevtools />
</template>
