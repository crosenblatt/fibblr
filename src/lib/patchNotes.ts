export type PatchNoteSection = {
  title: string;
  items: string[];
};

export type PatchNoteDay = {
  /** Calendar date in America/New_York, YYYY-MM-DD. */
  date: string;
  label: string;
  sections: PatchNoteSection[];
  thanks?: string;
};

/** Newest day first. Add a new entry at the top when shipping player-facing changes. */
export const PATCH_NOTES: PatchNoteDay[] = [
  {
    date: "2026-12-22",
    label: "December 22, 2026",
    sections: [
      {
        title: "Practice mode",
        items: [
          "Play against a bot on Easy, Medium or Hard. Open it with Practice on the home page.",
          "A coach, on by default, shows you when a higher-scoring play was available.",
          "Practice games run on your device and are not saved. Leaving the page ends the game.",
        ],
      },
    ],
  },
  {
    date: "2026-12-21",
    label: "December 21, 2026",
    sections: [
      {
        title: "How to play",
        items: [
          "The home page and the in-game How to play now list how many of each tile the bag starts with.",
        ],
      },
      {
        title: "Game recaps",
        items: [
          "Finished games now have a recap: a score chart, highlights, the tiles each player got, and the biggest plays you missed.",
          "Open it with View recap after a game or from your match history. Recaps are kept for 30 days.",
          "Games that finished before this update, or were in progress during it, do not have one.",
        ],
      },
    ],
  },
  {
    date: "2026-12-18",
    label: "December 18, 2026",
    sections: [
      {
        title: "Settings",
        items: [
          "Auto sort tiles orders your rack when you open a game. You can still shuffle or rearrange tiles during the game.",
          "Color modes include Default, Dark, High contrast, Red-green colorblind, and Blue-yellow colorblind.",
          "Settings stay with your account on every device you sign in from.",
        ],
      },
      {
        title: "Phones",
        items: [
          "The board shrinks so Recall Tiles stays on screen after you place a tile.",
          "Score badges shrink with the board and sit on the tile corner, so the digit stays visible.",
        ],
      },
      {
        title: "What’s new",
        items: [
          "What’s new is now a page of dated patch notes.",
        ],
      },
    ],
  },
  {
    date: "2026-12-17",
    label: "December 17, 2026",
    sections: [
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
    ],
    thanks:
      "Thanks to Abode for the substantial UI improvements, including the redesigned scoring, move highlights, and home-page turn display.",
  },
];
