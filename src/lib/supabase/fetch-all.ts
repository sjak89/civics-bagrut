import { unwrap } from "./result";

const PAGE_SIZE = 1000;

/** Reads every row of a query. Supabase returns at most 1,000 rows at a time. */
export async function fetchAll<T>(
  query: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const page = unwrap(await query(rows.length, rows.length + PAGE_SIZE - 1));
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}
