import { defineNuxtPlugin, useRuntimeConfig, useState } from "#imports";

const initializationKey = Symbol.for("nuxt-opentelemetry.initialized");
const consoleInitializationKey = Symbol.for("nuxt-opentelemetry.console");
const globalState = globalThis as typeof globalThis & Record<symbol, unknown>;

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const serverConfig = config.otel as {
    mode?: "auto" | "otlp" | "vercel" | "disabled" | "off";
    otlpEndpoint?: string;
    diagnostics?: { console?: boolean };
  };
  const initializedMode = globalState[initializationKey];
  const configuredMode = serverConfig.mode ?? "auto";
  const mode =
    configuredMode === "auto"
      ? initializedMode === "otlp"
        ? "otlp"
        : "vercel"
      : configuredMode;
  const consoleOption = serverConfig.diagnostics?.console as unknown;
  const diagnosticConsole =
    consoleOption === true ||
    consoleOption === "true" ||
    consoleOption === "1" ||
    globalState[consoleInitializationKey] === true;

  const otelRuntime = useState("otel-runtime", () => ({
    mode,
    otlpEndpoint: mode === "otlp" ? (serverConfig.otlpEndpoint ?? "") : "",
    diagnosticConsole,
  }));
  otelRuntime.value = {
    mode,
    otlpEndpoint: mode === "otlp" ? (serverConfig.otlpEndpoint ?? "") : "",
    diagnosticConsole,
  };
});
