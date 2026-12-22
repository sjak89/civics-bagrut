"use client";

import { Check, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { routes } from "@/config/navigation";
import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { StudyDocument } from "@/types/domain";

/** Retry, mark as checked, and delete. */
export function DocumentActions({
  document,
  className,
  onPage = false,
}: {
  document: StudyDocument;
  className?: string;
  /** On the document's own page: buttons with text, and leaving after a delete. */
  onPage?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = `/api/materials/${document.id}`;

  function run(address: string, method: "POST" | "DELETE", onDone?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await callApi(address, { method });
      if (!result.ok) return setError(result.message);
      onDone?.();
      router.refresh();
    });
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-1", onPage && "gap-2", className)}>
      {document.canRetry && (
        <Button
          variant="secondary"
          size={onPage ? "default" : "sm"}
          disabled={pending}
          onClick={() => run(`${path}/retry`, "POST")}
        >
          <RotateCcw aria-hidden />
          ניסיון חוזר
        </Button>
      )}
      {onPage && document.status === "needs_review" && (
        <Button disabled={pending} onClick={() => run(`${path}/reviewed`, "POST")}>
          <Check aria-hidden />
          בדקתי, הכול בסדר
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          {onPage ? (
            <Button variant="ghost" className="text-muted-foreground">
              <Trash2 aria-hidden />
              מחיקה
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`מחיקת ${document.fileName}`}
              className="text-muted-foreground"
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>למחוק את הקובץ?</DialogTitle>
          <DialogDescription>
            <bdi className="font-medium text-foreground">{document.fileName}</bdi> יימחק, ואיתו מה
            שנלמד רק ממנו. מידע שמופיע גם בקבצים אחרים, וההתקדמות שלך, יישארו. אי אפשר לשחזר קובץ
            שנמחק.
          </DialogDescription>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                run(path, "DELETE", () => {
                  setOpen(false);
                  if (onPage) router.replace(routes.materials);
                })
              }
            >
              {pending ? "מוחקים…" : "מחיקת הקובץ"}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              ביטול
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
        </DialogContent>
      </Dialog>
      {error && !open && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
