import type { Metadata } from "next";
import Link from "next/link";
import { PATCH_NOTES } from "@/lib/patchNotes";

export const metadata: Metadata = {
  title: "What’s new · Fibblr",
  description: "Dated patch notes for Fibblr.",
};

export default function WhatsNewPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-16">
      <Link
        href="/"
        className="inline-flex w-fit items-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--background)]"
      >
        <span aria-hidden>←</span>
        Go back to lobby
      </Link>
      <div className="space-y-3">
        <p className="text-sm tracking-[0.2em] text-[var(--accent)] uppercase">
          Number tiles, Fibonacci words
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">What’s new</h1>
        <p className="text-base leading-7 text-[var(--muted)]">
          Patch notes for recent Fibblr updates, newest first.
        </p>
      </div>

      <div className="space-y-6">
        {PATCH_NOTES.map((day) => (
          <article
            key={day.date}
            className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <h2 className="text-2xl font-semibold">
              <time dateTime={day.date}>{day.label}</time>
            </h2>
            {day.sections.map((section) => (
              <section key={section.title}>
                <h3 className="font-semibold">{section.title}</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--muted)]">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
            {day.thanks ? (
              <p className="border-t border-[var(--border)] pt-4 text-sm leading-6 text-[var(--foreground)]">
                {day.thanks}
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </main>
  );
}
