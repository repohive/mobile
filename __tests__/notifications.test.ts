import {
  extractNotificationUrl,
  NOTIFICATION_CHANNELS,
} from "../src/notificationRouting";

describe("NOTIFICATION_CHANNELS", () => {
  it("defines approvals, runs, and alerts channels", () => {
    expect(NOTIFICATION_CHANNELS.approvals.id).toBe("approvals");
    expect(NOTIFICATION_CHANNELS.runs.id).toBe("runs");
    expect(NOTIFICATION_CHANNELS.alerts.id).toBe("alerts");
  });
});

describe("extractNotificationUrl", () => {
  it("resolves custom scheme data.url", () => {
    expect(extractNotificationUrl({ url: "repohive://runs/run_123" })).toBe(
      "https://platform.repohive.stashdev.com/dashboard/runs/run_123",
    );
  });

  it("resolves https platform data.url", () => {
    expect(
      extractNotificationUrl({
        url: "https://platform.repohive.stashdev.com/dashboard/approvals",
      }),
    ).toBe("https://platform.repohive.stashdev.com/dashboard/approvals");
  });

  it("resolves relative data.route", () => {
    expect(extractNotificationUrl({ route: "/dashboard/approvals" })).toBe(
      "https://platform.repohive.stashdev.com/dashboard/approvals",
    );
  });

  it("resolves data.run_id and data.runId fallbacks", () => {
    expect(extractNotificationUrl({ run_id: "abc-123" })).toBe(
      "https://platform.repohive.stashdev.com/dashboard/runs/abc-123",
    );
    expect(extractNotificationUrl({ runId: "xyz_456" })).toBe(
      "https://platform.repohive.stashdev.com/dashboard/runs/xyz_456",
    );
  });

  it("rejects untrusted hosts, protocol-relative routes, and path traversal", () => {
    expect(extractNotificationUrl({ url: "https://evil.example.com/phish" })).toBeNull();
    expect(extractNotificationUrl({ url: "javascript:alert(1)" })).toBeNull();
    expect(extractNotificationUrl({ route: "//evil.example.com/phish" })).toBeNull();
    expect(extractNotificationUrl({ route: "/dashboard/../secret" })).toBeNull();
    expect(extractNotificationUrl({ run_id: "../../etc/passwd" })).toBeNull();
    expect(extractNotificationUrl(null)).toBeNull();
    expect(extractNotificationUrl("repohive://runs/1")).toBeNull();
    expect(extractNotificationUrl({})).toBeNull();
  });
});
