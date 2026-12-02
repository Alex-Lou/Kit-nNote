import { describe, expect, it } from "vitest";
import { backupIsDue, daysAgo, daysLeft, isExpired } from "./trash";

const DAY = 24 * 60 * 60 * 1000;
const now = 1_000 * DAY;

describe("trash", () => {
  it("keeps a note 30 days, then lets it go", () => {
    expect(isExpired(now - 29 * DAY, now)).toBe(false);
    expect(isExpired(now - 30 * DAY, now)).toBe(true);
  });
  it("counts the days left, never below 1 while kept", () => {
    expect(daysLeft(now, now)).toBe(30);
    expect(daysLeft(now - 10.5 * DAY, now)).toBe(20);
    expect(daysLeft(now - 29.9 * DAY, now)).toBe(1);
  });
});

describe("backup reminder", () => {
  it("is due when never done or older than 14 days, with notes to lose", () => {
    expect(backupIsDue(null, 3, now)).toBe(true);
    expect(backupIsDue(now - 15 * DAY, 3, now)).toBe(true);
    expect(backupIsDue(now - 2 * DAY, 3, now)).toBe(false);
    expect(backupIsDue(null, 0, now)).toBe(false);
  });
  it("says when", () => {
    expect(daysAgo(now, now)).toBe("aujourd'hui");
    expect(daysAgo(now - DAY, now)).toBe("hier");
    expect(daysAgo(now - 5 * DAY, now)).toBe("il y a 5 jours");
  });
});
