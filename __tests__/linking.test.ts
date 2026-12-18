import {
  classifyNavigation,
  isSafeExternalUrl,
  resolveDeepLink,
  resolveDeepLinkOrHome,
  shouldKeepInWebView,
} from "../src/linking";

const P = "https://platform.repohive.stashdev.com";

describe("resolveDeepLink: custom scheme", () => {
  it.each([
    ["repohive://", `${P}/`],
    ["repohive://dashboard", `${P}/dashboard`],
    ["repohive:///dashboard", `${P}/dashboard`],
    ["repohive://runs", `${P}/dashboard/runs`],
    ["repohive://runs/123", `${P}/dashboard/runs/123`],
    ["repohive://approvals", `${P}/dashboard/approvals`],
    ["repohive://repos", `${P}/dashboard/repos`],
    ["repohive://login", `${P}/login`],
    ["repohive://signup", `${P}/signup`],
    ["repohive://settings", `${P}/dashboard/settings`],
    ["repohive://dashboard/runs/abc", `${P}/dashboard/runs/abc`],
    ["repohive://platform.repohive.stashdev.com/dashboard/repos", `${P}/dashboard/repos`],
    ["REPOHIVE://Dashboard", `${P}/dashboard`],
  ])("resolves %s -> %s", (input, expected) => {
    expect(resolveDeepLink(input)).toEqual({ url: expected, source: "scheme" });
  });

  it("preserves query parameters and fragments", () => {
    expect(resolveDeepLink("repohive://runs?status=failed&repo=core#top")?.url).toBe(
      `${P}/dashboard/runs?status=failed&repo=core#top`,
    );
    expect(resolveDeepLink("repohive://login?next=%2Fdashboard%2Fapprovals")?.url).toBe(
      `${P}/login?next=%2Fdashboard%2Fapprovals`,
    );
  });

  it("maps unknown first segments to a literal control-plane path", () => {
    expect(resolveDeepLink("repohive://invite/xyz")?.url).toBe(`${P}/invite/xyz`);
  });
});

describe("resolveDeepLink: universal / app links", () => {
  it.each([
    [`${P}/`, `${P}/`],
    [`${P}/dashboard`, `${P}/dashboard`],
    [`${P}/dashboard/runs/42?tab=logs`, `${P}/dashboard/runs/42?tab=logs`],
    ["https://PLATFORM.repohive.stashdev.com/login", `${P}/login`],
  ])("resolves %s -> %s", (input, expected) => {
    expect(resolveDeepLink(input)).toEqual({ url: expected, source: "universal" });
  });
});

describe("resolveDeepLink: open-redirect and injection blocking", () => {
  it.each([
    "https://evil.example/dashboard",
    "https://platform.repohive.stashdev.com.evil.example/dashboard",
    "https://evilplatform.repohive.stashdev.com/",
    "https://docs.repohive.stashdev.com/",
    "http://platform.repohive.stashdev.com/dashboard",
    "https://platform.repohive.stashdev.com:8443/dashboard",
    "https://user:pass@platform.repohive.stashdev.com/dashboard",
    "https://evil.example/?next=https://platform.repohive.stashdev.com/",
    "javascript:alert(1)",
    "data:text/html,<h1>x</h1>",
    "file:///etc/passwd",
    "intent://dashboard#Intent;scheme=repohive;end",
    "repohive://user@evil.example/dashboard",
    "repohive://dashboard/../../..%2f",
    "repohive://dashboard/%2e%2e/%2e%2e/admin",
    "repohive://dashboard/..%2f..%2f",
    "repohive://dash\\board",
    "repohive://dashboard/%5c..",
    "repohive://dashboard//evil",
    "repohive://dashboard/%0aSet-Cookie:x",
    "not a url",
    "",
  ])("rejects %s", (input) => {
    expect(resolveDeepLink(input)).toBeNull();
  });

  it("rejects non-string input", () => {
    expect(resolveDeepLink(undefined)).toBeNull();
    expect(resolveDeepLink(null)).toBeNull();
  });

  it("falls back to home for invalid links", () => {
    expect(resolveDeepLinkOrHome("https://evil.example")).toBe(`${P}/`);
    expect(resolveDeepLinkOrHome("repohive://runs/7")).toBe(`${P}/dashboard/runs/7`);
  });
});

describe("classifyNavigation", () => {
  it("keeps control-plane pages inside the WebView", () => {
    expect(classifyNavigation(`${P}/dashboard`)).toEqual({ kind: "internal" });
    expect(classifyNavigation("about:blank")).toEqual({ kind: "internal" });
    expect(shouldKeepInWebView(`${P}/login`)).toBe(true);
  });

  it("keeps GitHub OAuth and app-install flows inside the WebView", () => {
    expect(classifyNavigation("https://github.com/login/oauth/authorize?client_id=x")).toEqual({
      kind: "auth",
    });
    expect(classifyNavigation("https://github.com/login?return_to=y")).toEqual({ kind: "auth" });
    expect(classifyNavigation("https://github.com/sessions/two-factor")).toEqual({ kind: "auth" });
    expect(classifyNavigation("https://github.com/apps/repohive/installations/new")).toEqual({
      kind: "auth",
    });
    expect(shouldKeepInWebView("https://github.com/login/oauth/authorize")).toBe(true);
  });

  it("opens ordinary GitHub pages and other external links in the browser", () => {
    for (const url of [
      "https://github.com/repohive/core",
      "https://github.com/repohive/core/pull/12",
      "https://docs.repohive.stashdev.com/self-hosting",
      "https://repohive.stashdev.com/",
      "https://example.com/",
    ]) {
      expect(classifyNavigation(url)).toEqual({ kind: "external-browser" });
      expect(shouldKeepInWebView(url)).toBe(false);
    }
  });

  it("does not treat look-alike hosts as the control plane", () => {
    expect(classifyNavigation("https://platform.repohive.stashdev.com.evil.example/")).toEqual({
      kind: "external-browser",
    });
    expect(classifyNavigation("https://github.com.evil.example/login")).toEqual({
      kind: "external-browser",
    });
    expect(classifyNavigation("http://platform.repohive.stashdev.com/dashboard")).toEqual({
      kind: "deeplink",
      url: `${P}/dashboard`,
    });
  });

  it("resolves custom-scheme navigations and hands system schemes to the OS", () => {
    expect(classifyNavigation("repohive://approvals")).toEqual({
      kind: "deeplink",
      url: `${P}/dashboard/approvals`,
    });
    expect(classifyNavigation("mailto:hello@example.com")).toEqual({ kind: "system" });
    expect(classifyNavigation("tel:+15551234567")).toEqual({ kind: "system" });
  });

  it("blocks unsafe or malformed URLs", () => {
    for (const url of ["javascript:alert(1)", "file:///etc/passwd", "intent://x", "", "::::"]) {
      expect(classifyNavigation(url)).toEqual({ kind: "block" });
    }
  });

  it("validates external URLs", () => {
    expect(isSafeExternalUrl("https://github.com")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("https://u:p@example.com")).toBe(false);
  });
});
