import {
  context,
  propagation,
  SpanStatusCode,
  trace,
} from "@opentelemetry/api";
import { registerOTel } from "@vercel/otel";
import { defineNitroPlugin, useRuntimeConfig } from "nitropack/runtime";

const initializationKey = Symbol.for("nuxt-opentelemetry.initialized");
const consoleInitializationKey = Symbol.for("nuxt-opentelemetry.console");
const globalState = globalThis as typeof globalThis & Record<symbol, unknown>;

export default defineNitroPlugin((nitro) => {
  const runtimeConfig = useRuntimeConfig();
  const serverConfig = runtimeConfig.otel as {
    mode?: "auto" | "otlp" | "vercel" | "disabled" | "off";
    otlpEndpoint?: string;
    serviceName?: string;
    requestSpans?: boolean;
    diagnostics?: { console?: boolean };
  };
  const requestSpans = serverConfig.requestSpans;
  const mode = serverConfig.mode ?? "auto";
  const initializedMode = globalState[initializationKey];
  const activeMode =
    mode === "auto" ? (initializedMode === "otlp" ? "otlp" : "vercel") : mode;
  const preloadConsole = globalState[consoleInitializationKey] === true;
  const configuredConsole = serverConfig.diagnostics?.console as unknown;
  const diagnosticConsole =
    configuredConsole === true ||
    configuredConsole === "true" ||
    configuredConsole === "1" ||
    preloadConsole;

  // The Node preload handles local OTLP before Nitro and its dependencies load.
  // When Vercel does not execute the preload, Nitro initializes its exporter.
  if (activeMode === "vercel" && globalState[initializationKey] !== "vercel") {
    registerOTel({
      serviceName: serverConfig.serviceName ?? "nuxt-app",
    });
    globalState[initializationKey] = "vercel";
  }

  if (mode === "disabled" || mode === "off" || !requestSpans) return;

  const tracer = trace.getTracer("nuxt-opentelemetry/nitro");

  nitro.hooks.hook("request", (event) => {
    const parentContext = propagation.extract(
      context.active(),
      event.node.req.headers,
    );
    const span = tracer.startSpan(
      `${event.node.req.method ?? "REQUEST"} ${event.path}`,
      {},
      parentContext,
    );
    event.context.otelSpanName = `${event.node.req.method ?? "REQUEST"} ${event.path}`;
    span.setAttribute("http.request.method", event.node.req.method ?? "GET");
    span.setAttribute("url.path", event.path);
    event.context.otelSpan = span;
  });

  nitro.hooks.hook("afterResponse", (event) => {
    const span = event.context.otelSpan;
    if (!span) return;

    const statusCode = event.node.res.statusCode;
    span.setAttribute("http.response.status_code", statusCode);
    if (statusCode >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();

    if (configuredConsole === true && !preloadConsole) {
      console.dir(
        {
          name: event.context.otelSpanName,
          traceId: span.spanContext().traceId,
          spanId: span.spanContext().spanId,
          attributes: {
            "http.request.method": event.node.req.method ?? "GET",
            "url.path": event.path,
            "http.response.status_code": statusCode,
          },
        },
        { depth: 3 },
      );
    }
  });

  nitro.hooks.hook("error", (error, { event }) => {
    const span = event?.context.otelSpan;
    if (!span) return;

    span.recordException(error);
    span.setStatus({ code: SpanStatusCode.ERROR });
  });
});
