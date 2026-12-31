import { defineContentConfig, defineCollection, z } from "@nuxt/content";

const commonBlogSchema = z.object({});

const commonProjectSchema = z.object({});

export default defineContentConfig({
  collections: {
    blog_en: defineCollection({
      type: "page",
      source: {
        include: "en/blog/**/*.md",
        prefix: "",
      },
      schema: commonBlogSchema,
    }),

    blog_ig: defineCollection({
      type: "page",
      source: {
        include: "ig/blog/**/*.md",
        prefix: "",
      },
      schema: commonBlogSchema,
    }),

    blog_pcm: defineCollection({
      type: "page",
      source: {
        include: "pcm/blog/**/*.md",
        prefix: "",
      },
      schema: commonBlogSchema,
    }),

    projects_en: defineCollection({
      type: "page",
      source: {
        include: "en/projects/**/*.md",
        prefix: "",
      },
      schema: commonProjectSchema,
    }),

    projects_ig: defineCollection({
      type: "page",
      source: {
        include: "ig/projects/**/*.md",
        prefix: "",
      },
      schema: commonProjectSchema,
    }),

    projects_pcm: defineCollection({
      type: "page",
      source: {
        include: "pcm/projects/**/*.md",
        prefix: "",
      },
      schema: commonProjectSchema,
    }),
  },
});
