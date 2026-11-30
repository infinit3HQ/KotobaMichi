import { describe, expect, it } from "vitest";
import { redactEvent, redactUrl, redactValue } from "./redact";

describe("redactUrl", () => {
  it("redacts reset and verify tokens", () => {
    expect(redactUrl("https://x.dev/reset-password?token=abc123")).toBe("https://x.dev/reset-password?token=REDACTED");
    expect(redactUrl("/verify-email?lang=en&token=abc#top")).toBe("/verify-email?lang=en&token=REDACTED#top");
  });

  it("redacts oauth codes and keeps other params", () => {
    expect(redactUrl("/cb?code=xyz&state=1")).toBe("/cb?code=REDACTED&state=1");
  });

  it("leaves unrelated urls and look-alike params alone", () => {
    expect(redactUrl("/words?q=token")).toBe("/words?q=token");
    expect(redactUrl("/x?mytoken=1")).toBe("/x?mytoken=1");
  });
});

describe("redactEvent", () => {
  it("scrubs properties and person props without touching the input", () => {
    const event = {
      event: "$pageview",
      properties: { $current_url: "https://x.dev/verify-email?token=t1", count: 2 },
      $set_once: { $initial_current_url: "https://x.dev/reset-password?token=t2" },
    };
    const out = redactEvent(event);
    expect(out.properties?.$current_url).toBe("https://x.dev/verify-email?token=REDACTED");
    expect(out.properties?.count).toBe(2);
    expect(out.$set_once?.$initial_current_url).toBe("https://x.dev/reset-password?token=REDACTED");
    expect(event.properties.$current_url).toBe("https://x.dev/verify-email?token=t1");
  });
});

describe("redactUrl, token-like params", () => {
  it("redacts oauth tokens in the query and the fragment", () => {
    expect(redactUrl("/cb?access_token=a1&refresh_token=r1&state=s")).toBe(
      "/cb?access_token=REDACTED&refresh_token=REDACTED&state=s"
    );
    expect(redactUrl("/cb#id_token=x.y.z&expires=3600")).toBe("/cb#id_token=REDACTED&expires=3600");
  });

  it("is case-insensitive and stops at quotes", () => {
    expect(redactUrl('href="/reset-password?TOKEN=abc"')).toBe('href="/reset-password?TOKEN=REDACTED"');
  });
});

describe("redactValue", () => {
  it("redacts strings in nested objects and arrays", () => {
    const input = {
      a: { b: ["/verify-email?token=t1", { c: "/x?code=c1" }] },
      n: 3,
      flag: true,
      none: null,
    };
    expect(redactValue(input)).toEqual({
      a: { b: ["/verify-email?token=REDACTED", { c: "/x?code=REDACTED" }] },
      n: 3,
      flag: true,
      none: null,
    });
    expect(input.a.b[0]).toBe("/verify-email?token=t1");
  });

  it("stops at a cycle instead of recursing forever", () => {
    const loop: Record<string, unknown> = { url: "/r?token=t" };
    loop.self = loop;
    const out = redactValue(loop) as Record<string, unknown>;
    expect(out.url).toBe("/r?token=REDACTED");
  });
});

describe("redactEvent, autocapture shapes", () => {
  it("scrubs $current_url, $elements hrefs and $elements_chain", () => {
    const event = {
      event: "$autocapture",
      properties: {
        $current_url: "https://x.dev/reset-password?token=t1",
        $pathname: "/reset-password",
        $elements: [
          { tag_name: "a", attr__href: "/verify-email?token=t2", $el_text: "Verify" },
          { tag_name: "div", attributes: { href: "/cb?code=c3" } },
        ],
        $elements_chain: 'a:attr__href="/verify-email?token=t4"nth-child="1"',
      },
    };
    const out = redactEvent(event);
    expect(out.properties.$current_url).toBe("https://x.dev/reset-password?token=REDACTED");
    expect(out.properties.$pathname).toBe("/reset-password");
    expect(out.properties.$elements[0].attr__href).toBe("/verify-email?token=REDACTED");
    expect(out.properties.$elements[0].$el_text).toBe("Verify");
    expect((out.properties.$elements[1] as { attributes: { href: string } }).attributes.href).toBe(
      "/cb?code=REDACTED"
    );
    expect(out.properties.$elements_chain).toBe('a:attr__href="/verify-email?token=REDACTED"nth-child="1"');
    expect(event.properties.$elements[0].attr__href).toBe("/verify-email?token=t2");
  });

  it("keeps a missing property bag missing", () => {
    const event: { event: string; properties?: Record<string, unknown> } = { event: "x" };
    expect(redactEvent(event).properties).toBeUndefined();
  });
});
