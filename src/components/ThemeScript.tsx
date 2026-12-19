"use client";

import { useServerInsertedHTML } from "next/navigation";
import { useRef } from "react";

const THEME_SCRIPT =
  'try{var m=localStorage.getItem("fibblr-color-mode");if(m==="default"||m==="dark"||m==="high-contrast"||m==="deuteranopia"||m==="tritanopia")document.documentElement.dataset.theme=m}catch(e){}';

export function ThemeScript() {
  const inserted = useRef(false);

  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
  });

  return null;
}
