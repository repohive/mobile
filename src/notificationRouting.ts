import { PLATFORM_ORIGIN } from "./config";
import { resolveDeepLink } from "./linking";

export const NOTIFICATION_CHANNELS = {
  approvals: {
    id: "approvals",
    name: "Approvals",
    description: "Pending agent approval requests requiring your decision",
  },
  runs: {
    id: "runs",
    name: "Agent Runs",
    description: "Status updates for completed and failed agent runs",
  },
  alerts: {
    id: "alerts",
    name: "Critical Alerts",
    description: "Kill-switch toggles and high-priority operational alerts",
  },
} as const;

export type NotificationChannelId = keyof typeof NOTIFICATION_CHANNELS;

export type PushRegistrationStatus = "granted" | "denied" | "unconfigured";

export interface PushRegistrationResult {
  status: PushRegistrationStatus;
  token?: string;
  platform: "ios" | "android";
  reason?: string;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Resolve a push notification's `data` payload to a canonical control-plane
 * URL using `resolveDeepLink`. Pure and safe against untrusted payloads.
 */
export function extractNotificationUrl(data: unknown): string | null {
  if (!isRecord(data)) return null;

  if (typeof data.url === "string" && data.url.trim().length > 0) {
    const resolved = resolveDeepLink(data.url.trim());
    if (resolved) return resolved.url;
  }

  if (typeof data.route === "string" && data.route.trim().startsWith("/")) {
    const route = data.route.trim();
    if (!route.startsWith("//")) {
      const resolved = resolveDeepLink(`${PLATFORM_ORIGIN}${route}`);
      if (resolved) return resolved.url;
    }
  }

  const runId = data.run_id ?? data.runId;
  if (typeof runId === "string" && SAFE_ID_RE.test(runId)) {
    const resolved = resolveDeepLink(`${PLATFORM_ORIGIN}/dashboard/runs/${runId}`);
    if (resolved) return resolved.url;
  }

  return null;
}
