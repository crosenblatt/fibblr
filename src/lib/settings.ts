export const COLOR_MODES = [
  "default",
  "dark",
  "high-contrast",
  "deuteranopia",
  "tritanopia",
] as const;

export type ColorMode = (typeof COLOR_MODES)[number];

export type UserSettings = {
  autoSortTiles: boolean;
  colorMode: ColorMode;
};

export const DEFAULT_SETTINGS: UserSettings = {
  autoSortTiles: false,
  colorMode: "default",
};

export const COLOR_MODE_OPTIONS: {
  id: ColorMode;
  label: string;
  description: string;
}[] = [
  {
    id: "default",
    label: "Default",
    description: "The current green felt table.",
  },
  {
    id: "dark",
    label: "Dark",
    description: "A darker table with cooler neutrals.",
  },
  {
    id: "high-contrast",
    label: "High contrast",
    description: "Black, white, and strong board colors.",
  },
  {
    id: "deuteranopia",
    label: "Red-green colorblind",
    description: "Board and player colors shifted away from red-green pairs.",
  },
  {
    id: "tritanopia",
    label: "Blue-yellow colorblind",
    description: "Board and player colors shifted away from blue-yellow pairs.",
  },
];

export function isColorMode(value: string): value is ColorMode {
  return (COLOR_MODES as readonly string[]).includes(value);
}

export function normalizeSettings(
  settings: { autoSortTiles?: boolean; colorMode?: string } | null | undefined,
): UserSettings {
  return {
    autoSortTiles: settings?.autoSortTiles === true,
    colorMode:
      settings?.colorMode && isColorMode(settings.colorMode)
        ? settings.colorMode
        : DEFAULT_SETTINGS.colorMode,
  };
}

export const COLOR_MODE_STORAGE_KEY = "fibblr-color-mode";
