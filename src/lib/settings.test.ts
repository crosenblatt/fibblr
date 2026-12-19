import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normalizeSettings } from "./settings";

describe("normalizeSettings", () => {
  it("fills defaults when the account has no saved settings", () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps known color modes and ignores unknown values", () => {
    expect(
      normalizeSettings({ autoSortTiles: true, colorMode: "deuteranopia" }),
    ).toEqual({ autoSortTiles: true, colorMode: "deuteranopia" });
    expect(
      normalizeSettings({ autoSortTiles: false, colorMode: "neon" }),
    ).toEqual({ autoSortTiles: false, colorMode: "default" });
  });
});
