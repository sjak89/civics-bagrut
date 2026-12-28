"use client";

import { BookOpenCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { callApi } from "@/lib/api/client";

/** Offers the starter material to an account that does not have it. */
export function StarterCard() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function add() {
    setError(null);
    startTransition(async () => {
      const result = await callApi("/api/materials/starter", { method: "POST" });
      if (!result.ok) return setError(result.message);
      router.refresh();
    });
  }

  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
      <div className="flex-1">
        <h2 className="font-semibold">סיכום מוכן לבגרות</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          שיעורים ושאלות בכל נושא שעוד אין לך עליו חומר. מה שכבר יש לך לא ישתנה.
        </p>
        {error && (
          <Notice variant="error" className="mt-3">
            {error}
          </Notice>
        )}
      </div>
      <Button onClick={add} disabled={pending}>
        <BookOpenCheck aria-hidden />
        {pending ? "מוסיפים…" : "הוספת הסיכום"}
      </Button>
    </Card>
  );
}
