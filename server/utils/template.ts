import { Liquid } from "liquidjs";
import { renderHtml } from "@comark/html";
const engine = new Liquid();

/**
 * Renders a given template using Liquid and CoMark for Markdown and produces the HTML
 *
 * @param name The name of the template to access them from Nitro
 * @param info The data to pass to the Liquid template
 */
export async function renderTemplate<T extends object>(name: string, info: T) {
  // find template first
  const data = await useStorage("assets:server").getItem(`${name}.md.liquid`);

  // render template
  const rendered = (await engine.parseAndRender(
    data as string,
    info,
  )) as string;

  // and render markdown to html
  return await renderHtml(rendered);
}
