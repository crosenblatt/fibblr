import { BAG_DESCRIPTION, TILE_COUNTS } from "@/lib/game/rules";

/** Starting contents of the bag, for the rules text. */
export function TileCounts() {
  return (
    <div className="space-y-2">
      <p>{BAG_DESCRIPTION}</p>
      <ul className="flex flex-wrap gap-1.5">
        {TILE_COUNTS.map(({ label, count }) => (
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
