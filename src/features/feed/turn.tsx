import { Smartphone } from "lucide-react";
import * as React from "react";

const LYING = "(orientation: landscape) and (max-height: 500px) and (pointer: coarse)";

function subscribe(listener: () => void) {
  const query = window.matchMedia(LYING);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** Whether a phone lies on its side, where a video has no room. */
export function useIsLying() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(LYING).matches,
    () => false,
  );
}

/** Asks to turn the phone. The styles show it only while it lies on its side. */
export function TurnPhone() {
  return (
    <div className="feed-turn" role="status">
      <Smartphone aria-hidden />
      <p>סובבו את הטלפון כדי להמשיך</p>
    </div>
  );
}
