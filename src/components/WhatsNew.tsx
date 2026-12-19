"use client";

import { useEffect, useId, useState } from "react";

const UPDATES = [
  {
    title: "Bug fixes",
    items: [
      "The recent-games feed now scrolls to the bottom and stops, instead of looping on some browsers.",
      "Last plays and the move log show tiles in sequence order, not the order they were clicked.",
      "A rematch opens with the previous game’s result in the move log.",
      "Finished rooms show the time the game ended, not the time the room was opened.",
      "A one-tile opening play on the center square now scores correctly.",
    ],
  },
  {
    title: "Plan a move while you wait",
    items: [
      "When it is not your turn, you can still drag tiles onto the board. They stay grayed out, and a legal layout still shows its potential score.",
    ],
  },
  {
    title: "See how a score was counted",
    items: [
      "Click a play in the move log to open a breakdown of the sequences, bonuses, and total.",
    ],
  },
  {
    title: "Tab reminders",
    items: [
      "If games are waiting on you, the browser tab title shows the count, like (2) Fibblr.",
    ],
  },
];

export function WhatsNew() {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-fit rounded-md border border-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--accent)] hover:bg-[var(--background)]"
      >
        What&apos;s new?
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="max-h-[min(44rem,calc(100vh-2.5rem))] w-full max-w-lg overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-2xl font-semibold">
                What&apos;s new?
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--muted)] hover:border-[var(--accent)]"
              >
                Close
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm leading-6 text-[var(--muted)]">
              {UPDATES.map((section) => (
                <section key={section.title}>
                  <h3 className="font-semibold text-[var(--foreground)]">{section.title}</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
              <p className="border-t border-[var(--border)] pt-4 text-[var(--foreground)]">
                Thanks to Abode for the substantial UI improvements earlier
                today, including the redesigned scoring, move highlights, and
                home-page turn display.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
