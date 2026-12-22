import { describe, expect, it } from "vitest";
import { PATCH_NOTES } from "./patchNotes";

describe("patch notes", () => {
  it("lists days newest first and includes today's notes", () => {
    const dates = PATCH_NOTES.map((day) => day.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(new Set(dates).size).toBe(dates.length);
    expect(PATCH_NOTES[0]?.date).toBe("2026-12-22");
    expect(PATCH_NOTES[0]?.sections.some((section) => section.title === "Practice mode")).toBe(
      true,
    );
    expect(
      PATCH_NOTES.find((day) => day.date === "2026-12-18")?.sections.some((section) =>
        section.items.some((item) => item.includes("Score badges")),
      ),
    ).toBe(true);
    expect(
      PATCH_NOTES.find((day) => day.date === "2026-12-21")?.sections.some((section) =>
        section.items.some((item) => item.includes("View recap")),
      ),
    ).toBe(true);
  });
});
