/** Returns the rows of a query, or throws so that the page shows its error screen. */
export function unwrap<T>(result: { data: T; error: { message: string } | null }) {
  if (result.error) throw new Error(`Database query failed: ${result.error.message}`);
  return result.data as NonNullable<T>;
}
