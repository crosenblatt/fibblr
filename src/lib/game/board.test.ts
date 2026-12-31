import { describe, expect, it } from "vitest";
import { premiumAt, premiumLabel } from "./board";
import { CENTER } from "./types";

describe("premiumAt", () => {
  it("distinguishes number and sequence multipliers on both boards", () => {
    expect(premiumLabel[premiumAt(0, 3)]).toBe("2N");
    expect(premiumLabel[premiumAt(1, 5)]).toBe("3N");
    expect(premiumLabel[premiumAt(1, 1)]).toBe("2X");
    expect(premiumLabel[premiumAt(0, 0)]).toBe("3X");
  });

  it("marks the official center as a double-word star", () => {
    expect(premiumAt(CENTER, CENTER)).toBe("center");
  });

  it("places triple words in the corners", () => {
    expect(premiumAt(0, 0)).toBe("tw");
    expect(premiumAt(14, 14)).toBe("tw");
  });

  it("places double-number and triple-number squares", () => {
    expect(premiumAt(0, 3)).toBe("dl");
    expect(premiumAt(1, 5)).toBe("tl");
  });
});
