import tailwindcss from "@tailwindcss/vite";
import { devtools } from '@tanstack/devtools-vite'
import { z } from "zod";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    // ensures accessibility
    "@nuxt/a11y",
    // for blog posts, projects, and other content
    "@nuxt/content",
    // eslint config
    "@nuxt/eslint",
    // fonts loaded from google and other places for this site
    "@nuxt/fonts",
    // hints for development
    "@nuxt/hints",
    // provides icons from iconify
    "@nuxt/icon/module",
    // lazy loading and handling of images
    "@nuxt/image",
    "@nuxt/scripts",
    "@nuxt/test-utils/module",
    // nuxthub handles db, kv, and cache
    "@nuxthub/core",
    // color mode (light/dark)
    "@nuxtjs/color-mode",
    // detect what device is being used
    "@nuxtjs/device",
    // HTML validation from server
    "@nuxtjs/html-validator",
    // makes my site ai-friendly, at least until webmcp is out
    "@nuxtjs/mcp-toolkit",
    // SEO
    "@nuxtjs/seo",
    "@nuxtjs/svg-sprite",
    "@pinia/nuxt",
    // render llms.txt to make site friendly
    "nuxt-llms",
    // nuxt studio stuff
    "nuxt-studio",
    // render website as a PWA
    // "@vite-pwa/nuxt",
  ],
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  // experimental: { payloadExtraction: false },

  css: ["~/assets/css/main.css"],
  vite: {
    plugins: [tailwindcss(), devtools()],
  },

  site: {
    url: "https://nikechukwu.com",
    name: "Nikechukwu Okoronkwo",
  },

  runtimeConfig: {
    smtpUrl: z.url({
      protocol: /^smtp$/,
    }),
    smtpHost: z.string(),
    smtpPort: z.int(),
    smtpUser: z.email(),
    smtpPass: z.string(),
  },

  // Nuxt Content Configuration
  content: {
    experimental: {
      sqliteConnector: "native",
    },
    database: {
      type: "postgres",
      url: process.env.DATABASE_URL,
    },
  },

  // nuxt studio configuration
  studio: {
    media: {
      external: true,
    },
    i18n: {
      defaultLocale: "en",
    },
    git: {
      commit: {
        messagePrefix: "docs:",
      },
    },
    repository: {
      provider: "github", // 'github' or 'gitlab'
      owner: "nikeokoronkwo",
      repo: "website",
      branch: "main",
    },
  },

  aiReady: {
    enabled: false,
  },

  // nuxt-llms configuration
  llms: {
    title: "Nikechukwu Okoronkwo",
    description: "The personal website for Nikechukwu Okoronkwo",
  },

  // Nuxt MCP Toolkit Configuration
  mcp: {
    name: "Nikechukwu Okoronkwo's MCP Server",
  },

  // Fluent configuration
  fluent: {
    siteConfig: "nuxt-site-config",
    locales: [
      { code: "en", name: "English", language: "en", file: "i18n/en.ftl" },
      { code: "ig", name: "Igbo", language: "ig", file: "i18n/ig.ftl" },
      {
        code: "pcm",
        name: "Nigerian Pidgin",
        language: "pcm",
        file: "i18n/pcm.ftl",
      },
    ],
    defaultLocale: "en",
    fallbackLocale: "en",
    strategy: "prefix_and_default",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "site_locale",
      redirectOn: "root",
    },
  },

  // NuxtHub Configuration
  hub: {
    kv: {
      driver: "redis",
    }, // KV => blog reads, project likes, ...
    blob: true, // Blob => Resume, App Assets, ...
    db: "postgresql", // DB => CLI works, Nuxt Content and Studio
  },

  nitro: {
    experimental: {
      openAPI: true,
    },
    serverAssets: [
      // makes the i18n asset files available to better-auth
      {
        baseName: "i18n",
        dir: "./i18n",
        pattern: "**/*.ftl",
      },
    ],
  },

  // otel config
  otel: {
    mode: "auto",
    serviceName: "nuxt-app",
    server: {
      enabled: true,
      requestSpans: true,
    },
    client: {
      enabled: true,
    },
  },

  // vite pwa config
  pwa: {
    registerType: "autoUpdate",
    generateSW: { globIgnores: ["**/_studio-app/**"] },
    manifest: {
      name: "Nikechukwu Okoronkwo",
      short_name: "Nikechukwu",
      description: "Personal website and portfolio of Nikechukwu Okoronkwo",
    },
  },

  $development: {
    content: {
      database: {
        type: "pglite",
        dataDir: ".data/content/pglite",
      },
    },
    otel: {
      diagnostics: {
        console: false,
      },
    },
  },
});
