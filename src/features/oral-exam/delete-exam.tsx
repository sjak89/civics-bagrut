"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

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

export function DeleteExam({ examId }: { examId: string }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setError(null);
    setIsBusy(true);
    const result = await callApi(`/api/oral-exam/${examId}`, { method: "DELETE" });
    setIsBusy(false);
    if (!result.ok) return setError(result.message);
    setIsOpen(false);
    router.replace(routes.oralExam);
    router.refresh();
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-muted-foreground">
          <Trash2 aria-hidden />
          מחיקת הבחינה
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>למחוק את הבחינה?</DialogTitle>
        <DialogDescription>התמלול, הציון והדוח יימחקו, ואי אפשר לשחזר אותם.</DialogDescription>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="destructive" disabled={isBusy} onClick={remove}>
            {isBusy ? "מוחקים…" : "מחיקה"}
          </Button>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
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
  );
}
