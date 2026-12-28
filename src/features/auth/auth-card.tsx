import * as React from "react";

import Link from "@/components/shared/link";
import { Card } from "@/components/ui/card";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: { text: string; href: string; label: string };
}) {
  return (
    <>
      <Card className="rounded-2xl p-6 sm:p-8">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">{title}</h1>
        {description && (
          <div className="mt-2 leading-relaxed text-muted-foreground">{description}</div>
        )}
        {children && <div className="mt-6">{children}</div>}
      </Card>
      {footer && (
        <p className="mt-5 text-center text-muted-foreground">
          {footer.text}{" "}
          <Link
            href={footer.href}
            className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
          >
            {footer.label}
          </Link>
        </p>
      )}
    </>
  );
}
