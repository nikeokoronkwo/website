# OpenTelemetry module

The Nuxt module uses two startup paths:

- Local Node runs load the root `instrumentation.js` with `--import` before
  Nuxt starts. The Docker image does the same.
- Nitro starts the Vercel path from `runtime/plugins/otel.server.ts`. Nuxt's
  Nitro output does not use Next.js's `instrumentation.ts` convention, so this
  plugin calls `registerOTel` when `mode` is `auto` without a Node preload, or
  when `mode` is `vercel`.

Configure `mode`, `otlpEndpoint`, `serviceName`, and diagnostics under `otel`
in `nuxt.config.ts`. `auto` accepts an optional `otlpEndpoint` for local or
non-Vercel runs and selects Vercel's exporter when Nitro starts without a Node
preload. `otlp` explicitly selects an OTLP exporter. `vercel` selects
`@vercel/otel` and does not accept the server `otlpEndpoint` option. `disabled`
and `off` disable server telemetry. In `vercel` mode, the browser does not
create OTLP exporters and does not need OTLP URLs. It loads Vercel Speed
Insights for Core Web Vitals. Vercel's `@vercel/otel` is server-side and does
not provide a browser OTel exporter. In `auto` and `otlp` modes, the browser's
`client.otlpEndpoint` can be set independently because browsers may need a
different network address. For local Compose, `NUXT_OTEL_OTLP_ENDPOINT` sets
the base URL to
`http://otel-collector:4318`. The server uses that address directly; the
browser gets the same base URL at runtime and rewrites the Compose-only hostname
to the current browser hostname.

The module derives `/v1/traces` and `/v1/metrics` from the base URL. Explicit
`client.otlpEndpoint`, `client.tracesEndpoint`, and `client.metricsEndpoint`
values can override it when the browser must use a separately reachable
collector address.

Vercel Speed Insights options go under `otel.vercel.speedInsights`, for example
`sampleRate`, `softNavs`, or `debug`.

Set `otel.diagnostics.console: true` in Nuxt config to print client spans and
metrics and Nitro request span summaries. The project enables this under
`$development`, so it stays off in production. Metric snapshots print every 10
seconds.

For full Node SDK output, including auto-instrumented server spans and metrics,
set `NUXT_OTEL_DIAGNOSTICS_CONSOLE=true`. The preload starts before Nuxt config
is loaded, so it reads this Nuxt runtime config environment variable directly.
It continues to export to OTLP when endpoints are configured. Standard
`OTEL_*` variables remain supported by the preload as fallbacks. Use Nuxt config
for normal module settings; use the environment override when changing preload
behavior.

On Vercel, `@vercel/otel` sends server spans to Vercel's tracing collector. The
Nitro request span reads an incoming W3C `traceparent` and uses it as its parent.
The module wraps Nitro's H3 dispatcher to keep this server span active throughout
middleware, handlers, and awaited work. Outbound fetches and custom spans created
within a handler inherit that request span, while concurrent requests keep
separate contexts.
Vercel's automatic framework instrumentation is not available for Nuxt, so the
module creates its own Nitro request spans.
