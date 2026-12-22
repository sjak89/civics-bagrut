"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { routes } from "@/config/navigation";
import { callApi } from "@/lib/api/client";
import type {
  TutorAction,
  TutorConversation,
  TutorEvent,
  TutorMessage,
  TutorPart,
  TutorSource,
} from "@/types/domain";

import type { AskTutorInput } from "./schemas";

/** An answer that is being written. It belongs to one conversation, also when another is open. */
export interface TutorRun {
  conversationId: string | null;
  /** How many places in the material were found, or null while searching. */
  found: number | null;
  parts: TutorPart[];
  sources: TutorSource[];
  /** The finished answer is among the messages, and only the connection is still open. */
  isSaved: boolean;
}

export interface TutorFailure {
  conversationId: string | null;
  message: string;
}

interface Request {
  message: string;
  action?: TutorAction;
  retry?: boolean;
}

const newRun = (conversationId: string | null): TutorRun => ({
  conversationId,
  found: null,
  parts: [],
  sources: [],
  isSaved: false,
});

const NO_CONNECTION = "החיבור נותק באמצע. אפשר לנסות שוב.";

export function useTutor(initial: {
  conversations: TutorConversation[];
  conversationId: string | null;
  messages: TutorMessage[];
}) {
  const wantedId = useSearchParams().get("c");
  const [conversations, setConversations] = useState(initial.conversations);
  const [activeId, setActiveId] = useState(initial.conversationId);
  const [messages, setMessages] = useState(initial.messages);
  const [run, setRun] = useState<TutorRun | null>(null);
  const [failure, setFailure] = useState<TutorFailure | null>(null);
  const [loading, setLoading] = useState(false);
  const active = useRef(initial.conversationId);
  const stopper = useRef<AbortController | null>(null);

  const show = useCallback((id: string | null, shown: TutorMessage[]) => {
    active.current = id;
    setActiveId(id);
    setMessages(shown);
  }, []);

  const load = useCallback(
    async (id: string) => {
      show(id, []);
      setLoading(true);
      setFailure(null);
      const result = await callApi<TutorMessage[]>(`/api/tutor/conversations/${id}/messages`);
      if (active.current !== id) return;
      setLoading(false);
      if (result.ok) setMessages(result.data);
      else setFailure({ conversationId: id, message: result.message });
    },
    [show],
  );

  // The address says which conversation is open, so that Back and links work.
  useEffect(() => {
    if (wantedId === active.current) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the address bar
    if (wantedId) void load(wantedId);
    else {
      show(null, []);
      setLoading(false);
      setFailure(null);
    }
  }, [wantedId, load, show]);

  const open = useCallback((id: string | null) => {
    if (id === active.current) return;
    window.history.pushState(null, "", id ? routes.tutorConversation(id) : routes.tutor);
  }, []);

  /** Returns false when the message was not accepted, and the student should get it back. */
  async function send({ message, action, retry = false }: Request): Promise<boolean> {
    if (run) return true;
    let id = active.current;
    const draftId = `draft-${Date.now()}`;
    if (!retry) {
      setMessages((current) => [
        ...current,
        { id: draftId, role: "student", text: message, parts: [], sources: [], stopped: false },
      ]);
    }
    setFailure(null);
    setRun(newRun(id));
    const abort = new AbortController();
    stopper.current = abort;
    let accepted = retry;
    let finished = false;

    const handle = (event: TutorEvent) => {
      if (event.type === "start") {
        accepted = true;
        const isNew = id === null;
        const wasOpen = active.current === id;
        id = event.conversation.id;
        if (isNew) {
          setConversations((current) => [event.conversation, ...current]);
          if (wasOpen) {
            active.current = id;
            setActiveId(id);
            window.history.replaceState(null, "", routes.tutorConversation(id));
          }
        }
        setRun(newRun(id));
      } else if (event.type === "done") {
        finished = true;
        setConversations((current) => [
          event.conversation,
          ...current.filter((item) => item.id !== event.conversation.id),
        ]);
        if (active.current === id) {
          setMessages((current) =>
            current.some((item) => item.id === event.message.id)
              ? current
              : [...current, event.message],
          );
        }
        setRun((current) => current && { ...current, isSaved: true });
      } else if (event.type === "error") {
        finished = true;
        setFailure({ conversationId: id, message: event.message });
      } else {
        setRun((current) => current && extend(current, event));
      }
    };

    try {
      const input: AskTutorInput = { conversationId: id, message, action, retry };
      const response = await fetch("/api/tutor/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: abort.signal,
      });
      if (!response.ok || !response.body) {
        const { error } = await response.json();
        finished = true;
        setFailure({ conversationId: id, message: error.message });
      } else {
        for await (const event of readLines(response.body)) handle(event);
      }
      if (!finished) setFailure({ conversationId: id, message: NO_CONNECTION });
    } catch {
      if (abort.signal.aborted) {
        // The server saves what was written so far. Show that version once it is there.
        const stoppedId = id;
        await new Promise((resolve) => setTimeout(resolve, 700));
        if (stoppedId && active.current === stoppedId) await load(stoppedId);
      } else {
        setFailure({ conversationId: id, message: NO_CONNECTION });
      }
    } finally {
      stopper.current = null;
      setRun(null);
    }
    if (!accepted) setMessages((current) => current.filter((item) => item.id !== draftId));
    return accepted;
  }

  async function rename(id: string, title: string) {
    const result = await callApi(`/api/tutor/conversations/${id}`, {
      method: "PATCH",
      body: { title },
    });
    if (result.ok) {
      setConversations((current) =>
        current.map((item) => (item.id === id ? { ...item, title } : item)),
      );
    }
    return result;
  }

  async function remove(id: string) {
    const result = await callApi(`/api/tutor/conversations/${id}`, { method: "DELETE" });
    if (result.ok) {
      setConversations((current) => current.filter((item) => item.id !== id));
      if (active.current === id) {
        window.history.replaceState(null, "", routes.tutor);
      }
    }
    return result;
  }

  const isOpenRun = run !== null && run.conversationId === activeId;
  return {
    conversations,
    activeId,
    messages,
    loading,
    /** The answer that is being written in the open conversation. */
    run: isOpenRun && !run.isSaved ? run : null,
    /** An answer is being written, here or in another conversation. */
    isBusy: run !== null,
    failure: failure?.conversationId === activeId ? failure : null,
    open,
    send,
    stop: () => stopper.current?.abort(),
    reload: () => activeId && load(activeId),
    rename,
    remove,
  };
}

function extend(run: TutorRun, event: TutorEvent): TutorRun {
  switch (event.type) {
    case "found":
      return { ...run, found: event.count };
    case "part":
      return { ...run, parts: [...run.parts, { kind: event.kind, text: "" }] };
    case "text": {
      const last = run.parts.at(-1);
      if (!last) return run;
      return {
        ...run,
        parts: [...run.parts.slice(0, -1), { ...last, text: last.text + event.text }],
      };
    }
    case "source":
      return { ...run, sources: [...run.sources, event.source] };
    default:
      return run;
  }
}

async function* readLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<TutorEvent> {
  // Safari cannot loop over a stream directly.
  const reader = stream.pipeThrough(new TextDecoderStream() as never).getReader() as never as {
    read(): Promise<{ done: boolean; value?: string }>;
  };
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line) yield JSON.parse(line) as TutorEvent;
  }
}
