"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">העמוד לא נטען</h1>
      <p className="mt-2 max-w-[40ch] leading-relaxed text-muted-foreground">
        אירעה תקלה בטעינה. אפשר לנסות שוב, ואם זה חוזר, לרענן את הדפדפן.
      </p>
      <Button className="mt-6" onClick={reset}>
        ניסיון נוסף
      </Button>
    </div>
  );
}
