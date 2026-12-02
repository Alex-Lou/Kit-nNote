import { describe, expect, it } from "vitest";
import { buildOfTag } from "./update";

describe("buildOfTag", () => {
  it("reads the build number of a release tag", () => {
    expect(buildOfTag("v0.1.0-build.42")).toBe(42);
    expect(buildOfTag("v1.2.3-build.7")).toBe(7);
  });
  it("ignores anything else", () => {
    expect(buildOfTag("v0.1.0")).toBeNull();
    expect(buildOfTag("v0.1.0-build.")).toBeNull();
    expect(buildOfTag(undefined)).toBeNull();
    expect(buildOfTag(12)).toBeNull();
  });
});
