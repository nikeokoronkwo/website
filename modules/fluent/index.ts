import { basename, dirname, resolve } from "node:path";
import {
  addImportsDir,
  addPlugin,
  addServerHandler,
  addVitePlugin,
  createResolver,
  defineNuxtModule,
  extendPages,
  hasNuxtModule,
  useLogger,
} from "nuxt/kit";
import { SFCFluentPlugin } from "unplugin-fluent-vue/vite";

export interface FluentLocale {
  code: string;
  name: string;
  language: string;
  file?: string;
  domain?: string;
}
export interface FluentOptions {
  locales: FluentLocale[];
  defaultLocale: string;
  fallbackLocale?: string;
  strategy?:
    "no_prefix" | "prefix" | "prefix_except_default" | "prefix_and_default";
  langDir?: string;
  detectBrowserLanguage?:
    | false
    | { useCookie?: boolean; cookieKey?: string; redirectOn?: "root" | "all" };
  domains?: Record<string, string>;
  baseUrl?: string;
  differentDomains?: boolean;
  /** FTL message whose attributes provide site metadata; omitted disables translations. */
  siteConfig?: string;
}

export default defineNuxtModule<FluentOptions>({
  meta: { name: "fluent", configKey: "fluent" },
  defaults: {
    locales: [],
    defaultLocale: "en",
    fallbackLocale: "en",
    strategy: "prefix_except_default",
    langDir: ".",
    detectBrowserLanguage: false,
  },
  setup(options, nuxt) {
    const logger = useLogger("nuxt:fluent");
    if (
      !options.locales.length ||
      !options.locales.some((locale) => locale.code === options.defaultLocale)
    ) {
      logger.warn(
        "Configure fluent.locales and a matching fluent.defaultLocale.",
      );
    }
    const browserDetection = options.detectBrowserLanguage;
    const browserOptions =
      browserDetection && typeof browserDetection === "object"
        ? browserDetection
        : undefined;
    nuxt.options.runtimeConfig.public.fluent = {
      locales: options.locales,
      defaultLocale: options.defaultLocale,
      fallbackLocale: options.fallbackLocale || options.defaultLocale,
      strategy: options.strategy || "prefix_except_default",
      baseUrl: options.baseUrl,
      differentDomains: options.differentDomains || false,
      siteConfig: options.siteConfig,
      detectBrowserLanguage: {
        enabled: Boolean(browserOptions),
        useCookie:
          Boolean(browserOptions) && browserOptions?.useCookie !== false,
        cookieKey: browserOptions?.cookieKey || "site_locale",
        redirectOn: browserOptions?.redirectOn || "root",
      },
      domains:
        options.domains ||
        Object.fromEntries(
          options.locales.flatMap((locale) =>
            locale.domain ? [[locale.code, locale.domain]] : [],
          ),
        ),
    };
    const resolver = createResolver(import.meta.url);
    addImportsDir(resolver.resolve("./runtime/composables"));
    addPlugin({ src: resolver.resolve("./runtime/plugin"), order: -1 });
    // Wait until all modules (including the SEO bundle) have registered.
    nuxt.hook("modules:done", () => {
      if (!hasNuxtModule("nuxt-site-config")) return;
      addPlugin(resolver.resolve("./runtime/site-config-plugin"));
      addServerHandler({
        middleware: true,
        handler: resolver.resolve("./runtime/server/site-config"),
      });
      for (const locale of options.locales) {
        if (!locale.file) continue;
        const file = resolve(
          nuxt.options.rootDir,
          options.langDir || ".",
          locale.file,
        );
        nuxt.options.nitro.serverAssets ||= [];
        nuxt.options.nitro.serverAssets.push({
          baseName: `fluent-${locale.code}`,
          dir: dirname(file),
          pattern: basename(file),
        });
      }
    });
    addVitePlugin(SFCFluentPlugin({ blockType: "fluent" }));
    extendPages((pages) => {
      const localize = (page: (typeof pages)[number]) => {
        const meta = page.meta as
          | (typeof page.meta & {
              i18n?:
                false | { paths?: Record<string, string>; locales?: string[] };
            })
          | undefined;
        if (meta?.i18n !== false) {
          const aliases = new Set(
            typeof page.alias === "string" ? [page.alias] : page.alias || [],
          );
          for (const locale of options.locales) {
            if (meta?.i18n?.locales && !meta.i18n.locales.includes(locale.code))
              continue;
            const customPath = meta?.i18n?.paths?.[locale.code];
            const shouldPrefix =
              options.strategy === "prefix" ||
              options.strategy === "prefix_and_default" ||
              locale.code !== options.defaultLocale;
            if (customPath) aliases.add(customPath);
            else if (options.strategy !== "no_prefix" && shouldPrefix) {
              aliases.add(
                `/${locale.code}${page.path === "/" ? "" : page.path}`,
              );
            }
          }
          if (aliases.size) page.alias = [...aliases];
        }
        for (const child of page.children || []) localize(child);
      };
      for (const page of pages) localize(page);
    });
    nuxt.options.alias["#fluent"] =
      `${nuxt.options.rootDir}/${options.langDir || "."}`;
    nuxt.options.build.transpile.push("@fluent/bundle");
  },
});
