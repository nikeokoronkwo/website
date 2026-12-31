import { metrics } from "@opentelemetry/api";
import { onLCP, onCLS, onINP, onTTFB } from "web-vitals";
export default defineNuxtPlugin({
  name: "web-vitals",
  dependsOn: ["otel-client"],
  setup() {
    if (
      useState("otel-runtime", () => ({ mode: "auto" })).value.mode === "vercel"
    )
      return;

    const meter = metrics.getMeter("web-vitals");

    // Create histogram metrics for Core Web Vitals
    const lcp = meter.createHistogram("LCP", {
      description: "Largest Contentful Paint",
      unit: "ms",
    });
    const cls = meter.createHistogram("CLS", {
      description: "Cumulative Layout Shift",
      unit: "score",
    });
    const inp = meter.createHistogram("INP", {
      description: "Interaction to Next Paint",
      unit: "ms",
    });
    const ttfb = meter.createHistogram("TTFB", {
      description: "Time to First Byte",
      unit: "ms",
    });
    // Record metrics when they become available
    onLCP((metric) => lcp.record(metric.value));
    onCLS((metric) => cls.record(metric.value));
    onINP((metric) => inp.record(metric.value));
    onTTFB((metric) => ttfb.record(metric.value));
  },
});
