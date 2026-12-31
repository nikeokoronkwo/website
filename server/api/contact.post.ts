import { z } from "zod";
import { renderHtml } from "@comark/html";

const contactSchema = z.object({});

export default defineEventHandler(async (event) => {
  // mock read body
  const _ = await readValidatedBody(event, (body) => contactSchema.parse(body));
  const html = renderHtml("# mock");
  return html;
});
