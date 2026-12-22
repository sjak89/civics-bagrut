"use client";

import { CloudUpload } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ACCEPTED_FILES } from "@/features/materials/file-rules";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

export function UploadZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hydrated = useHydrated();
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        onFiles([...event.dataTransfer.files]);
      }}
      className={cn(
        "flex flex-col items-center rounded-2xl border-2 border-dashed bg-card px-6 py-10 text-center transition-colors duration-200 sm:py-14",
        dragging ? "border-primary bg-primary-soft" : "border-input",
      )}
    >
      <span
        className={cn(
          "grid size-16 place-items-center rounded-xl bg-primary-soft text-primary transition-transform duration-300 ease-out-soft",
          dragging && "-translate-y-1",
        )}
      >
        <CloudUpload className="size-8" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-4 text-lg font-semibold">
        <span className="hidden sm:inline">
          {dragging ? "אפשר לשחרר כאן" : "גוררים קבצים לכאן"}
        </span>
        <span className="sm:hidden">הוספת קבצים</span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        PDF, Word, PowerPoint, קובץ טקסט או צילום, עד 50 מ״ב לקובץ
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_FILES}
        className="hidden"
        aria-label="בחירת קבצים"
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Button className="mt-5" disabled={!hydrated} onClick={() => inputRef.current?.click()}>
        בחירת קבצים
      </Button>
    </div>
  );
}
