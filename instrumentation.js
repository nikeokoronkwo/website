const configuredMode =
  process.env.NUXT_OTEL_MODE ?? process.env.OTEL_MODE ?? "auto";
const initializationKey = Symbol.for("nuxt-opentelemetry.initialized");
const consoleInitializationKey = Symbol.for("nuxt-opentelemetry.console");
const mode =
  configuredMode === "auto"
    ? process.env.VERCEL === "1"
      ? "vercel"
      : "otlp"
    : configuredMode;

if (mode !== "disabled" && mode !== "off") {
  const serviceName =
    process.env.NUXT_OTEL_SERVICE_NAME ??
    process.env.OTEL_SERVICE_NAME ??
    process.env.VERCEL_PROJECT_NAME ??
    "nuxt-app";

  if (mode === "vercel") {
    if (process.env.VERCEL !== "1") {
      throw new Error("OTEL_MODE=vercel requires the Vercel runtime.");
    }

    const { registerOTel } = await import("@vercel/otel");
    registerOTel({ serviceName });
    globalThis[initializationKey] = "vercel";
  } else if (mode === "otlp") {
    const [
      { NodeSDK },
      { getNodeAutoInstrumentations },
      { OTLPTraceExporter },
      { OTLPMetricExporter },
      { BatchSpanProcessor, ConsoleSpanExporter },
      { resourceFromAttributes },
      { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION },
      { ConsoleMetricExporter, PeriodicExportingMetricReader },
    ] = await Promise.all([
      import("@opentelemetry/sdk-node"),
      import("@opentelemetry/auto-instrumentations-node"),
      import("@opentelemetry/exporter-trace-otlp-proto"),
      import("@opentelemetry/exporter-metrics-otlp-proto"),
      import("@opentelemetry/sdk-trace-base"),
      import("@opentelemetry/resources"),
      import("@opentelemetry/semantic-conventions"),
      import("@opentelemetry/sdk-metrics"),
    ]);

    const baseEndpoint =
      process.env.NUXT_OTEL_OTLP_ENDPOINT ??
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ??
      "http://localhost:4318";
    const signalEndpoint = (signal) =>
      process.env[`OTEL_EXPORTER_OTLP_${signal.toUpperCase()}_ENDPOINT`] ??
      `${baseEndpoint.replace(/\/$/, "")}/v1/${signal}`;

    const resource = resourceFromAttributes({
      [ATTR_SERVICE_NAME]: serviceName,
      ...((process.env.NUXT_OTEL_SERVICE_VERSION ??
      process.env.OTEL_SERVICE_VERSION)
        ? {
            [ATTR_SERVICE_VERSION]:
              process.env.NUXT_OTEL_SERVICE_VERSION ??
              process.env.OTEL_SERVICE_VERSION,
          }
        : {}),
    });

    const spanProcessors = [
      new BatchSpanProcessor(
        new OTLPTraceExporter({ url: signalEndpoint("traces") }),
      ),
    ];

    const diagnosticConsole =
      process.env.NUXT_OTEL_DIAGNOSTICS_CONSOLE === "true" ||
      process.env.OTEL_DIAGNOSTIC_CONSOLE === "1";
    globalThis[consoleInitializationKey] = diagnosticConsole;

    if (diagnosticConsole) {
      // spanProcessors.push(new BatchSpanProcessor(new ConsoleSpanExporter()));
    }

    const metricReaders = [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({ url: signalEndpoint("metrics") }),
      }),
    ];

    if (diagnosticConsole) {
      // metricReaders.push(
      //   new PeriodicExportingMetricReader({
      //     exporter: new ConsoleMetricExporter(),
      //     exportIntervalMillis: 10_000,
      //   }),
      // );
    }

    const sdk = new NodeSDK({
      resource,
      spanProcessors,
      metricReaders,
      instrumentations: [getNodeAutoInstrumentations()],
    });

    sdk.start();
    globalThis[initializationKey] = "otlp";
  } else {
    throw new Error(`Unsupported OTEL_MODE: ${mode}`);
  }
}
