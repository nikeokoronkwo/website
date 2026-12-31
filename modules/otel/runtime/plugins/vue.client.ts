import { trace } from "@opentelemetry/api";

export default defineNuxtPlugin((nuxtApp) => {
  // const router = useRouter();

  // router.beforeEach((to) => {
  //   const tracer = trace.getTracer("router");

  //   const span = tracer.startSpan(
  //     `navigate:${to.fullPath}`
  //   );

  //   window.__navSpan = span;
  // });

  // router.afterEach(() => {
  //   window.__navSpan?.end();
  // });
});
