import { MAX_BRIDGE_PAYLOAD_LENGTH, parseBridgeMessage } from "../src/bridge";

const ok = (raw: unknown) => {
  const result = parseBridgeMessage(raw);
  if (!result.ok) throw new Error(`expected ok, got: ${result.error}`);
  return result.message;
};

describe("parseBridgeMessage: valid messages", () => {
  it("parses READY", () => {
    expect(ok('{"type":"READY"}')).toEqual({ type: "READY" });
  });

  it("parses HAPTIC with default and explicit styles", () => {
    expect(ok('{"type":"HAPTIC"}')).toEqual({ type: "HAPTIC", style: "light" });
    expect(ok('{"type":"HAPTIC","style":"success"}')).toEqual({ type: "HAPTIC", style: "success" });
    expect(ok('{"type":"HAPTIC","style":"selection"}')).toEqual({
      type: "HAPTIC",
      style: "selection",
    });
  });

  it("parses SHARE", () => {
    expect(
      ok('{"type":"SHARE","title":"Run 12","message":"Fixed","url":"https://platform.repohive.stashdev.com/dashboard/runs/12"}'),
    ).toEqual({
      type: "SHARE",
      title: "Run 12",
      message: "Fixed",
      url: "https://platform.repohive.stashdev.com/dashboard/runs/12",
    });
    expect(ok('{"type":"SHARE","url":"https://example.com"}')).toEqual({
      type: "SHARE",
      url: "https://example.com",
    });
  });

  it("parses OPEN_EXTERNAL and PUSH_REGISTER_REQUEST", () => {
    expect(ok('{"type":"OPEN_EXTERNAL","url":"https://docs.repohive.stashdev.com"}')).toEqual({
      type: "OPEN_EXTERNAL",
      url: "https://docs.repohive.stashdev.com",
    });
    expect(ok('{"type":"PUSH_REGISTER_REQUEST"}')).toEqual({ type: "PUSH_REGISTER_REQUEST" });
    expect(ok('{"type":"LOCAL_NOTIFICATION_TEST"}')).toEqual({ type: "LOCAL_NOTIFICATION_TEST" });
    expect(
      ok(
        '{"type":"LOCAL_NOTIFICATION_TEST","title":"Test","body":"Hello","route":"/dashboard/approvals"}',
      ),
    ).toEqual({
      type: "LOCAL_NOTIFICATION_TEST",
      title: "Test",
      body: "Hello",
      route: "/dashboard/approvals",
    });
  });

  it("ignores unknown extra fields", () => {
    expect(ok('{"type":"READY","extra":123}')).toEqual({ type: "READY" });
  });
});

describe("parseBridgeMessage: invalid payloads", () => {
  it.each([
    ["not json", "not json"],
    ["empty string", ""],
    ["array", "[]"],
    ["null", "null"],
    ["number", "42"],
    ["string", '"READY"'],
    ["missing type", "{}"],
    ["non-string type", '{"type":5}'],
    ["unknown type", '{"type":"EVAL","code":"x"}'],
    ["bad haptic style", '{"type":"HAPTIC","style":"explode"}'],
    ["non-string haptic style", '{"type":"HAPTIC","style":1}'],
    ["share without content", '{"type":"SHARE"}'],
    ["share javascript url", '{"type":"SHARE","url":"javascript:alert(1)"}'],
    ["share non-string message", '{"type":"SHARE","message":{"a":1}}'],
    ["open external missing url", '{"type":"OPEN_EXTERNAL"}'],
    ["open external file url", '{"type":"OPEN_EXTERNAL","url":"file:///etc/passwd"}'],
    ["open external with credentials", '{"type":"OPEN_EXTERNAL","url":"https://a:b@example.com"}'],
    ["open external intent", '{"type":"OPEN_EXTERNAL","url":"intent://scan"}'],
    ["local notification traversal route", '{"type":"LOCAL_NOTIFICATION_TEST","route":"/dashboard/../x"}'],
    ["local notification protocol-relative route", '{"type":"LOCAL_NOTIFICATION_TEST","route":"//evil.com"}'],
  ])("rejects %s", (_label, raw) => {
    expect(parseBridgeMessage(raw).ok).toBe(false);
  });

  it("rejects non-string payloads", () => {
    expect(parseBridgeMessage({ type: "READY" }).ok).toBe(false);
    expect(parseBridgeMessage(undefined).ok).toBe(false);
  });

  it("rejects oversized payloads", () => {
    const raw = JSON.stringify({ type: "SHARE", message: "x".repeat(MAX_BRIDGE_PAYLOAD_LENGTH) });
    expect(parseBridgeMessage(raw).ok).toBe(false);
  });

  it("rejects prototype pollution shaped payloads", () => {
    expect(parseBridgeMessage('{"__proto__":{"type":"READY"}}').ok).toBe(false);
  });
});
