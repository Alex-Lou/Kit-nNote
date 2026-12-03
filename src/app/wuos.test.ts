import { describe, expect, it } from "vitest";
import { cssVarsOf, lookOf } from "./wuos";

const colors = Object.fromEntries(
  ["bg", "elev1", "elev2", "elev3", "surface", "text", "text2", "muted", "accent", "accent2", "onAccent", "danger", "line"].map((k, i) => [k, `#0000${String(i).padStart(2, "0")}ff`]),
);
const raw = { found: true, version: 1, light: 0, colors, font: "ROUND", digits: "WUOS" };

describe("WuOS's look", () => {
  it("reads WuOS's answer", () => {
    const look = lookOf(raw);
    expect(look?.light).toBe(false);
    expect(look?.font).toBe("ROUND");
    expect(lookOf({ ...raw, light: 1 })?.light).toBe(true);
  });

  it("ignores no WuOS, another version or a missing colour", () => {
    expect(lookOf({ found: false })).toBeNull();
    expect(lookOf({ ...raw, version: 2 })).toBeNull();
    const { danger: _danger, ...rest } = colors;
    expect(lookOf({ ...raw, colors: rest })).toBeNull();
    expect(lookOf(null)).toBeNull();
  });

  it("maps WuOS's colours onto our roles", () => {
    const vars = cssVarsOf(lookOf(raw)!);
    expect(vars["--color-bg"]).toBe(colors.bg);
    expect(vars["--color-bg-2"]).toBe(colors.elev1);
    expect(vars["--color-primary"]).toBe(colors.accent);
    expect(vars["--color-accent"]).toBe(colors.accent2);
    expect(vars["--color-text-muted"]).toBe(colors.text2);
    expect(vars["--app-bg"]).toContain(colors.bg);
  });

  it("draws WuOS's background gradient only when there is one", () => {
    expect(cssVarsOf(lookOf(raw)!)["--app-bg"]).not.toContain("linear-gradient");
    expect(cssVarsOf(lookOf({ ...raw, colors: { ...colors, bg2: colors.bg } })!)["--app-bg"]).not.toContain("linear-gradient");
    expect(cssVarsOf(lookOf({ ...raw, colors: { ...colors, bg2: "#123456ff" } })!)["--app-bg"]).toContain("#123456ff");
  });
});
