# Local Fluent Nuxt module

This local Nuxt 4 module provides locale state and route helpers backed by Project Fluent. Interface translations live in FTL files; Nuxt Content and Studio remain the source for editorial translations.

## Setup

Nuxt discovers `modules/fluent` from the project `modules/` directory. Configure `fluent` in `nuxt.config.ts`:

```ts
fluent: {
  locales: [
    { code: "en", name: "English", language: "en", file: "i18n/en.ftl" },
    { code: "ig", name: "Igbo", language: "ig", file: "i18n/ig.ftl" },
  ],
  defaultLocale: "en",
  fallbackLocale: "en",
  strategy: "prefix_except_default",
  detectBrowserLanguage: { useCookie: true, cookieKey: "site_locale", redirectOn: "root" },
}
```

Strategies are `no_prefix`, `prefix`, `prefix_except_default`, and `prefix_and_default`. Locale metadata (`code`, `name`, `language`, optional `file` and `domain`) drives URL generation, FTL loading, and the document language. `langDir` identifies the translation root. Optional `domains` maps locale codes to host names.

## Runtime API

- `useFluentLocale()` returns the current `locale`, `localeProperties`, configured `locales`, and `setLocale(code)`.
- `useFluent()` returns `t(id, args?)`, preserving Fluent plural/select and formatting behavior.
- `useLocalePath()` and `useLocaleRoute()` localize paths or route objects.
- `useSwitchLocalePath()` generates the current path for another locale.
- `useLocaleDomain(code?)` resolves the configured locale host.
- `useLocaleContentCollection(name)` returns the convention-based collection name, such as `blog_ig`.
- `loadFluentLocale(code)` loads that locale's FTL resource on demand.

SFC `<fluent>` blocks remain supported through `unplugin-fluent-vue/nuxt`. Keep its plugin configured when using SFC messages.

The runtime uses `@fluent/bundle` for FTL parsing and formatting and `@fluent/langneg` to match browser language preferences to configured locales. Vue owns the rendered DOM, so this module uses Fluent Vue's reactive integration instead of `@fluent/dom`, whose `DOMLocalization` API manages and mutates native DOM trees. `@fluent/sequence` is provided transitively by Fluent Vue for ordered bundle fallback. `@fluent/dedent` is not installed or needed for external `.ftl` files; it is a build-time convenience for indented inline FTL strings.

## Nuxt Site Config / SEO

When `nuxt-site-config` is installed (including through `@nuxtjs/seo`), Fluent automatically synchronizes `defaultLocale` and `currentLocale` using each locale's `language` tag. An early Nitro middleware calls `updateSiteConfig(event, values)` for server requests; a Nuxt plugin calls the app version for reactive locale changes. No additional dependency is needed.

To translate site metadata, set `fluent.siteConfig` to the FTL message ID:

```ts
fluent: {
  siteConfig: "nuxt-site-config",
  // locales, defaultLocale, ...
}
```

Use that message's attributes in your FTL files:

```ftl
nuxt-site-config =
    .name = My Site
    .description = My site description
```

There is no default message ID. If `fluent.siteConfig` is undefined or empty, Fluent skips translated metadata and preserves your existing `site.name` and `site.description`. Locale and URL synchronization still run. Any message ID is supported; the message must have `.name` and/or `.description` attributes.

Attributes fall back individually to `fallbackLocale`. Missing messages or attributes leave your existing `site.name` and `site.description` intact. Keep a base `site.url` and `site.name` in `nuxt.config.ts` for build-time consumers. Fluent entries use Site Config's i18n priority, so runtime/environment overrides still win.

Set `fluent.baseUrl` to provide a base URL, or enable `fluent.differentDomains` to use the current locale's `domain` or the `fluent.domains` mapping. Domains without a protocol use the request protocol. Missing locale domains fall back to the default locale's domain, then `baseUrl`; otherwise `site.url` is preserved. With different domains, the request hostname selects the locale before checking the URL prefix.

This integration updates shared site config and the document language; it does not register Nuxt i18n's sitemap or hreflang integration.

## Compatibility

This is an app-level Nuxt module, not a drop-in Nuxt i18n or Vue I18n replacement. Route generation is helper based and does not clone arbitrary Nuxt pages into localized route records. Domain mapping is exposed for host-aware links; configure domain routing and canonical base URLs in deployment/SEO settings. Content collection localization follows the existing `{name}_{locale}` convention and does not translate Studio content. Redirect detection currently handles the root route and browser-side preference; server-side Accept-Language negotiation is not performed.
