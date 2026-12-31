import { FluentBundle, FluentResource } from "@fluent/bundle";
import { defineEventHandler, getRequestURL } from "h3";
import { useRuntimeConfig } from "nuxt/server";
import { updateSiteConfig } from "#site-config/server";
import {
  resolveFluentLocale,
  resolveFluentSiteConfig,
  type FluentSiteConfig,
} from "../site-config";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig().public.fluent as FluentSiteConfig;
  const url = getRequestURL(event);
  const code = resolveFluentLocale(config, url.pathname, url.hostname);
  const bundles: FluentBundle[] = [];
  for (const localeCode of new Set([
    code,
    config.fallbackLocale || config.defaultLocale,
  ])) {
    if (!config.siteConfig) break;
    const locale = config.locales.find((locale) => locale.code === localeCode);
    if (!locale?.file) continue;
    const source = await useStorage(
      `assets:fluent-${locale.code}`,
    ).getItem<string>(locale.file.split("/").pop()!);
    if (typeof source !== "string") continue;
    const bundle = new FluentBundle(locale.language);
    bundle.addResource(new FluentResource(source));
    bundles.push(bundle);
  }
  updateSiteConfig(
    event,
    resolveFluentSiteConfig(config, code, bundles, url.protocol),
  );
});
