"use client";

import { LoaderCircle } from "lucide-react";
import * as React from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import { callApi, SAVE_MS, type ApiResult } from "@/lib/api/client";

type Failure = Extract<ApiResult, { ok: false }>;

/** A form that posts its fields as JSON to one of the auth API routes. */
export function AuthForm<T = unknown>({
  action,
  submitLabel,
  onSuccess,
  renderFailure,
  children,
}: {
  action: string;
  submitLabel: string;
  onSuccess: (data: T, values: Record<string, string>) => void;
  /** Extra help under the message, for errors that have a next step. */
  renderFailure?: (failure: Failure, values: Record<string, string>) => React.ReactNode;
  children: React.ReactNode;
}) {
  const hydrated = useHydrated();
  const [pending, setPending] = React.useState(false);
  const [failure, setFailure] = React.useState<{
    error: Failure;
    values: Record<string, string>;
  } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setPending(true);
    setFailure(null);
    const result = await callApi<T>(action, { body: values, timeoutMs: SAVE_MS });
    if (result.ok) {
      onSuccess(result.data, values);
      // Stays pending: the next screen replaces the form.
      return;
    }
    setPending(false);
    setFailure({ error: result, values });
  }

  return (
    // `post` keeps a password out of the address bar if the script did not load.
    <form method="post" onSubmit={submit} className="space-y-5">
      {failure && (
        <Notice variant="error" role="alert">
          <p>{failure.error.message}</p>
          {renderFailure?.(failure.error, failure.values)}
        </Notice>
      )}
      {children}
      <Button type="submit" size="lg" className="w-full" disabled={!hydrated || pending}>
        {pending && <LoaderCircle className="animate-spin" aria-hidden />}
        {pending ? "רק רגע" : submitLabel}
      </Button>
    </form>
  );
}
