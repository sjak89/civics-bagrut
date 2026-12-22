import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Notice } from "@/components/shared/notice";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { routes } from "@/config/navigation";
import { practiceModes } from "@/features/practice/modes";
import { countLabel } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "תרגול" };

export default async function PracticePage() {
  const counts = await services.practice.countItems();
  return (
    <div className="space-y-6">
      <PageHeader title="תרגול" description="ארבע דרכים לתרגל, בסבבים קצרים." />
      <Notice variant="sample">
        מאגר השאלות עדיין קטן, ולא עבר בדיקה של מורה לאזרחות. התשובות והציונים שלך נשמרים.
      </Notice>
      <ul className="grid gap-4 md:grid-cols-2 lg:gap-5">
        {practiceModes.map(({ mode, title, description, feedback, icon: Icon }) => (
          <li key={mode}>
            <Link
              href={routes.practiceMode(mode)}
              className="group flex h-full flex-col rounded-2xl border bg-card p-6 shadow-card transition-[box-shadow,transform] duration-300 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift sm:p-7"
            >
              <span className="flex items-start justify-between">
                <span className="grid size-14 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="size-7" strokeWidth={1.75} aria-hidden />
                </span>
                <Badge>{feedback}</Badge>
              </span>
              <span className="mt-6 text-xl font-semibold">{title}</span>
              <span className="mt-1.5 mb-6 leading-relaxed text-muted-foreground">
                {description}
              </span>
              <span className="mt-auto flex items-center justify-between border-t pt-4 text-sm">
                <span className="text-muted-foreground">
                  {countLabel(counts[mode], "פריט אחד", "פריטים")} בסבב
                </span>
                <span className="inline-flex items-center gap-2 font-semibold text-primary">
                  התחלה
                  <ArrowLeft
                    className="size-4 transition-transform duration-300 group-hover:-translate-x-1"
                    aria-hidden
                  />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
