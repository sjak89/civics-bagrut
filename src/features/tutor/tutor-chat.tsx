"use client";

import { ArrowUp, GraduationCap, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types/domain";

const NOT_CONNECTED_REPLY =
  "המורה האישי עוד לא מחובר, ולכן אין כאן תשובה אמיתית. ההודעה מוצגת רק במסך הזה ולא נשלחה לשום מקום.";

export function TutorChat({
  sampleConversation,
  suggestions,
}: {
  sampleConversation: ChatMessage[];
  suggestions: string[];
}) {
  const [messages, setMessages] = useState(sampleConversation);
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isSample = messages.some((message) => message.sample);
  const count = messages.length;

  useEffect(() => {
    const list = listRef.current;
    // Leave the sample conversation at its start; follow only new messages.
    if (list && !isSample) list.scrollTop = list.scrollHeight;
  }, [count, isSample]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    // Phase 2: replace the system message with TutorGateway.streamAnswer().
    setMessages((current) => [
      ...current.filter((message) => !message.sample),
      { id: crypto.randomUUID(), role: "student", text: trimmed },
      { id: crypto.randomUUID(), role: "system", text: NOT_CONNECTED_REPLY },
    ]);
    setDraft("");
  }

  return (
    <div className="flex h-[calc(100dvh-10.75rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] min-h-104 flex-col overflow-hidden rounded-2xl border bg-card shadow-card lg:h-[calc(100dvh-8.5rem)]">
      <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-6">
        <TutorAvatar />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg leading-tight font-bold">המורה האישי</h1>
          <p className="text-sm text-muted-foreground">עוד לא מחובר</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={messages.length === 0}
          onClick={() => {
            setMessages([]);
            inputRef.current?.focus();
          }}
        >
          <Plus aria-hidden />
          <span className="max-[22.5rem]:sr-only">שיחה חדשה</span>
        </Button>
      </div>

      <div
        ref={listRef}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6"
        role="log"
        aria-label="השיחה"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <TutorAvatar className="size-16 [&>svg]:size-8" />
            <h2 className="mt-4 text-xl font-semibold">מה נלמד עכשיו?</h2>
            <p className="mt-1 max-w-[38ch] leading-relaxed text-muted-foreground">
              אפשר לכתוב שאלה או לבחור אחת מההצעות. תשובות יגיעו כשהמורה יחובר.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {isSample && (
              <Notice variant="sample">
                זו שיחה לדוגמה שנכתבה מראש, כדי להראות איך ייראה שיעור עם המורה.
              </Notice>
            )}
            {messages.map((message) => (
              <Message key={message.id} message={message} />
            ))}
          </div>
        )}
      </div>

      <div className="border-t px-4 pt-3 pb-4 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <ul
            className="-mx-4 mb-3 scrollbar-none flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
            aria-label="שאלות מוצעות"
          >
            {suggestions.map((suggestion) => (
              <li key={suggestion} className="shrink-0">
                <button
                  type="button"
                  onClick={() => send(suggestion)}
                  className="h-10 rounded-full border px-4 text-sm whitespace-nowrap transition-colors hover:border-ai/40 hover:bg-ai-soft hover:text-ai"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(draft);
            }}
            className="flex items-end gap-2 rounded-xl border border-input p-1.5 ps-4 transition-[border-color,box-shadow] focus-within:border-ai focus-within:ring-3 focus-within:ring-ai/15"
          >
            <textarea
              ref={inputRef}
              value={draft}
              rows={1}
              aria-label="הודעה למורה"
              placeholder="שאלה באזרחות"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  send(draft);
                }
              }}
              className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-normal outline-none placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              variant="ai"
              size="icon"
              disabled={!draft.trim()}
              aria-label="שליחה"
            >
              <ArrowUp aria-hidden />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function TutorAvatar({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full bg-ai-soft text-ai",
        className,
      )}
      aria-hidden
    >
      <GraduationCap className="size-6" strokeWidth={1.75} />
    </span>
  );
}

function Message({ message }: { message: ChatMessage }) {
  if (message.role === "system") return <Notice variant="disconnected">{message.text}</Notice>;
  const fromStudent = message.role === "student";
  return (
    <div className={cn("flex", fromStudent ? "justify-start" : "justify-end")}>
      <div className="max-w-[88%] sm:max-w-[78%]">
        <div
          className={cn(
            "rounded-xl px-4 py-3 leading-relaxed whitespace-pre-line",
            fromStudent ? "rounded-ss-sm bg-primary text-white" : "rounded-se-sm bg-ai-soft",
          )}
        >
          <span className="sr-only">{fromStudent ? "תלמיד/ה: " : "המורה: "}</span>
          {message.text}
        </div>
        {!fromStudent && message.sample && (
          <Badge className="mt-1.5 bg-transparent px-1">תשובה לדוגמה</Badge>
        )}
      </div>
    </div>
  );
}
