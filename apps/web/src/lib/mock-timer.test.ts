import { describe, expect, it } from "vitest";
import { timeLeftAnnouncement } from "./mock-timer";

const min = (value: number) => value * 60_000;

describe("timeLeftAnnouncement", () => {
  it("is silent above ten minutes", () => {
    expect(timeLeftAnnouncement(min(30))).toBe("");
    expect(timeLeftAnnouncement(min(10) + 1)).toBe("");
  });

  it("changes only when a threshold is crossed", () => {
    expect(timeLeftAnnouncement(min(10))).toBe("10 minutes left in this section");
    expect(timeLeftAnnouncement(min(6))).toBe("10 minutes left in this section");
    expect(timeLeftAnnouncement(min(5))).toBe("5 minutes left in this section");
    expect(timeLeftAnnouncement(min(1) + 1)).toBe("5 minutes left in this section");
    expect(timeLeftAnnouncement(min(1))).toBe("1 minute left in this section");
    expect(timeLeftAnnouncement(0)).toBe("1 minute left in this section");
  });
});
