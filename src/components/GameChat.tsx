"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export function GameChat({
  code,
  enabled,
}: {
  code: string;
  enabled: boolean;
}) {
  const messages = useQuery(
    api.chat.listMessages,
    enabled ? { code } : "skip",
  );
  const sendMessage = useMutation(api.chat.sendMessage);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function onSend(event: React.FormEvent) {
    event.preventDefault();
    if (!enabled) return;
    const next = text.trim();
    if (!next) return;
    setError(null);
    setText("");
    try {
      await sendMessage({ code, text: next });
    } catch (err) {
      setText(next);
      setError(err instanceof Error ? err.message : "Could not send.");
    }
  }

  return (
    <section className="flex min-h-48 flex-1 flex-col rounded-md border border-[var(--border)] bg-[var(--surface)]">
      <h2 className="border-b border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--accent)]">
        Chat
      </h2>
      <div className="flex max-h-56 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2 text-sm">
        {!enabled ? (
          <p className="text-[var(--muted)]">Join the game to chat.</p>
        ) : messages === undefined ? (
          <p className="text-[var(--muted)]">Loading…</p>
        ) : messages.length === 0 ? (
          <p className="text-[var(--muted)]">No messages yet.</p>
        ) : (
          messages.map((message) => (
            <p key={message._id}>
              <span className="text-[var(--accent)]">{message.name}: </span>
              <span className="whitespace-pre-wrap break-words">{message.text}</span>
            </p>
          ))
        )}
        <div ref={bottom} />
      </div>
      <form onSubmit={onSend} className="flex gap-2 border-t border-[var(--border)] p-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={!enabled}
          maxLength={240}
          placeholder="Message"
          className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5 text-sm outline-none focus:border-[var(--accent)] disabled:opacity-40"
        />
        <button
          type="submit"
          disabled={!enabled || text.trim().length === 0}
          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--accent-ink)] disabled:opacity-40"
        >
          Send
        </button>
      </form>
      {error ? <p className="px-3 pb-2 text-xs text-red-300">{error}</p> : null}
    </section>
  );
}
