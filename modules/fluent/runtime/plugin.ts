import { getFluentBundles, loadFluentLocale, setLocale } from "./composables";
import { resolveFluentLocale } from "./site-config";
import { negotiateLanguages } from "@fluent/langneg";
import { createFluentVue } from "fluent-vue";
import { computed, watch } from "vue";

export default defineNuxtPlugin({
  name: "fluent",
  async setup(nuxtApp) {
    const cfg = useRuntimeConfig().public.fluent as {
      locales: { code: string; name: string; language: string }[];
      defaultLocale: string;
      fallbackLocale: string;
      domains?: Record<string, string>;
      differentDomains?: boolean;
      detectBrowserLanguage: {
        enabled: boolean;
        useCookie: boolean;
        cookieKey: string;
        redirectOn: "root" | "all";
      };
    };
    const router = useRouter();
    const requestURL = useRequestURL();
    const initialPath = requestURL.pathname;
    const state = useState<string>("fluent:locale", () => {
      return resolveFluentLocale(cfg, initialPath, requestURL.hostname);
    });
    if (import.meta.client && cfg.detectBrowserLanguage.enabled) {
      const preference = useCookie<string>(cfg.detectBrowserLanguage.cookieKey);
      const requested =
        cfg.detectBrowserLanguage.useCookie && preference.value
          ? [preference.value]
          : navigator.languages;
      const negotiated = negotiateLanguages(
        requested,
        cfg.locales.map((locale) => locale.language),
        {
          strategy: "lookup",
          defaultLocale:
            cfg.locales.find((locale) => locale.code === cfg.defaultLocale)
              ?.language || "en",
        },
      )[0];
      const supported = cfg.locales.find(
        (locale) =>
          locale.language === negotiated || locale.code === negotiated,
      );
      if (
        supported &&
        (!initialPath.split("/")[1] ||
          cfg.detectBrowserLanguage.redirectOn === "all")
      ) {
        state.value = supported.code;
        if (cfg.detectBrowserLanguage.useCookie)
          preference.value = supported.code;
        if (initialPath === "/" && supported.code !== cfg.defaultLocale)
          await navigateTo(`/${supported.code}`);
      }
    }
    await loadFluentLocale(state.value);
    if (state.value !== cfg.fallbackLocale)
      await loadFluentLocale(cfg.fallbackLocale);
    const fluent = createFluentVue({ bundles: getFluentBundles(state.value) });
    nuxtApp.vueApp.use(fluent);
    nuxtApp.provide("fluentInstance", fluent);
    watch(state, () => {
      nuxtApp.runWithContext(() => {
        fluent.bundles = getFluentBundles(state.value);
      });
    });
    watch(
      () => router.currentRoute.value.path,
      (path) =>
        nuxtApp.runWithContext(() =>
          setLocale(resolveFluentLocale(cfg, path, requestURL.hostname)),
        ),
    );
    useHead({
      htmlAttrs: {
        lang: computed(
          () =>
            cfg.locales.find((item) => item.code === state.value)?.language ||
            state.value,
        ),
      },
    });
  },
});
