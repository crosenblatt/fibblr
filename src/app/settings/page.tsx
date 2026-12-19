"use client";

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../convex/_generated/api";
import {
  COLOR_MODE_OPTIONS,
  COLOR_MODE_STORAGE_KEY,
  normalizeSettings,
  type ColorMode,
} from "@/lib/settings";

export default function SettingsPage() {
  const user = useQuery(api.users.current);
  const updateSettings = useMutation(api.users.updateSettings);
  const saved = normalizeSettings(user?.settings);
  const [draft, setDraft] = useState<{
    autoSortTiles: boolean;
    colorMode: ColorMode;
  } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const settings = draft ?? saved;

  async function save(next: { autoSortTiles: boolean; colorMode: ColorMode }) {
    setDraft(next);
    setPending(true);
    setStatus(null);
    document.documentElement.dataset.theme = next.colorMode;
    try {
      localStorage.setItem(COLOR_MODE_STORAGE_KEY, next.colorMode);
    } catch {
      // The account save below is the persistent copy.
    }
    try {
      await updateSettings(next);
      setStatus("Saved to your account.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-16">
      <Link
        href="/"
        className="fixed top-3 left-3 z-50 inline-flex items-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--surface)]/95 px-3 py-2 text-sm font-semibold text-[var(--accent)] shadow-md backdrop-blur hover:bg-[var(--background)]"
      >
        <span aria-hidden>←</span>
        Go back to lobby
      </Link>
      <div className="space-y-3 pt-8">
        <h1 className="text-4xl font-semibold tracking-tight">Settings</h1>
        <p className="text-base leading-7 text-[var(--muted)]">
          These choices stay with your account on every device you sign in from.
        </p>
      </div>

      {user === undefined ? (
        <p className="text-[var(--muted)]">Loading settings…</p>
      ) : user === null ? (
        <p className="text-[var(--muted)]">Could not load your account.</p>
      ) : (
        <>
          <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={settings.autoSortTiles}
                disabled={pending}
                onChange={(event) =>
                  void save({
                    ...settings,
                    autoSortTiles: event.target.checked,
                  })
                }
              />
              <span>
                <span className="block font-medium">Auto sort tiles</span>
                <span className="mt-1 block text-sm leading-6 text-[var(--muted)]">
                  Sort your rack when you open a game. You can still shuffle or
                  rearrange tiles during the game.
                </span>
              </span>
            </label>
          </section>

          <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-xl font-semibold">Color modes</h2>
            <div className="grid gap-2">
              {COLOR_MODE_OPTIONS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-3 ${
                    settings.colorMode === option.id
                      ? "border-[var(--accent)]"
                      : "border-[var(--border)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="color-mode"
                    className="mt-1"
                    checked={settings.colorMode === option.id}
                    disabled={pending}
                    onChange={() =>
                      void save({ ...settings, colorMode: option.id })
                    }
                  />
                  <span>
                    <span className="block font-medium">{option.label}</span>
                    <span className="mt-1 block text-sm text-[var(--muted)]">
                      {option.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>
          {status ? <p className="text-sm text-[var(--muted)]">{status}</p> : null}
        </>
      )}
    </main>
  );
}
