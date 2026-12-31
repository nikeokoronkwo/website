import {
  addNitroPlugin,
  addPlugin,
  createResolver,
  defineNuxtModule,
} from "nuxt/kit";
import type { ModuleOptions as VercelSpeedInsightsOptions } from "@vercel/speed-insights/nuxt";

interface ClientOptions {
  enabled?: boolean;
  serviceName?: string;
  serviceVersion?: string;
  resourceAttributes?: Record<string, string | number | boolean>;
}

interface OtlpClientOptions extends ClientOptions {
  otlpEndpoint?: string;
  tracesEndpoint?: string;
  metricsEndpoint?: string;
}

interface CommonNuxtOpenTelemetryOptions {
  serviceName?: string;
  serviceVersion?: string;
  diagnostics?: {
    console?: boolean;
  };
  server?: {
    enabled?: boolean;
    requestSpans?: boolean;
  };
  vercel?: {
    speedInsights?: VercelSpeedInsightsOptions;
  };
}

export type NuxtOpenTelemetryOptions = CommonNuxtOpenTelemetryOptions &
  (
    | {
        mode?: "auto";
        otlpEndpoint?: string;
        client?: OtlpClientOptions;
      }
    | {
        mode: "otlp";
        otlpEndpoint?: string;
        client?: OtlpClientOptions;
      }
    | {
        mode: "vercel" | "disabled" | "off";
        otlpEndpoint?: never;
        client?: ClientOptions;
      }
  );

export default defineNuxtModule<NuxtOpenTelemetryOptions>({
  meta: {
    name: "nuxt-opentelemetry",
    configKey: "otel",
  },
  defaults: {
    mode: "auto",
    otlpEndpoint: "",
    serviceName: "nuxt-app",
    serviceVersion: "0.1",
    diagnostics: {
      console: false,
    },
    server: {
      enabled: true,
      requestSpans: true,
    },
    client: {
      enabled: true,
      otlpEndpoint: "",
      serviceName: "nuxt-client",
      serviceVersion: "0.1",
      tracesEndpoint: "",
      metricsEndpoint: "",
      resourceAttributes: {},
    },
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);
    const clientOptions = options.client as OtlpClientOptions | undefined;

    if (options.server?.enabled) {
      const existingServerConfig =
        (nuxt.options.runtimeConfig.otel as
          Record<string, unknown> | undefined) ?? {};
      nuxt.options.runtimeConfig.otel = {
        ...existingServerConfig,
        mode: options.mode ?? "auto",
        otlpEndpoint:
          options.otlpEndpoint ??
          (existingServerConfig.otlpEndpoint as string | undefined) ??
          "",
        serviceName: options.serviceName ?? "nuxt-app",
        serviceVersion: options.serviceVersion ?? "0.1",
        requestSpans: options.server.requestSpans ?? true,
        diagnostics: {
          ...(existingServerConfig.diagnostics as
            Record<string, unknown> | undefined),
          console: options.diagnostics?.console ?? false,
        },
      };
      addNitroPlugin(resolver.resolve("./runtime/plugins/otel.server"));
      addPlugin({
        src: resolver.resolve("./runtime/plugins/otel-config.server"),
        mode: "server",
      });
    }

    const existingOtelConfig =
      (nuxt.options.runtimeConfig.public.otel as
        Record<string, unknown> | undefined) ?? {};
    nuxt.options.runtimeConfig.public.otel = {
      ...existingOtelConfig,
      mode: options.mode ?? "auto",
      speedInsights: options.vercel?.speedInsights ?? {},
      otlpEndpoint:
        clientOptions?.otlpEndpoint ??
        (existingOtelConfig.otlpEndpoint as string | undefined) ??
        "",
      tracesEndpoint:
        clientOptions?.tracesEndpoint ??
        (existingOtelConfig.tracesEndpoint as string | undefined) ??
        "",
      metricsEndpoint:
        clientOptions?.metricsEndpoint ??
        (existingOtelConfig.metricsEndpoint as string | undefined) ??
        "",
      serviceName: clientOptions?.serviceName ?? "nuxt-client",
      serviceVersion: clientOptions?.serviceVersion ?? "0.1",
      diagnosticConsole: options.diagnostics?.console ?? false,
      resourceAttributes: clientOptions?.resourceAttributes ?? {},
    };

    if (clientOptions?.enabled) {
      addPlugin({
        src: resolver.resolve("./runtime/plugins/otel.client"),
        mode: "client",
      });
      addPlugin({
        src: resolver.resolve("./runtime/plugins/metrics.client"),
        mode: "client",
      });
    }
  },
});
