import { isBlankTile } from "@/lib/game";
import type { Tone } from "@/lib/game/standings";

type Props = {
  digit: number;
  blank?: boolean;
  size?: "rack" | "board";
  lastPlay?: boolean;
  muted?: boolean;
  /** Who placed the tile; shown as a coloured bottom edge. */
  tone?: Tone | "unknown";
  /** An unsubmitted draft tile. */
  draft?: boolean;
};

export function TileFace({
  digit,
  blank,
  size = "board",
  lastPlay = false,
  muted = false,
  tone,
  draft = false,
}: Props) {
  const isBlank = blank || isBlankTile(digit);
  const label = isBlankTile(digit) ? "" : String(digit);
  const rack = size === "rack";
  return (
    <span
      className={`pointer-events-none relative z-[1] flex items-center justify-center rounded-[3px] font-semibold shadow-sm ${
        muted
          ? "bg-[var(--faint)] text-[var(--tile-ink)] grayscale shadow-sm"
          : `${draft ? "bg-[var(--tile-draft)]" : "bg-[var(--tile)]"} text-[var(--tile-ink)] shadow-[0_0_0_1px_rgba(63,52,36,0.4),0_1px_0_#efe4cc,0_2px_4px_rgba(40,28,8,0.4)]`
      } ${tone ? `border-b-[3px] sm:border-b-4 ${tone === "you" ? "border-b-[var(--you)]" : tone === "opp" ? "border-b-[var(--opp)]" : "border-b-[var(--muted-3)]"}` : ""} ${rack ? "h-12 w-10 text-lg" : "h-[85%] w-[85%] text-[10px] sm:text-xs"} ${
        isBlank ? "ring-1 ring-inset ring-[var(--board-edge)]" : ""
      } ${lastPlay ? `last-play-tile ${tone === "opp" ? "tone-opp" : ""}` : ""} ${draft ? "draft-tile" : ""}`}
    >
      {label}
      {isBlank ? (
        <span
          className={`absolute ${rack ? "bottom-0.5 text-[8px] tracking-wide" : "bottom-px text-[6px]"} font-medium uppercase text-[var(--board-edge)]`}
        >
          blank
        </span>
      ) : null}
    </span>
  );
}
