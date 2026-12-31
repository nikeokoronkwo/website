import { context, metrics, propagation, trace } from "@opentelemetry/api";
import { FetchInstrumentation } from "@opentelemetry/browser-instrumentation/experimental/fetch";
import { XhrInstrumentation } from "@opentelemetry/browser-instrumentation/experimental/xhr";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-proto";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { ZoneContextManager } from "@opentelemetry/context-zone";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  ConsoleMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import {
  BatchSpanProcessor,
  ConsoleSpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";

function endpointPattern(endpoint: string): RegExp {
  const escaped = endpoint.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&");
  return new RegExp(`^${escaped}(?:[?#].*)?$`);
}

function browserReachableEndpoint(endpoint: string): string {
  const url = new URL(endpoint);
  if (url.hostname === "otel-collector") {
    url.hostname = window.location.hostname;
  }
  return url.toString().replace(/\/$/, "");
}

export default defineNuxtPlugin({
  name: "otel-client",
  enforce: "pre",
  async setup() {
    const config = useRuntimeConfig().public.otel;
    const runtime = useState("otel-runtime", () => ({
      mode: String(config.mode ?? "auto"),
      otlpEndpoint: "",
      diagnosticConsole: Boolean(config.diagnosticConsole),
    })).value;
    const mode = runtime.mode;
    const diagnosticConsole = runtime.diagnosticConsole;

    if (mode === "vercel") {
      const { injectSpeedInsights } =
        await import("@vercel/speed-insights/nuxt/runtime");
      injectSpeedInsights(
        config.speedInsights as
          Parameters<typeof injectSpeedInsights>[0] | undefined,
      );
    }

    const configuredEndpoint =
      mode === "vercel"
        ? ""
        : String(config.otlpEndpoint || runtime.otlpEndpoint || "");
    const otlpEndpoint = configuredEndpoint
      ? browserReachableEndpoint(configuredEndpoint).replace(/\/+$/, "")
      : "";
    const signalEndpoint = (signal: "traces" | "metrics") => {
      if (!otlpEndpoint) return "";

      const baseEndpoint = otlpEndpoint.replace(/\/v1$/, "");
      return `${baseEndpoint}/v1/${signal}`;
    };
    const tracesEndpoint =
      mode === "vercel"
        ? ""
        : (config.tracesEndpoint as string) || signalEndpoint("traces");
    const metricsEndpoint =
      mode === "vercel"
        ? ""
        : (config.metricsEndpoint as string) || signalEndpoint("metrics");

    // Browser telemetry goes directly to OTLP. With no endpoints configured,
    // leave the global providers untouched and emit nothing.
    if (!tracesEndpoint && !metricsEndpoint && !diagnosticConsole) return;

    const resource = resourceFromAttributes({
      [ATTR_SERVICE_NAME]: config.serviceName as string,
      [ATTR_SERVICE_VERSION]: config.serviceVersion as string,
      ...(config.resourceAttributes as Record<
        string,
        string | number | boolean
      >),
    });
    const otlpEndpoints = [tracesEndpoint, metricsEndpoint].filter(Boolean);
    const ignoreUrls = otlpEndpoints.map(endpointPattern);

    if (tracesEndpoint || diagnosticConsole) {
      const spanProcessors = [];
      if (tracesEndpoint) {
        spanProcessors.push(
          new BatchSpanProcessor({
            exporter: new OTLPTraceExporter({ url: tracesEndpoint }),
          }),
        );
      }
      if (diagnosticConsole) {
        spanProcessors.push(
          new SimpleSpanProcessor({ exporter: new ConsoleSpanExporter() }),
        );
      }

      const tracerProvider = new TracerProvider({
        resource,
        spanProcessors,
      });

      trace.setGlobalTracerProvider(tracerProvider);
      context.setGlobalContextManager(new ZoneContextManager());
      const propagator = new W3CTraceContextPropagator();
      propagation.setGlobalPropagator(propagator);

      new FetchInstrumentation({ ignoreUrls }).enable({
        tracerProvider,
        propagator,
      });
      new XhrInstrumentation({ ignoreUrls }).enable({
        tracerProvider,
        propagator,
      });
    }

    if (metricsEndpoint || diagnosticConsole) {
      const readers = [];
      if (metricsEndpoint) {
        readers.push(
          new PeriodicExportingMetricReader({
            exporter: new OTLPMetricExporter({ url: metricsEndpoint }),
          }),
        );
      }
      if (diagnosticConsole) {
        readers.push(
          new PeriodicExportingMetricReader({
            exporter: new ConsoleMetricExporter(),
            exportIntervalMillis: 10_000,
          }),
        );
      }

      const meterProvider = new MeterProvider({
        resource,
        readers,
      });

      metrics.setGlobalMeterProvider(meterProvider);
    }
  },
});
