import { useCallback, useEffect, useState } from "react";

import { DRAFTS_KEY } from "@/config/storage";

const MAX_DRAFTS = 6;

interface Draft {
  key: string;
  text: string;
}

function readDrafts(): Draft[] {
  try {
    const drafts: unknown = JSON.parse(localStorage.getItem(DRAFTS_KEY) ?? "[]");
    return Array.isArray(drafts) ? drafts : [];
  } catch {
    return [];
  }
}

/** Keeps the newest drafts. An empty text removes its draft. */
function writeDraft(key: string, text: string) {
  const others = readDrafts().filter((draft) => draft.key !== key);
  const drafts = text.trim() ? [{ key, text }, ...others].slice(0, MAX_DRAFTS) : others;
  try {
    if (drafts.length > 0) localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    else localStorage.removeItem(DRAFTS_KEY);
  } catch {
    // Private browsing. The text is still on the screen.
  }
}

/**
 * The text of a long answer. A phone may throw a page away while the student looks at another
 * app, so what was typed is kept on the device until it is sent. Saving "" forgets it.
 */
export function useDraft(key: string, initial = "") {
  const [text, setText] = useState(initial);
  useEffect(() => {
    // Deferred: the server does not know this storage.
    const restore = window.setTimeout(() => {
      const draft = readDrafts().find((item) => item.key === key);
      if (draft) setText((current) => current || draft.text);
    }, 0);
    return () => window.clearTimeout(restore);
  }, [key]);
  const change = useCallback(
    (next: string) => {
      setText(next);
      writeDraft(key, next);
    },
    [key],
  );
  const forget = useCallback(() => writeDraft(key, ""), [key]);
  return { text, change, forget };
}
