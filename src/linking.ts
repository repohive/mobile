import {
  APP_SCHEME,
  PLATFORM_HOST,
  PLATFORM_HOME_URL,
  PLATFORM_ORIGIN,
} from "./config";

/**
 * Deep-link resolution and navigation classification for the RepoHive shell.
 *
 * Security model: every inbound link (custom scheme or Universal/App Link) is
 * reduced to a path + query + fragment and re-anchored on PLATFORM_ORIGIN.
 * The host of an inbound URL is never copied into the result, so a crafted
 * link cannot navigate the authenticated WebView to a foreign origin.
 */

/** Short custom-scheme routes mapped onto control-plane paths. */
export const ROUTE_ALIASES: Readonly<Record<string, string>> = {
  "": "/",
  home: "/",
  dashboard: "/dashboard",
  runs: "/dashboard/runs",
  approvals: "/dashboard/approvals",
  repos: "/dashboard/repos",
  rollbacks: "/dashboard/rollbacks",
  logs: "/dashboard/logs",
  plans: "/dashboard/plans",
  billing: "/dashboard/billing",
  settings: "/dashboard/settings",
  setup: "/dashboard/setup",
  login: "/login",
  signup: "/signup",
};

export type LinkSource = "scheme" | "universal" | "internal";

export interface ResolvedLink {
  /** Safe canonical URL on PLATFORM_ORIGIN. */
  url: string;
  source: LinkSource;
}

const SAFE_PATH = /^\/[A-Za-z0-9\-._~!$&'()*+,;=:@/%]*$/;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** Collapse dot-segments and reject traversal / backslash tricks. */
function normalizePath(path: string): string | null {
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.includes("\\") || hasControlChars(path)) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (decoded.includes("\\") || decoded.includes("//") || hasControlChars(decoded)) return null;
  if (decoded.split("/").some((segment) => segment === ".." || segment === ".")) return null;
  if (!SAFE_PATH.test(path)) return null;
  return path;
}

function buildUrl(path: string, search: string, hash: string): string | null {
  const normalized = normalizePath(path);
  if (normalized === null) return null;
  const safeSearch = search && search !== "?" ? search : "";
  const safeHash = hash && hash !== "#" ? hash : "";
  if (hasControlChars(safeSearch) || hasControlChars(safeHash)) return null;
  const url = `${PLATFORM_ORIGIN}${normalized}${safeSearch}${safeHash}`;
  // Defence in depth: confirm the result really is on the platform origin.
  try {
    const parsed = new URL(url);
    if (parsed.origin !== PLATFORM_ORIGIN || parsed.username || parsed.password) return null;
  } catch {
    return null;
  }
  return url;
}

function isPlatformHttps(parsed: URL): boolean {
  return (
    parsed.protocol === "https:" &&
    parsed.hostname.toLowerCase() === PLATFORM_HOST &&
    parsed.port === "" &&
    parsed.username === "" &&
    parsed.password === ""
  );
}

/**
 * Resolve an inbound URL into a canonical control-plane URL.
 * Returns `null` when the link is not a recognised, safe RepoHive link.
 */
export function resolveDeepLink(input: string | null | undefined): ResolvedLink | null {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || hasControlChars(raw)) return null;
  // URL parsers silently collapse dot-segments (including %2e), so reject
  // traversal sequences in the raw path before parsing.
  const rawPath = raw.split(/[?#]/, 1)[0];
  if (/\\|%5c/i.test(rawPath)) return null;
  if (rawPath.replace(/%2e/gi, ".").split("/").some((s) => s === ".." || s === ".")) return null;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  const scheme = parsed.protocol.replace(/:$/, "").toLowerCase();

  if (scheme === APP_SCHEME) {
    if (parsed.username || parsed.password || parsed.port) return null;
    // `repohive://runs/123` -> host "runs", pathname "/123".
    // `repohive:///dashboard` -> host "", pathname "/dashboard".
    const host = parsed.hostname.toLowerCase();
    const rest = parsed.pathname === "/" ? "" : parsed.pathname;
    let path: string;
    if (host === "" ) {
      path = rest || "/";
    } else if (host === PLATFORM_HOST) {
      // repohive://platform.repohive.stashdev.com/dashboard
      path = rest || "/";
    } else if (Object.prototype.hasOwnProperty.call(ROUTE_ALIASES, host)) {
      const base = ROUTE_ALIASES[host];
      path = rest ? `${base === "/" ? "" : base}${rest}` : base;
    } else {
      // Unknown first segment: treat it as a literal control-plane path.
      path = `/${host}${rest}`;
    }
    const url = buildUrl(path, parsed.search, parsed.hash);
    return url ? { url, source: "scheme" } : null;
  }

  if (scheme === "https" || scheme === "http") {
    if (!isPlatformHttps(parsed)) return null;
    const url = buildUrl(parsed.pathname || "/", parsed.search, parsed.hash);
    return url ? { url, source: "universal" } : null;
  }

  return null;
}

/** Convenience: canonical URL or the platform home when the link is invalid. */
export function resolveDeepLinkOrHome(input: string | null | undefined): string {
  return resolveDeepLink(input)?.url ?? PLATFORM_HOME_URL;
}

export type NavigationDecision =
  /** Load inside the app WebView. */
  | { kind: "internal" }
  /** GitHub OAuth / App-install flow: keep in WebView so the callback returns to the session. */
  | { kind: "auth" }
  /** Open in the system in-app browser (expo-web-browser). */
  | { kind: "external-browser" }
  /** Hand to the OS (mailto:, tel:, ...). */
  | { kind: "system" }
  /** Custom-scheme deep link: resolve and load the canonical URL. */
  | { kind: "deeplink"; url: string }
  /** Refuse to load (unsafe scheme or malformed URL). */
  | { kind: "block" };

const SYSTEM_SCHEMES = new Set(["mailto:", "tel:", "sms:"]);

/** GitHub paths that are part of sign-in or app installation round-trips. */
const GITHUB_AUTH_PATH = /^\/(login|sessions|signup|password_reset|account\/choose|apps\/[^/]+\/installations|settings\/installations)(\/|$)/;

export function classifyNavigation(target: string): NavigationDecision {
  if (typeof target !== "string" || !target) return { kind: "block" };
  if (target === "about:blank") return { kind: "internal" };

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return { kind: "block" };
  }
  const scheme = parsed.protocol.toLowerCase();

  if (scheme === "https:" || scheme === "http:") {
    const host = parsed.hostname.toLowerCase();
    if (scheme === "https:" && host === PLATFORM_HOST && !parsed.username && !parsed.password) {
      return { kind: "internal" };
    }
    if (scheme === "http:" && host === PLATFORM_HOST) {
      // Never load the control plane over plaintext; upgrade instead.
      const upgraded = resolveDeepLink(`https://${PLATFORM_HOST}${parsed.pathname}${parsed.search}${parsed.hash}`);
      return upgraded ? { kind: "deeplink", url: upgraded.url } : { kind: "block" };
    }
    if (scheme === "https:" && (host === "github.com" || host === "www.github.com")) {
      return GITHUB_AUTH_PATH.test(parsed.pathname)
        ? { kind: "auth" }
        : { kind: "external-browser" };
    }
    return { kind: "external-browser" };
  }

  if (scheme === `${APP_SCHEME}:`) {
    const resolved = resolveDeepLink(target);
    return resolved ? { kind: "deeplink", url: resolved.url } : { kind: "block" };
  }

  if (SYSTEM_SCHEMES.has(scheme)) return { kind: "system" };
  if (scheme === "about:") return { kind: "block" };
  return { kind: "block" };
}

/** True when the WebView may load the request itself. */
export function shouldKeepInWebView(target: string): boolean {
  const decision = classifyNavigation(target);
  return decision.kind === "internal" || decision.kind === "auth";
}

/** True when the URL is an http(s) URL that is safe to hand to a browser. */
export function isSafeExternalUrl(target: string): boolean {
  try {
    const parsed = new URL(target);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}
