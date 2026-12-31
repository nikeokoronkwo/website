import type { FluentBundle } from "@fluent/bundle";
import type { FluentOptions } from "../index";

export type FluentSiteConfig = Pick<
  FluentOptions,
  | "locales"
  | "defaultLocale"
  | "fallbackLocale"
  | "domains"
  | "baseUrl"
  | "differentDomains"
  | "siteConfig"
>;

export function resolveFluentLocale(
  config: FluentSiteConfig,
  path: string,
  hostname?: string,
) {
  if (config.differentDomains && hostname) {
    const locale = config.locales.find((locale) => {
      const domain = config.domains?.[locale.code] || locale.domain;
      return (
        domain &&
        new URL(domain.includes("://") ? domain : `https://${domain}`)
          .hostname === hostname
      );
    });
    if (locale) return locale.code;
  }
  const prefix = path.split("/")[1];
  return (
    config.locales.find((locale) => locale.code === prefix)?.code ||
    config.defaultLocale
  );
}

export function resolveFluentSiteConfig(
  config: FluentSiteConfig,
  code: string,
  bundles: FluentBundle[],
  protocol = "https:",
) {
  const defaultLocale = config.locales.find(
    (locale) => locale.code === config.defaultLocale,
  );
  const locale =
    config.locales.find((locale) => locale.code === code) || defaultLocale;
  const domain = config.differentDomains
    ? config.domains?.[locale?.code || ""] ||
      locale?.domain ||
      config.domains?.[config.defaultLocale] ||
      defaultLocale?.domain
    : undefined;
  const url = domain || config.baseUrl;
  const translated: { name?: string; description?: string } = {};
  for (const key of ["name", "description"] as const) {
    if (!config.siteConfig) break;
    for (const bundle of bundles) {
      const pattern = bundle.getMessage(config.siteConfig)?.attributes[key];
      if (!pattern) continue;
      const errors: Error[] = [];
      const value = bundle.formatPattern(pattern, undefined, errors);
      if (!errors.length && value.trim()) {
        translated[key] = value;
        break;
      }
    }
  }
  return {
    _context: "fluent",
    // Match Site Config's i18n priority; runtime and environment overrides win.
    _priority: -2,
    defaultLocale: defaultLocale?.language || config.defaultLocale,
    currentLocale: locale?.language || config.defaultLocale,
    ...(url
      ? {
          url: new URL(url.includes("://") ? url : `${protocol}//${url}`)
            .origin,
        }
      : {}),
    ...translated,
  };
}
