"use client";

import { Highlighter, MessageCircleQuestion } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/ui/close-button";

import { useLesson } from "./lesson-context";
import { MAX_MARK_LENGTH } from "./schemas";

interface Selected {
  blockId: string;
  text: string;
  paragraph: string;
}

/** The words selected inside one paragraph of the lesson, or null. */
function readSelection(): Selected | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0).cloneRange();
  const start = range.startContainer;
  const element = (start instanceof Element ? start : start.parentElement)?.closest<HTMLElement>(
    "[data-text]",
  );
  if (!element) return null;
  // Selecting a whole paragraph often ends at the start of the next one.
  if (!element.contains(range.endContainer)) range.setEnd(element, element.childNodes.length);
  const text = range.toString().trim();
  if (text.length < 2 || text.length > MAX_MARK_LENGTH) return null;
  return { blockId: element.dataset.text!, text, paragraph: element.textContent ?? text };
}

/** Appears while words of the lesson are selected. At the bottom, clear of the phone's own menu. */
export function SelectionBar() {
  const { marks, addMark, setAsking } = useLesson();
  const [selected, setSelected] = useState<Selected | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      window.clearTimeout(timer);
      // Touching a button can clear the selection first, so it is forgotten a moment later.
      timer = window.setTimeout(() => setSelected(readSelection()), 250);
    };
    document.addEventListener("selectionchange", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", update);
    };
  }, []);

  if (!selected) return null;
  const isSaved = marks.some(
    (mark) =>
      mark.kind === "highlight" && mark.blockId === selected.blockId && mark.text === selected.text,
  );
  const finish = () => {
    window.getSelection()?.removeAllRanges();
    setSelected(null);
  };
  return (
    <div
      role="toolbar"
      aria-label="הטקסט שנבחר"
      onPointerDown={(event) => event.preventDefault()}
      className="fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex w-fit gap-1.5 rounded-lg border bg-card p-1.5 shadow-pop lg:bottom-6"
    >
      <Button
        size="sm"
        variant="secondary"
        disabled={isSaved}
        onClick={() => {
          void addMark("highlight", selected.blockId, selected.text);
          finish();
        }}
      >
        <Highlighter aria-hidden />
        הדגשה
      </Button>
      <Button
        size="sm"
        variant="ai"
        onClick={() => {
          setAsking({
            blockId: selected.blockId,
            paragraph: selected.paragraph,
            quote: selected.text,
          });
          finish();
        }}
      >
        <MessageCircleQuestion aria-hidden />
        שאלה ל־AI
      </Button>
      <CloseButton aria-label="ביטול הבחירה" onClick={finish} />
    </div>
  );
}
