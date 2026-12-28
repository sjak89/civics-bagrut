import Link from "@/components/shared/link";
import { Progress } from "@/components/ui/progress";

export interface Bar {
  id: string;
  title: string;
  detail?: string;
  /** Null: there is nothing to show yet, and `detail` says so. */
  value: number | null;
  /** The number as text, when it is not `value` itself. */
  text?: string;
  href?: string;
}

/** Values from 0 to 100, one below the other. */
export function Bars({ items, label }: { items: Bar[]; label: string }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const content = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
              <span className="min-w-0 font-medium wrap-anywhere">{item.title}</span>
              {item.value !== null && (
                <span className="font-semibold tabular-nums">{item.text ?? item.value}</span>
              )}
            </span>
            {item.detail && (
              <span className="mt-0.5 block text-sm text-muted-foreground">{item.detail}</span>
            )}
            {item.value !== null && (
              <Progress value={item.value} label={`${label}: ${item.title}`} className="mt-2" />
            )}
          </>
        );
        return (
          <li key={item.id}>
            {item.href ? (
              <Link
                href={item.href}
                className="-mx-3 block rounded-md px-3 py-2.5 transition-colors hover:bg-accent"
              >
                {content}
              </Link>
            ) : (
              <div className="py-2.5">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
