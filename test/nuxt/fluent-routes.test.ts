import { mountSuspended } from "@nuxt/test-utils/runtime";
import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";

describe("Fluent localized page routes", () => {
  it("registers default and prefixed routes for every locale", async () => {
    const component = await mountSuspended(
      defineComponent({
        setup() {
          const router = useRouter();
          const routes = ["/", "/en", "/ig", "/pcm", "/ig/about", "/ig/blog"];
          return () =>
            h(
              "pre",
              routes
                .map(
                  (path) =>
                    `${path}:${router.resolve(path).matched.length > 0}`,
                )
                .join("\n"),
            );
        },
      }),
    );

    const result = Object.fromEntries(
      component
        .text()
        .split("\n")
        .map((line) => line.split(":")),
    );
    expect(result).toEqual({
      "/": "true",
      "/en": "true",
      "/ig": "true",
      "/pcm": "true",
      "/ig/about": "true",
      "/ig/blog": "true",
    });
  });
});
