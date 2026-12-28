"use client";

import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";

const subscribe = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

/** Says at once that the connection is gone, over any screen and any dialog. */
export function ConnectionNotice() {
  const isOnline = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 top-[calc(4.25rem+env(safe-area-inset-top))] z-100 flex justify-center"
    >
      {!isOnline && (
        <p className="flex animate-in items-center gap-2 rounded-full bg-warning px-4 py-2.5 text-sm font-semibold text-black shadow-lift fade-in slide-in-from-top-4">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          אין אינטרנט. ממשיכים כשהחיבור יחזור.
        </p>
      )}
    </div>
  );
}
