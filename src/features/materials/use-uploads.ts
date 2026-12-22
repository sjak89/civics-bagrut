"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { validateFile } from "@/features/materials/file-rules";
import { callApi } from "@/lib/api/client";

export interface Upload {
  id: string;
  file: File;
  state: "waiting" | "sending" | "finishing" | "failed";
  progress: number;
  error: string | null;
  /** False when the file itself is the problem. */
  canRetry: boolean;
}

const MAX_PARALLEL = 3;

/** Sends files to storage, a few at a time, and reports the progress of each. */
export function useUploads() {
  const router = useRouter();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const queue = useRef<{ id: string; file: File }[]>([]);
  const active = useRef(new Map<string, AbortController>());
  const workers = useRef(0);

  const change = useCallback((id: string, values: Partial<Upload>) => {
    setUploads((current) =>
      current.map((upload) => (upload.id === id ? { ...upload, ...values } : upload)),
    );
  }, []);

  const startWaiting = useCallback(async () => {
    if (workers.current >= MAX_PARALLEL) return;
    workers.current++;
    for (let next = queue.current.shift(); next; next = queue.current.shift()) {
      const { id, file } = next;
      const controller = new AbortController();
      active.current.set(id, controller);
      const error = await send(file, controller.signal, (values) => change(id, values));
      active.current.delete(id);
      if (controller.signal.aborted) continue;
      if (error) {
        change(id, { state: "failed", error });
      } else {
        setUploads((current) => current.filter((upload) => upload.id !== id));
        router.refresh();
      }
    }
    workers.current--;
  }, [change, router]);

  const add = useCallback(
    (files: File[]) => {
      const added = files.map((file): Upload => {
        const error = validateFile(file);
        return {
          id: crypto.randomUUID(),
          file,
          state: error ? "failed" : "waiting",
          progress: 0,
          error,
          canRetry: !error,
        };
      });
      setUploads((current) => [...current, ...added]);
      queue.current.push(...added.filter((upload) => upload.state === "waiting"));
      added.forEach(() => void startWaiting());
    },
    [startWaiting],
  );

  const retry = useCallback(
    ({ id, file }: Upload) => {
      change(id, { state: "waiting", progress: 0, error: null });
      queue.current.push({ id, file });
      void startWaiting();
    },
    [change, startWaiting],
  );

  const cancel = useCallback((id: string) => {
    queue.current = queue.current.filter((item) => item.id !== id);
    active.current.get(id)?.abort();
    setUploads((current) => current.filter((upload) => upload.id !== id));
  }, []);

  // Leaving the site in the middle of an upload would lose the file.
  const busy = uploads.some((upload) => upload.state !== "failed");
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  return { uploads, add, retry, cancel };
}

/** Returns a Hebrew error, or null when the file is stored and its processing has started. */
async function send(
  file: File,
  signal: AbortSignal,
  report: (values: Partial<Upload>) => void,
): Promise<string | null> {
  report({ state: "sending" });
  const created = await callApi<{ id: string; uploadUrl: string; mimeType: string }>(
    "/api/materials",
    { body: { fileName: file.name, sizeBytes: file.size } },
  );
  if (!created.ok) return created.message;

  const { id, uploadUrl, mimeType } = created.data;
  const stored =
    !signal.aborted &&
    (await put(uploadUrl, file, mimeType, signal, (progress) => report({ progress })));
  if (stored) {
    report({ state: "finishing", progress: 100 });
    const started = await callApi(`/api/materials/${id}/uploaded`);
    if (started.ok) return null;
    void callApi(`/api/materials/${id}`, { method: "DELETE" });
    return started.message;
  }
  void callApi(`/api/materials/${id}`, { method: "DELETE" });
  return "ההעלאה נקטעה. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.";
}

/** XMLHttpRequest, because fetch cannot report how much of an upload was sent. */
function put(
  url: string,
  file: File,
  mimeType: string,
  signal: AbortSignal,
  onProgress: (percent: number) => void,
) {
  return new Promise<boolean>((resolve) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", mimeType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => resolve(request.status >= 200 && request.status < 300);
    request.onerror = request.onabort = () => resolve(false);
    signal.addEventListener("abort", () => request.abort());
    request.send(file);
  });
}
