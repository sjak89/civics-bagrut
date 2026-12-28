"use client";

import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Input } from "@/components/ui/input";
import { Group, Row, ToggleRow } from "@/features/settings/settings-parts";
import { useInstallState } from "@/features/install/use-install-state";

import {
  readReminder,
  saveTime,
  turnOff,
  turnOn,
  type Failure,
  type Reminder,
} from "./device-reminder";

const DEFAULT_TIME = "17:00";
/** The wheel of an iPhone reports every hour that it passes. */
const SAVE_DELAY_MS = 700;

/** The daily reminder. It works only from the home screen, so elsewhere it says how to get there. */
export function ReminderSettings() {
  const install = useInstallState();
  return (
    <Group title="תזכורת יומית" description="התראה בטלפון, כל יום בשעה שבחרת.">
      {install?.isInstalled ? (
        <DeviceReminder isIphone={install.phone === "iphone"} />
      ) : (
        <p className="py-4 text-muted-foreground">
          התזכורת פועלת באפליקציה שבמסך הבית. מוסיפים אותה לפי הסרטון שבתחתית העמוד, נכנסים ממנה
          להגדרות ומפעילים כאן.
        </p>
      )}
    </Group>
  );
}

function DeviceReminder({ isIphone }: { isIphone: boolean }) {
  const [reminder, setReminder] = useState<Reminder>({ status: "loading" });
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number>(undefined);

  useEffect(() => {
    let isGone = false;
    const load = async () => {
      const next = await readReminder();
      if (!isGone) setReminder(next);
    };
    void load();
    // Back from the settings of the phone, where the permission may have changed.
    const onReturn = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      isGone = true;
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);

  if (reminder.status === "unsupported") {
    return (
      <p className="py-4 text-muted-foreground">
        {isIphone
          ? "התזכורת דורשת iOS 16.4 ומעלה. אפשר לעדכן בהגדרות האייפון, תחת כללי, עדכון תוכנה."
          : "הדפדפן בטלפון הזה לא תומך בתזכורות."}
      </p>
    );
  }
  if (reminder.status === "blocked") {
    return (
      <Notice variant="warning" className="my-4">
        ההתראות חסומות בטלפון.{" "}
        {isIphone
          ? "פותחים את הגדרות האייפון, נכנסים להתראות, בוחרים את האפליקציה ומאשרים."
          : "לוחצים לחיצה ארוכה על סמל האפליקציה, נכנסים לפרטי האפליקציה, ואז להתראות ומאשרים."}
      </Notice>
    );
  }
  if (reminder.status === "unavailable") {
    return (
      <Notice variant="error" className="my-4">
        {reminder.message}
      </Notice>
    );
  }

  const ready = reminder.status === "ready" ? reminder : null;
  const time = ready?.time ?? null;

  function show(failure: Failure | null) {
    if (failure === "blocked") setReminder({ status: "blocked" });
    else setError(failure?.message ?? null);
    return failure === null;
  }

  async function toggle(isOn: boolean) {
    if (!ready) return;
    window.clearTimeout(timer.current);
    setIsBusy(true);
    const isDone = show(isOn ? await turnOn(ready.publicKey, DEFAULT_TIME) : await turnOff());
    if (isDone) setReminder({ ...ready, time: isOn ? DEFAULT_TIME : null });
    setIsBusy(false);
  }

  function changeTime(value: string) {
    // The field is empty for a moment when it is cleared. The last hour stays.
    if (!ready || !value) return;
    setReminder({ ...ready, time: value });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => show(await saveTime(value)), SAVE_DELAY_MS);
  }

  return (
    <>
      <ToggleRow
        id="reminder"
        label="תזכורת ללמוד"
        hint={time ? `פעילה. תגיע כל יום בשעה ${time}` : "כבויה"}
        checked={time !== null}
        disabled={!ready || isBusy}
        onChange={(isOn) => void toggle(isOn)}
      />
      {time !== null && (
        <Row label="שעת התזכורת" htmlFor="reminder-time">
          <Input
            id="reminder-time"
            type="time"
            value={time}
            disabled={isBusy}
            className="appearance-none text-start"
            onChange={(event) => changeTime(event.target.value)}
          />
        </Row>
      )}
      {error && (
        <Notice variant="error" className="my-4">
          {error}
        </Notice>
      )}
    </>
  );
}
