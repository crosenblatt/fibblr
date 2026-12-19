import Link from "next/link";

export function WhatsNew() {
  return (
    <Link
      href="/whats-new"
      className="inline-flex w-fit rounded-md border border-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--accent)] hover:bg-[var(--background)]"
    >
      What&apos;s new?
    </Link>
  );
}
