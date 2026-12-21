import { BAG_COUNTS, BLANK_COUNT } from "@/lib/game/types";

const TOTAL = BAG_COUNTS.reduce((sum, count) => sum + count, BLANK_COUNT);

/** Starting contents of the bag, for the rules text. */
export function TileCounts() {
  const entries = [
    ...BAG_COUNTS.map((count, digit) => ({ label: String(digit), count })),
    { label: "Blank", count: BLANK_COUNT },
  ];

  return (
    <div className="space-y-2">
      <p>The bag starts with {TOTAL} tiles:</p>
      <ul className="flex flex-wrap gap-1.5">
        {entries.map(({ label, count }) => (
          <li
            key={label}
            className="rounded-md border border-[var(--border)] px-2 py-0.5 tabular-nums"
          >
            <b className="text-[var(--foreground)]">{label}</b> × {count}
          </li>
        ))}
      </ul>
    </div>
  );
}
