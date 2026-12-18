"use client";

import { useQuery } from "convex/react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { api } from "../../convex/_generated/api";

const BASE_TITLE = "Fibblr";

export function TurnTitle() {
  const rooms = useQuery(api.rooms.listMine);
  const pathname = usePathname();
  const yourTurnCount = rooms?.filter((room) => room.yourTurn).length ?? 0;

  useEffect(() => {
    document.title =
      yourTurnCount > 0 ? `(${yourTurnCount}) ${BASE_TITLE}` : BASE_TITLE;
  }, [yourTurnCount, pathname]);

  return null;
}
