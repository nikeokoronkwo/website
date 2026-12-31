import { FluentBundle, FluentResource } from "@fluent/bundle";
import { describe, expect, it } from "vitest";
import {
  resolveFluentLocale,
  resolveFluentSiteConfig,
  type FluentSiteConfig,
} from "../../modules/fluent/runtime/site-config";

const config: FluentSiteConfig = {
  locales: [
    { code: "en", name: "English", language: "en-US" },
    { code: "ig", name: "Igbo", language: "ig-NG", domain: "ig.example.com" },
  ],
  defaultLocale: "en",
  fallbackLocale: "en",
  siteConfig: "nuxt-site-config",
};

function bundle(locale: string, source: string) {
  const result = new FluentBundle(locale);
  expect(result.addResource(new FluentResource(source))).toEqual([]);
  return result;
}

const english = bundle(
  "en-US",
  `nuxt-site-config =
    .name = My site
    .description = My description`,
);
const igbo = bundle(
  "ig-NG",
  `nuxt-site-config =
    .name = Saịtị m`,
);

describe("Fluent site config", () => {
  it("uses the configured message instead of a hardcoded message ID", () => {
    const messages = bundle(
      "en-US",
      `custom-site =
    .name = Custom site
    .description = Custom description
nuxt-site-config =
    .name = Unselected site`,
    );
    expect(
      resolveFluentSiteConfig({ ...config, siteConfig: "custom-site" }, "en", [
        messages,
      ]),
    ).toMatchObject({
      name: "Custom site",
      description: "Custom description",
    });
  });

  it("skips translated metadata when no message ID is configured", () => {
    const result = resolveFluentSiteConfig(
      { ...config, siteConfig: undefined },
      "ig",
      [igbo, english],
    );
    expect(result).not.toHaveProperty("name");
    expect(result).not.toHaveProperty("description");
    expect(result.currentLocale).toBe("ig-NG");
  });

  it("preserves existing metadata when the configured message is missing", () => {
    const result = resolveFluentSiteConfig(
      { ...config, siteConfig: "missing-site" },
      "en",
      [english],
    );
    expect(result).not.toHaveProperty("name");
    expect(result).not.toHaveProperty("description");
  });

  it("maps locale codes to language tags and falls back per attribute", () => {
    expect(
      resolveFluentSiteConfig(config, "ig", [igbo, english]),
    ).toMatchObject({
      defaultLocale: "en-US",
      currentLocale: "ig-NG",
      name: "Saịtị m",
      description: "My description",
    });
  });

  it("leaves untranslated fields and URLs to the rest of the site config stack", () => {
    const result = resolveFluentSiteConfig(config, "ig", []);
    expect(result).not.toHaveProperty("name");
    expect(result).not.toHaveProperty("description");
    expect(result).not.toHaveProperty("url");
  });

  it("uses baseUrl without including a locale or application path", () => {
    expect(
      resolveFluentSiteConfig(
        { ...config, baseUrl: "https://example.com/app" },
        "ig",
        [],
      ).url,
    ).toBe("https://example.com");
  });

  it("uses locale domains only when differentDomains is enabled", () => {
    const domains = { en: "https://example.com", ig: "ig.example.com" };
    const options = { ...config, domains, differentDomains: true };
    expect(resolveFluentSiteConfig(options, "ig", [], "http:").url).toBe(
      "http://ig.example.com",
    );
    expect(resolveFluentSiteConfig(options, "en", []).url).toBe(
      "https://example.com",
    );
    expect(
      resolveFluentSiteConfig({ ...config, domains }, "ig", []),
    ).not.toHaveProperty("url");
  });

  it("falls back to the default locale domain", () => {
    expect(
      resolveFluentSiteConfig(
        {
          ...config,
          differentDomains: true,
          domains: { en: "https://example.com" },
          locales: config.locales.map((locale) => ({
            ...locale,
            domain: undefined,
          })),
        },
        "ig",
        [],
      ).url,
    ).toBe("https://example.com");
  });

  it("resolves prefixes and domains without confusing locale codes and language tags", () => {
    expect(resolveFluentLocale(config, "/ig/blog")).toBe("ig");
    expect(resolveFluentLocale(config, "/blog/ig")).toBe("en");
    expect(
      resolveFluentLocale(
        { ...config, differentDomains: true },
        "/",
        "ig.example.com",
      ),
    ).toBe("ig");
  });

  it("does not retain translated values between requests or locale switches", () => {
    expect(resolveFluentSiteConfig(config, "ig", [igbo]).name).toBe("Saịtị m");
    expect(resolveFluentSiteConfig(config, "en", []).name).toBeUndefined();
    expect(resolveFluentSiteConfig(config, "en", [english]).name).toBe(
      "My site",
    );
  });
});
