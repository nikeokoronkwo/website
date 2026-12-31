import { expect, test } from "@nuxt/test-utils/playwright";

test("home page shows the site identity and quick links", async ({
  page,
  goto,
}) => {
  await goto("/en", { waitUntil: "hydration" });
  await expect(page).toHaveTitle(/Nikechukwu Okoronkwo/);
  await expect(
    page.getByText("Nikechukwu Okoronkwo", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "GitHub", exact: true }),
  ).toHaveAttribute("href", "https://github.com/nikeokoronkwo");
});
