import { defineNuxtPlugin, useRequestURL, useRuntimeConfig } from "#imports";
import { updateSiteConfig } from "#site-config/app";
import { computed, shallowRef, watch } from "vue";
import { getFluentBundles, useFluentLocale } from "./composables";
import { resolveFluentSiteConfig, type FluentSiteConfig } from "./site-config";

export default defineNuxtPlugin({
  name: "fluent:site-config",
  dependsOn: ["fluent", "nuxt-site-config:init"],
  setup(nuxtApp) {
    const config = useRuntimeConfig().public.fluent as FluentSiteConfig;
    const { locale } = useFluentLocale();
    const protocol = useRequestURL().protocol;
    const resolve = () =>
      resolveFluentSiteConfig(
        config,
        locale.value,
        getFluentBundles(locale.value),
        protocol,
      );
    const values = shallowRef(resolve());
    // Site Config's stack is not reactive itself. Keep refs in a single entry
    // so existing SEO consumers observe locale changes without rereading it.
    updateSiteConfig({
      _context: "fluent",
      _priority: values.value._priority,
      defaultLocale: computed(() => values.value.defaultLocale),
      currentLocale: computed(() => values.value.currentLocale),
      url: computed(() => values.value.url),
      name: computed(() => values.value.name),
      description: computed(() => values.value.description),
    });
    watch(
      locale,
      () =>
        nuxtApp.runWithContext(() => {
          values.value = resolve();
        }),
      { flush: "sync" },
    );
  },
});
