"use client";

import { ArrowUp, GraduationCap, MessagesSquare, Plus, RotateCw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { routes } from "@/config/navigation";
import { ReadAloud } from "@/features/voice/read-aloud";
import { Character } from "@/features/learn/live/character";
import { cn } from "@/lib/utils";
import type { TutorAction, TutorConversation, TutorMessage } from "@/types/domain";

import { ConversationList } from "./conversation-list";
import { MAX_MESSAGE_LENGTH } from "./schemas";
import { SourceList, TutorAnswer } from "./tutor-answer";
import { useTutor, type TutorRun } from "./use-tutor";

/** `start` opens a new conversation: the student completes it with a topic. */
const actions: { action: TutorAction; label: string; start?: string }[] = [
  { action: "simpler", label: "תסביר לי בפשטות", start: "תסביר לי בפשטות מה זה " },
  { action: "example", label: "תן לי דוגמה", start: "תן לי דוגמה ל" },
  { action: "rephrase", label: "תסביר בדרך אחרת" },
  { action: "exam", label: "מה חשוב לבגרות?", start: "מה חשוב לדעת לבגרות על " },
  { action: "quiz", label: "תבחן אותי" },
  { action: "compare", label: "השווה בין המושגים", start: "השווה בין המושגים " },
];

export function TutorChat({
  initial,
  topics,
  hasMaterial,
}: {
  initial: {
    conversations: TutorConversation[];
    conversationId: string | null;
    messages: TutorMessage[];
  };
  topics: string[];
  hasMaterial: boolean;
}) {
  const tutor = useTutor(initial);
  const { messages, run, failure, isBusy } = tutor;
  const [draft, setDraft] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isEmpty = messages.length === 0 && !run && !tutor.loading;
  const last = messages.at(-1);
  const isUnanswered = last?.role === "student" && !run && !tutor.loading;
  const asked = messages.filter((message) => message.role === "student").length;
  const listRef = useStickToEnd([tutor.activeId, asked, messages.length, run, failure]);

  async function send(message: string, action?: TutorAction) {
    const text = message.trim();
    if (!text || isBusy || tutor.loading) return;
    if (!action) setDraft("");
    const accepted = await tutor.send({ message: text, action });
    // Nothing was saved, so the student gets their words back.
    if (!accepted && !action) setDraft((current) => current || text);
  }

  function start(text: string) {
    setDraft(text);
    const input = inputRef.current;
    input?.focus();
    requestAnimationFrame(() => input?.setSelectionRange(text.length, text.length));
  }

  function openNew() {
    tutor.open(null);
    setListOpen(false);
    inputRef.current?.focus();
  }

  const list = (
    <ConversationList
      conversations={tutor.conversations}
      activeId={tutor.activeId}
      onOpen={(id) => {
        tutor.open(id);
        setListOpen(false);
      }}
      onRename={tutor.rename}
      onDelete={tutor.remove}
    />
  );
  const title = tutor.conversations.find((item) => item.id === tutor.activeId)?.title;

  return (
    <div className="flex h-[calc(100dvh-10.75rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] min-h-84 overflow-hidden rounded-2xl border bg-card shadow-card in-data-[keyboard=open]:h-[calc(100dvh-var(--keyboard)-5.25rem-env(safe-area-inset-top))] in-data-[keyboard=open]:min-h-0 lg:h-[calc(100dvh-8.5rem)]">
      <aside className="hidden w-64 shrink-0 flex-col border-e xl:flex" aria-label="השיחות שלי">
        <div className="p-3">
          <Button variant="secondary" className="w-full" onClick={openNew}>
            <Plus aria-hidden />
            שיחה חדשה
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-3">{list}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
          <span className="max-lg:hidden">
            <TutorAvatar />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg leading-tight font-bold max-lg:sr-only">המורה האישי</h1>
            <p className="truncate text-sm text-muted-foreground max-lg:ps-1">
              {title ?? "עונה לפי חומרי הלימוד שלך"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden"
            aria-label="השיחות שלי"
            onClick={() => setListOpen(true)}
          >
            <MessagesSquare aria-hidden />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="xl:hidden"
            aria-label="שיחה חדשה"
            onClick={openNew}
          >
            <Plus aria-hidden />
          </Button>
        </div>
        <Dialog open={listOpen} onOpenChange={setListOpen}>
          <DialogContent side="bottom" className="xl:hidden">
            <DialogTitle>השיחות שלי</DialogTitle>
            <DialogDescription className="sr-only">בחירת שיחה קודמת</DialogDescription>
            <div className="mt-4">{list}</div>
          </DialogContent>
        </Dialog>

        <div
          ref={listRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6"
          role="log"
          aria-label="השיחה"
          aria-busy={run !== null}
        >
          {isEmpty && !failure ? (
            <Welcome
              topics={topics}
              hasMaterial={hasMaterial}
              onTopic={(topic) => send(`תסביר לי את המושג ${topic}`)}
            />
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {tutor.loading && <LoadingMessages />}
              {messages.map((message) => (
                <Message key={message.id} message={message} />
              ))}
              {run && <RunningAnswer run={run} />}
              {!run && (failure || isUnanswered) && (
                <div className="space-y-3">
                  <Notice variant="error" role="alert">
                    {failure?.message ?? "ההודעה האחרונה עוד לא קיבלה תשובה."}
                  </Notice>
                  {isUnanswered ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => tutor.send({ message: "", retry: true })}
                    >
                      <RotateCw aria-hidden />
                      לנסות שוב
                    </Button>
                  ) : (
                    failure &&
                    messages.length === 0 &&
                    tutor.activeId && (
                      <Button variant="secondary" size="sm" onClick={tutor.reload}>
                        <RotateCw aria-hidden />
                        טעינה מחדש
                      </Button>
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t px-4 pt-3 pb-4 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <ul
              className="-mx-4 mb-3 scrollbar-none flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6"
              aria-label="פעולות מהירות"
            >
              {actions
                .filter((item) => !isEmpty || item.start || item.action === "quiz")
                .map(({ action, label, start: words }) => (
                  <li key={action} className="shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || tutor.loading}
                      onClick={() => (isEmpty && words ? start(words) : send(label, action))}
                      className="h-11 rounded-full border px-4 text-sm whitespace-nowrap transition-colors hover:border-ai/40 hover:bg-ai-soft hover:text-ai disabled:opacity-45"
                    >
                      {label}
                    </button>
                  </li>
                ))}
            </ul>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send(draft);
              }}
              className="flex items-end gap-2 rounded-xl border border-input p-1.5 ps-4 transition-[border-color,box-shadow] focus-within:border-ai focus-within:ring-3 focus-within:ring-ai/15"
            >
              <textarea
                ref={inputRef}
                value={draft}
                rows={1}
                maxLength={MAX_MESSAGE_LENGTH}
                aria-label="הודעה למורה"
                placeholder="שאלה באזרחות"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(draft);
                  }
                }}
                className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-normal outline-none placeholder:text-muted-foreground"
              />
              {run ? (
                <Button variant="secondary" size="icon" onClick={tutor.stop} aria-label="עצירה">
                  <Square className="fill-current" aria-hidden />
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="ai"
                  size="icon"
                  disabled={!draft.trim() || isBusy || tutor.loading}
                  aria-label="שליחה"
                >
                  <ArrowUp aria-hidden />
                </Button>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

const TOP_SPACE = 12;

/** The end of the conversation, or the place where the last question is at the top. */
function endOf(element: HTMLElement) {
  const question = [...element.querySelectorAll("[data-question]")].at(-1);
  if (!question) return element.scrollHeight;
  const top = question.getBoundingClientRect().top - element.getBoundingClientRect().top;
  return Math.min(element.scrollHeight, element.scrollTop + top - TOP_SPACE);
}

/**
 * Follows the end of the conversation, unless the student scrolled up to read. A long answer is
 * read from its start, so the last question never leaves the top of the screen by itself.
 */
function useStickToEnd(changes: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [conversationId, asked, count, run] = changes;
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onScroll = () => {
      atEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
    };
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, []);
  // The keyboard of a phone takes half of the room.
  useEffect(() => {
    const viewport = window.visualViewport;
    const onResize = () =>
      requestAnimationFrame(() => {
        if (document.documentElement.dataset.keyboard !== "open") return;
        // Safari moved the page up to show the box, which is now in sight anyway.
        window.scrollTo({ top: 0 });
        const element = ref.current;
        if (element && atEnd.current) element.scrollTop = endOf(element);
      });
    viewport?.addEventListener("resize", onResize);
    return () => viewport?.removeEventListener("resize", onResize);
  }, []);
  // A new question or another conversation always starts at the end.
  useEffect(() => {
    atEnd.current = true;
  }, [conversationId, asked]);
  useEffect(() => {
    const element = ref.current;
    // An empty conversation is a welcome screen, which is read from its start.
    if (element && atEnd.current) element.scrollTop = count || run ? endOf(element) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists what changes the height
  }, changes);
  return ref;
}

function Welcome({
  topics,
  hasMaterial,
  onTopic,
}: {
  topics: string[];
  hasMaterial: boolean;
  onTopic: (topic: string) => void;
}) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center text-center">
      <div className="relative grid place-items-center">
        <span
          aria-hidden
          className="absolute size-64 rounded-full bg-[radial-gradient(closest-side,rgb(150_90_255/0.55),transparent)]"
        />
        <Character
          look="teacher"
          mood="happy"
          isActive
          className="relative h-28 w-20 sm:h-40 sm:w-28"
        />
      </div>
      <h2 className="mt-3 text-xl font-bold tracking-tight sm:mt-4 sm:text-2xl">מה נלמד עכשיו?</h2>
      {hasMaterial ? (
        <p className="mt-1 max-w-[42ch] leading-relaxed text-muted-foreground">
          אפשר לשאול כל שאלה באזרחות. התשובות נשענות על החומרים שלך, ומה שלא כתוב בהם מסומן.
        </p>
      ) : (
        <>
          <p className="mt-1 max-w-[42ch] leading-relaxed text-muted-foreground">
            עוד אין חומרי לימוד בחשבון, ולכן המורה יענה מהידע הכללי שלו. אחרי שהקבצים שלך ינותחו,
            הוא יענה לפיהם.
          </p>
          <Button asChild variant="secondary" className="mt-4">
            <Link href={routes.materials}>העלאת חומרי לימוד</Link>
          </Button>
        </>
      )}
      {topics.length > 0 && (
        <ul className="mt-5 flex max-w-xl flex-wrap justify-center gap-2" aria-label="מהחומרים שלך">
          {topics.map((topic) => (
            <li key={topic}>
              <button
                type="button"
                onClick={() => onTopic(topic)}
                className="min-h-11 rounded-md bg-ai-soft px-4 text-[0.9375rem] font-medium text-ai transition-colors hover:bg-ai/15"
              >
                {topic}
              </button>
            </li>
          ))}
        </ul>
      )}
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

function Message({ message }: { message: TutorMessage }) {
  if (message.role === "student") {
    return (
      <div className="flex" data-question>
        <div className="max-w-[88%] rounded-xl rounded-ss-sm bg-primary px-4 py-3 leading-relaxed break-words whitespace-pre-line text-primary-foreground selectable sm:max-w-[78%]">
          <span className="sr-only">ההודעה שלך: </span>
          {message.text}
        </div>
      </div>
    );
  }
  return (
    <div>
      <span className="sr-only">המורה: </span>
      <TutorAnswer parts={message.parts} sources={message.sources} />
      <ReadAloud text={message.parts.map((part) => part.text).join("\n")} />
      <SourceList sources={shownSources(message)} className="mt-2" />
      {message.stopped && <Badge className="mt-2">התשובה נעצרה באמצע</Badge>}
    </div>
  );
}

function RunningAnswer({ run }: { run: TutorRun }) {
  const isWriting = run.parts.length > 0;
  return (
    <div className="space-y-3">
      {isWriting && <TutorAnswer parts={run.parts} sources={run.sources} />}
      <p role="status" className="flex items-center gap-2.5 text-sm text-ai">
        <span className="flex gap-1" aria-hidden>
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-1.5 animate-pulse rounded-full bg-ai"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
        <span className={isWriting ? "sr-only" : undefined}>
          {run.found === null
            ? "מחפש בחומרים שלך"
            : run.found === 0
              ? "לא נמצא קטע מתאים בחומרים, כותב תשובה"
              : `נמצאו ${run.found} קטעים בחומרים שלך, כותב תשובה`}
        </span>
      </p>
    </div>
  );
}

function LoadingMessages() {
  return (
    <div className="space-y-6" role="status" aria-label="השיחה נטענת">
      <Skeleton className="h-12 w-3/5 rounded-xl" />
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

/** What a question or a hint rests on is not listed: it would give the answer away. */
function shownSources({ parts, sources }: TutorMessage) {
  return sources.filter(({ number }) => parts.some((part) => part.text.includes(`[${number}]`)));
}
