"use client";

/**
 * A script that runs while the page is read, before the first paint. In the browser React gets
 * it as plain text, because it does not run scripts and warns about them.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
