<script setup lang="ts">
const showBackground = defineModel<boolean>("showBackground", {
  default: false,
});
</script>

<template>
  <header
    class="mx-auto my-auto flex w-full flex-row items-center justify-between p-8"
  >
    <!-- Two components: a drop down button that overlays when clicked, and some other items like color changing and stuff -->
    <div></div>
    <div class="flex flex-row items-center justify-evenly space-x-4">
      <span class="inline-flex size-8 items-center justify-center">
        <ColorScheme>
          <template #placeholder>
            <span
              role="status"
              class="inline-flex size-8 items-center justify-center"
            >
              <Icon
                name="ph:spinner-gap-light"
                size="2rem"
                class="motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span class="sr-only">Loading color scheme</span>
            </span>
          </template>
          <button
            type="button"
            :aria-label="`Switch to ${$colorMode.value === 'dark' ? 'light' : 'dark'} mode`"
            :title="`Switch to ${$colorMode.value === 'dark' ? 'light' : 'dark'} mode`"
            class="flex size-8 items-center justify-center"
            @click="
              $colorMode.preference =
                $colorMode.value === 'light' ? 'dark' : 'light'
            "
          >
            <Icon
              :name="
                $colorMode.value === 'dark' ? 'ph:sun-light' : 'ph:moon-light'
              "
              size="2rem"
              aria-hidden="true"
            />
          </button>
        </ColorScheme>
      </span>
      <button
        type="button"
        :aria-pressed="showBackground"
        :aria-label="`${showBackground ? 'Hide' : 'Show'} Background`"
        :title="`${showBackground ? 'Hide' : 'Show'} Background`"
        class="text-dark dark:text-light flex items-center justify-center"
        @click="showBackground = !showBackground"
      >
        <QuickLinkIcon
          icon="ph:image-light"
          hover-icon="ph:image-fill"
          :active="showBackground"
        />
      </button>
    </div>
  </header>
</template>
