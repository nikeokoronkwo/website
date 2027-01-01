import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { context, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";
import type { ReadableSpan } from "@opentelemetry/sdk-trace-base";
import { registerOTel } from "@vercel/otel";
import {
  createApp,
  createError,
  defineEventHandler,
  toWebHandler,
  toNodeListener,
  type EventHandler,
} from "h3";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import plugin from "../../modules/otel/runtime/plugins/otel.server";

const runtime = vi.hoisted(() => ({
  config: { mode: "auto", requestSpans: true, diagnostics: { console: false } },
}));

vi.mock("nitropack/runtime", () => ({
  defineNitroPlugin: (plugin: unknown) => plugin,
  useRuntimeConfig: () => ({ otel: runtime.config }),
}));

const initializationKey = Symbol.for("nuxt-opentelemetry.initialized");
const globalState = globalThis as typeof globalThis & Record<symbol, unknown>;
const spans: ReadableSpan[] = [];
const tracer = trace.getTracer("otel-request-context-test");
const delay = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function appWithTelemetry(handler: EventHandler) {
  const callbacks = new Map<string, (...args: unknown[]) => void>();
  const app = createApp({
    onRequest: (event) => callbacks.get("request")?.(event),
    onAfterResponse: (event) => callbacks.get("afterResponse")?.(event),
    onError: (error, event) => callbacks.get("error")?.(error, { event }),
  });
  app.use(handler);
  const originalHandler = app.handler;
  plugin({
    h3App: app,
    hooks: {
      hook: (name: string, callback: (...args: unknown[]) => void) => {
        callbacks.set(name, callback);
      },
    },
  } as unknown as Parameters<typeof plugin>[0]);
  return { app, originalHandler, fetch: toWebHandler(app) };
}

function request(path = "/", traceparent?: string) {
  return new Request(`http://localhost${path}`, {
    headers: traceparent ? { traceparent } : {},
  });
}

beforeAll(() => {
  registerOTel({
    serviceName: "otel-request-context-test",
    instrumentations: [],
    propagators: ["tracecontext"],
    spanProcessors: [
      {
        onStart() {},
        onEnd: (span) => {
          spans.push(span);
        },
        forceFlush: async () => {},
        shutdown: async () => {},
      },
    ],
  });
  globalState[initializationKey] = "vercel";
});

beforeEach(() => {
  spans.length = 0;
  runtime.config.mode = "auto";
  runtime.config.requestSpans = true;
});

afterAll(() => {
  trace.disable();
  context.disable();
  Reflect.deleteProperty(globalState, initializationKey);
});

describe("Nitro request trace context", () => {
  it("keeps the request span active across awaits and links child spans to it", async () => {
    const activeSpans: string[] = [];
    const { fetch } = appWithTelemetry(
      defineEventHandler(async () => {
        activeSpans.push(trace.getActiveSpan()!.spanContext().spanId);
        await delay();
        activeSpans.push(trace.getActiveSpan()!.spanContext().spanId);
        tracer.startSpan("outbound operation").end();
        return "ok";
      }),
    );

    const response = await fetch(
      request(
        "/probe",
        "00-11111111111111111111111111111111-2222222222222222-01",
      ),
    );
    expect(response.status).toBe(200);
    const parent = spans.find((span) => span.name === "GET /probe")!;
    const child = spans.find((span) => span.name === "outbound operation")!;
    expect(parent.spanContext().traceId).toBe(
      "11111111111111111111111111111111",
    );
    expect(parent.parentSpanContext?.spanId).toBe("2222222222222222");
    expect(parent.kind).toBe(SpanKind.SERVER);
    expect(parent.attributes["http.response.status_code"]).toBe(200);
    expect(activeSpans).toEqual([
      parent.spanContext().spanId,
      parent.spanContext().spanId,
    ]);
    expect(child.spanContext().traceId).toBe(parent.spanContext().traceId);
    expect(child.parentSpanContext?.spanId).toBe(parent.spanContext().spanId);
    expect(trace.getActiveSpan()).toBeUndefined();
  });

  it("isolates overlapping requests with different trace parents", async () => {
    const { fetch } = appWithTelemetry(
      defineEventHandler(async (event) => {
        await delay(event.path === "/slow" ? 15 : 1);
        tracer.startSpan(`child ${event.path}`).end();
        return "ok";
      }),
    );
    await Promise.all([
      fetch(
        request(
          "/slow",
          "00-11111111111111111111111111111111-2222222222222222-01",
        ),
      ),
      fetch(
        request(
          "/fast",
          "00-33333333333333333333333333333333-4444444444444444-01",
        ),
      ),
    ]);
    for (const path of ["/slow", "/fast"]) {
      const parent = spans.find((span) => span.name === `GET ${path}`)!;
      const child = spans.find((span) => span.name === `child ${path}`)!;
      expect(child.spanContext().traceId).toBe(parent.spanContext().traceId);
      expect(child.parentSpanContext?.spanId).toBe(parent.spanContext().spanId);
    }
    expect(new Set(spans.map((span) => span.spanContext().traceId)).size).toBe(
      2,
    );
    expect(trace.getActiveSpan()).toBeUndefined();
  });

  it("parents internal requests to the active request and restores the outer span", async () => {
    const { fetch } = appWithTelemetry(
      defineEventHandler(async (event) => {
        if (event.path === "/outer") {
          const outerSpan = trace.getActiveSpan();
          await fetch(request("/inner"));
          expect(trace.getActiveSpan()).toBe(outerSpan);
        }
        return "ok";
      }),
    );
    await fetch(request("/outer"));
    const outer = spans.find((span) => span.name === "GET /outer")!;
    const inner = spans.find((span) => span.name === "GET /inner")!;
    expect(inner.spanContext().traceId).toBe(outer.spanContext().traceId);
    expect(inner.parentSpanContext?.spanId).toBe(outer.spanContext().spanId);
    expect(trace.getActiveSpan()).toBeUndefined();
  });

  it("records errors, ends failed request spans, and restores the caller context", async () => {
    const { app } = appWithTelemetry(
      defineEventHandler(async () => {
        await delay();
        throw createError({ statusCode: 503, message: "test failure" });
      }),
    );
    // Vercel uses the Node listener, whose error-response lifecycle differs
    // from H3's web adapter. Exercise that path with a real HTTP request.
    const server = createServer(toNodeListener(app));
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    try {
      const { port } = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/failure`);
      expect(response.status).toBe(503);
      await response.text();
      const span = spans.find((span) => span.name === "GET /failure")!;
      expect(span.status.code).toBe(SpanStatusCode.ERROR);
      expect(span.attributes["http.response.status_code"]).toBe(503);
      expect(span.events.some((event) => event.name === "exception")).toBe(
        true,
      );
      expect(trace.getActiveSpan()).toBeUndefined();
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it.each(["disabled", "off"])(
    "leaves the dispatcher unchanged in %s mode",
    (mode) => {
      runtime.config.mode = mode;
      const { app, originalHandler } = appWithTelemetry(
        defineEventHandler(() => "ok"),
      );
      expect(app.handler).toBe(originalHandler);
    },
  );

  it("leaves the dispatcher unchanged when request spans are disabled", () => {
    runtime.config.requestSpans = false;
    const { app, originalHandler } = appWithTelemetry(
      defineEventHandler(() => "ok"),
    );
    expect(app.handler).toBe(originalHandler);
  });

  it("preserves the dispatcher's H3 resolution metadata", () => {
    const { app, originalHandler } = appWithTelemetry(
      defineEventHandler(() => "ok"),
    );
    expect(app.handler.__resolve__).toBe(originalHandler.__resolve__);
  });
});
