import { callApi } from "@/lib/api/client";

/** The reminder of this device: its permission, its address at the push service, and its hour. */
export type Reminder =
  | { status: "loading" | "unsupported" | "blocked" }
  | { status: "unavailable"; message: string }
  /** `time` is null while the reminder is off. */
  | { status: "ready"; time: string | null; publicKey: string };

export type Failure = "blocked" | { message: string };

const isSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const currentSubscription = async () =>
  (await navigator.serviceWorker.ready).pushManager.getSubscription();

export async function readReminder(): Promise<Reminder> {
  if (!isSupported()) return { status: "unsupported" };
  if (Notification.permission === "denied") return { status: "blocked" };
  const subscription = await currentSubscription();
  const saved = await callApi<{ publicKey: string; time: string | null }>("/api/reminders", {
    body: { endpoint: subscription?.endpoint ?? null },
  });
  if (!saved.ok) return { status: "unavailable", message: saved.message };
  return { status: "ready", ...saved.data };
}

/** Call it straight from a press: an iPhone asks for permission only then. */
export async function turnOn(publicKey: string, time: string): Promise<Failure | null> {
  if ((await Notification.requestPermission()) !== "granted") {
    // Closing the question without an answer leaves it open for the next press.
    return Notification.permission === "denied"
      ? "blocked"
      : { message: "כדי לקבל תזכורת צריך לאשר את ההתראות." };
  }
  try {
    const { pushManager } = await navigator.serviceWorker.ready;
    // What is left from before may belong to other keys.
    await (await pushManager.getSubscription())?.unsubscribe();
    await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  } catch (error) {
    console.warn("The device did not subscribe", error);
    return { message: "הטלפון לא הצליח להפעיל את התזכורת. אפשר לנסות שוב." };
  }
  return saveTime(time);
}

export async function saveTime(time: string): Promise<Failure | null> {
  const subscription = await currentSubscription();
  if (!subscription) return { message: "התזכורת כבויה בטלפון הזה. אפשר להפעיל אותה שוב." };
  const { endpoint, keys } = subscription.toJSON();
  const saved = await callApi("/api/reminders", { method: "PUT", body: { endpoint, keys, time } });
  return saved.ok ? null : saved;
}

export async function turnOff(): Promise<Failure | null> {
  const subscription = await currentSubscription();
  if (!subscription) return null;
  const removed = await callApi("/api/reminders", {
    method: "DELETE",
    body: { endpoint: subscription.endpoint },
  });
  if (!removed.ok) return removed;
  await subscription.unsubscribe().catch(() => false);
  return null;
}
