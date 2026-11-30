import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerApiBaseUrl, normalizeApiBaseUrl, PUBLIC_API_URL } from "./api-url";

describe("normalizeApiBaseUrl", () => {
  it("adds a single /v1 and drops trailing slashes", () => {
    expect(normalizeApiBaseUrl("https://api.x.dev")).toBe("https://api.x.dev/v1");
    expect(normalizeApiBaseUrl("https://api.x.dev/")).toBe("https://api.x.dev/v1");
    expect(normalizeApiBaseUrl("https://api.x.dev/v1")).toBe("https://api.x.dev/v1");
    expect(normalizeApiBaseUrl("https://api.x.dev/v1//")).toBe("https://api.x.dev/v1");
  });
});

describe("getServerApiBaseUrl", () => {
  it("uses the configured URL, normalized", () => {
    expect(getServerApiBaseUrl("https://api.x.dev/")).toBe("https://api.x.dev/v1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("falls back to the public API when unset or blank", () => {
    // An undefined argument reads the env, so blank it to keep the caller's shell out of the test.
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(getServerApiBaseUrl()).toBe(PUBLIC_API_URL);
    expect(getServerApiBaseUrl(undefined)).toBe(PUBLIC_API_URL);
    expect(getServerApiBaseUrl("  ")).toBe(PUBLIC_API_URL);
  });
});
