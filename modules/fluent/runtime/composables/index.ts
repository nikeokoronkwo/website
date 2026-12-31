import { FluentBundle, FluentResource } from "@fluent/bundle";
import { computed, readonly } from "vue";
import { useFluent as useFluentVue } from "fluent-vue";

type Locale = {
  code: string;
  name: string;
  language: string;
  file?: string;
  domain?: string;
};
type Config = {
  locales: Locale[];
  defaultLocale: string;
  fallbackLocale: string;
  strategy: string;
  detectBrowserLanguage: {
    enabled: boolean;
    useCookie: boolean;
    cookieKey: string;
    redirectOn: "root" | "all";
  };
  domains: Record<string, string>;
};
const config = () => useRuntimeConfig().public.fluent as Config;
const bundlesByApp = new WeakMap<object, Map<string, FluentBundle>>();

function appBundles(app: object) {
  let bundles = bundlesByApp.get(app);
  if (!bundles) {
    bundles = new Map();
    bundlesByApp.set(app, bundles);
  }
  return bundles;
}

export function getFluentBundles(code: string) {
  const cfg = config();
  const bundles = appBundles(useNuxtApp());
  return [bundles.get(code), bundles.get(cfg.fallbackLocale)].filter(
    (bundle, index, list): bundle is FluentBundle =>
      Boolean(bundle) && list.indexOf(bundle) === index,
  );
}

export function useFluentLocale() {
  const state = useState<string>("fluent:locale", () => config().defaultLocale);
  const locale = computed(
    () =>
      config().locales.find((item) => item.code === state.value) ||
      config().locales[0],
  );
  return {
    locale: readonly(state),
    localeProperties: locale,
    locales: config().locales,
    setLocale,
  };
}

export async function setLocale(code: string) {
  const cfg = config();
  if (!cfg.locales.some((locale) => locale.code === code))
    throw new Error(`Unknown locale: ${code}`);
  const state = useState<string>("fluent:locale", () => cfg.defaultLocale);
  const preference = cfg.detectBrowserLanguage.useCookie
    ? useCookie(cfg.detectBrowserLanguage.cookieKey)
    : undefined;
  await loadFluentLocale(code);
  state.value = code;
  if (preference) preference.value = code;
}

export async function loadFluentLocale(code: string) {
  const cfg = config();
  const app = useNuxtApp();
  const bundles = appBundles(app);
  if (!bundles.has(code)) {
    const locale = cfg.locales.find((item) => item.code === code);
    if (!locale?.file) return;
    const modules = import.meta.glob("../../../../i18n/*.ftl", {
      query: "?raw",
      import: "default",
    });
    const normalized = locale.file.replace(/^\.\//, "");
    const path = Object.keys(modules).find(
      (item) => item.endsWith(`/${normalized}`) || item.endsWith(normalized),
    );
    if (!path) return;
    const source = (await modules[path]!()) as string;
    const bundle = new FluentBundle(locale.language);
    bundle.addResource(new FluentResource(source));
    bundles.set(code, bundle);
    const fluent = (
      app as typeof app & {
        $fluentInstance?: { bundles: Iterable<FluentBundle> };
      }
    ).$fluentInstance;
    if (fluent)
      app.runWithContext(() => {
        fluent.bundles = getFluentBundles(
          useState<string>("fluent:locale", () => cfg.defaultLocale).value,
        );
      });
  }
}

export function useFluent() {
  const fluent = useFluentVue();
  return {
    t: fluent.format,
    formatAttrs: fluent.formatAttrs,
    formatWithAttrs: fluent.formatWithAttrs,
  };
}

function localizedPath(path: string, code: string) {
  const cfg = config();
  const strategy = cfg.strategy;
  const withoutQuery = path.split("?")[0] || "";
  const withoutHash = withoutQuery.split("#")[0] || "";
  const clean = `/${withoutHash
    .split("/")
    .filter(Boolean)
    .filter((part) => !cfg.locales.some((locale) => locale.code === part))
    .join("/")}`;
  const query = path.includes("?") ? `?${path.split("?")[1]}` : "";
  if (
    strategy === "no_prefix" ||
    (strategy === "prefix_except_default" && code === cfg.defaultLocale)
  )
    return `${clean}${query}` || `/${query}`;
  return `/${code}${clean === "/" ? "" : clean}${query}`;
}

export function useLocalePath() {
  return (path: string, code = useFluentLocale().locale.value) =>
    localizedPath(path, code);
}
export function useLocaleRoute() {
  return (
    route: string | { path: string; [key: string]: unknown },
    code?: string,
  ) =>
    typeof route === "string"
      ? useLocalePath()(route, code)
      : {
          ...route,
          path: localizedPath(
            route.path,
            code || useFluentLocale().locale.value,
          ),
        };
}
export function useSwitchLocalePath() {
  const route = useRoute();
  return (code: string) => localizedPath(route.fullPath, code);
}
export function useLocaleDomain(code = useFluentLocale().locale.value) {
  return config().domains[code] || null;
}
export function useLocaleContentCollection(name: string) {
  const { locale } = useFluentLocale();
  return `${name}_${locale.value}`;
}
