/**
 * Runs the task for every item, a few at a time. After a failure or once `canStart` says no,
 * nothing new starts, but tasks that already run are finished so their work is kept.
 * Resolves to whether every item was done.
 */
export async function runPool<T>(
  items: T[],
  size: number,
  canStart: () => boolean,
  task: (item: T) => Promise<void>,
): Promise<boolean> {
  let next = 0;
  let failure: { error: unknown } | null = null;
  const worker = async () => {
    while (next < items.length && !failure && canStart()) {
      const item = items[next++];
      try {
        await task(item);
      } catch (error) {
        failure ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  if (failure) throw (failure as { error: unknown }).error;
  return next >= items.length;
}
