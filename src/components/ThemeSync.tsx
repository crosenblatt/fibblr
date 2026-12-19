"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../../convex/_generated/api";
import {
  COLOR_MODE_STORAGE_KEY,
  isColorMode,
  normalizeSettings,
} from "@/lib/settings";

function applyColorMode(mode: string) {
  const next = isColorMode(mode) ? mode : "default";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(COLOR_MODE_STORAGE_KEY, next);
  } catch {
    // Private mode can block storage; the account setting still applies.
  }
}

export function ThemeSync() {
  const { isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.current, isAuthenticated ? {} : "skip");

  useEffect(() => {
    try {
      const cached = localStorage.getItem(COLOR_MODE_STORAGE_KEY);
      if (cached) applyColorMode(cached);
    } catch {
      // Ignore storage access errors and wait for the account setting.
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    applyColorMode(normalizeSettings(user.settings).colorMode);
  }, [user]);

  return null;
}
