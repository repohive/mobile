/**
 * Typed, schema-validated bridge for messages posted by the control-plane web
 * app via `window.ReactNativeWebView.postMessage(JSON.stringify(msg))`.
 *
 * Parsing is pure (no React Native imports) so it is unit-testable in Node.
 */

export const HAPTIC_STYLES = [
  "light",
  "medium",
  "heavy",
  "success",
  "warning",
  "error",
  "selection",
] as const;
export type HapticStyle = (typeof HAPTIC_STYLES)[number];

export type BridgeMessage =
  | { type: "READY" }
  | { type: "HAPTIC"; style: HapticStyle }
  | { type: "SHARE"; title?: string; message?: string; url?: string }
  | { type: "OPEN_EXTERNAL"; url: string }
  | { type: "PUSH_REGISTER_REQUEST" }
  | { type: "LOCAL_NOTIFICATION_TEST"; title?: string; body?: string; route?: string };

export type BridgeParseResult =
  | { ok: true; message: BridgeMessage }
  | { ok: false; error: string };

export const MAX_BRIDGE_PAYLOAD_LENGTH = 16_384;
const MAX_TEXT_LENGTH = 2_000;
const MAX_URL_LENGTH = 2_048;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown, max: number): string | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || value.length > max) return null;
  return value;
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_URL_LENGTH) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function isSafeRoute(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("..");
}

/** Parse and validate a raw `postMessage` payload. Never throws. */
export function parseBridgeMessage(raw: unknown): BridgeParseResult {
  if (typeof raw !== "string") return { ok: false, error: "payload must be a string" };
  if (raw.length > MAX_BRIDGE_PAYLOAD_LENGTH) return { ok: false, error: "payload too large" };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "payload is not valid JSON" };
  }
  if (!isRecord(data)) return { ok: false, error: "payload must be an object" };
  if (typeof data.type !== "string") return { ok: false, error: "missing message type" };

  switch (data.type) {
    case "READY":
      return { ok: true, message: { type: "READY" } };

    case "HAPTIC": {
      const style = data.style === undefined ? "light" : data.style;
      if (typeof style !== "string" || !(HAPTIC_STYLES as readonly string[]).includes(style)) {
        return { ok: false, error: "invalid haptic style" };
      }
      return { ok: true, message: { type: "HAPTIC", style: style as HapticStyle } };
    }

    case "SHARE": {
      const title = optionalString(data.title, MAX_TEXT_LENGTH);
      const message = optionalString(data.message, MAX_TEXT_LENGTH);
      const url = optionalString(data.url, MAX_URL_LENGTH);
      if (title === null || message === null || url === null) {
        return { ok: false, error: "invalid share fields" };
      }
      if (url !== undefined && !isHttpUrl(url)) return { ok: false, error: "invalid share url" };
      if (!message && !url) return { ok: false, error: "share requires message or url" };
      const share: BridgeMessage = { type: "SHARE" };
      if (title !== undefined) share.title = title;
      if (message !== undefined) share.message = message;
      if (url !== undefined) share.url = url;
      return { ok: true, message: share };
    }

    case "OPEN_EXTERNAL":
      if (!isHttpUrl(data.url)) return { ok: false, error: "invalid external url" };
      return { ok: true, message: { type: "OPEN_EXTERNAL", url: data.url } };

    case "PUSH_REGISTER_REQUEST":
      return { ok: true, message: { type: "PUSH_REGISTER_REQUEST" } };

    case "LOCAL_NOTIFICATION_TEST": {
      const title = optionalString(data.title, MAX_TEXT_LENGTH);
      const body = optionalString(data.body, MAX_TEXT_LENGTH);
      const route = optionalString(data.route, MAX_URL_LENGTH);
      if (title === null || body === null || route === null) {
        return { ok: false, error: "invalid local notification fields" };
      }
      if (route !== undefined && !isSafeRoute(route)) {
        return { ok: false, error: "invalid notification route" };
      }
      const msg: BridgeMessage = { type: "LOCAL_NOTIFICATION_TEST" };
      if (title !== undefined) msg.title = title;
      if (body !== undefined) msg.body = body;
      if (route !== undefined) msg.route = route;
      return { ok: true, message: msg };
    }

    default:
      return { ok: false, error: `unknown message type: ${data.type.slice(0, 40)}` };
  }
}
