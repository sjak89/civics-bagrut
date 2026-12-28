"use client";

import { Smartphone } from "lucide-react";
import * as React from "react";

import { Disclosure } from "@/components/shared/disclosure";
import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InstallGuide } from "@/features/install/install-guide";
import { useInstallState } from "@/features/install/use-install-state";
import { ReminderSettings } from "@/features/reminders/reminder-settings";
import { formatDuration } from "@/lib/format";
import {
  retrySavingPreferences,
  updatePreferences,
  usePreferences,
  useSaveState,
} from "@/lib/preferences";
import type { Preferences } from "@/types/domain";

import { Group, Row, ToggleRow } from "./settings-parts";

const goals = [15, 30, 45, 60, 90];

export function SettingsForm({ initial }: { initial: Preferences }) {
  const preferences = usePreferences(initial);

  return (
    <div className="max-w-3xl space-y-3.5 sm:space-y-5">
      <SaveStatus />
      <Group title="פרופיל">
        <Row label="שם" htmlFor="display-name">
          <Input
            id="display-name"
            value={preferences.displayName}
            maxLength={40}
            autoComplete="given-name"
            placeholder="איך לקרוא לך?"
            onChange={(event) => updatePreferences({ displayName: event.target.value })}
          />
        </Row>
      </Group>

      <Group title="יעדי למידה" description="תאריך הבגרות מפעיל ספירה לאחור בדף הבית.">
        <Row label="תאריך הבגרות" htmlFor="exam-date">
          <Input
            id="exam-date"
            type="date"
            value={preferences.examDate}
            className="appearance-none text-start"
            onChange={(event) => updatePreferences({ examDate: event.target.value })}
          />
        </Row>
        <Row label="יעד יומי" hint="משפיע על אורך התוכנית היומית" htmlFor="daily-goal">
          <Select
            value={String(preferences.dailyGoalMinutes)}
            onValueChange={(value) => updatePreferences({ dailyGoalMinutes: Number(value) })}
          >
            <SelectTrigger id="daily-goal">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {goals.map((minutes) => (
                <SelectItem key={minutes} value={String(minutes)}>
                  {formatDuration(minutes)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
      </Group>

      <ReminderSettings />

      <Group title="תצוגה">
        <ToggleRow
          id="large-text"
          label="טקסט גדול"
          hint="מגדיל את כל הממשק"
          checked={preferences.textSize === "large"}
          onChange={(checked) => updatePreferences({ textSize: checked ? "large" : "normal" })}
        />
        <ToggleRow
          id="reduce-motion"
          label="הפחתת תנועה"
          hint="מבטל מעברים ואנימציות"
          checked={preferences.reduceMotion}
          onChange={(checked) => updatePreferences({ reduceMotion: checked })}
        />
      </Group>

      <InstallGroup />
    </div>
  );
}

function InstallGroup() {
  if (useInstallState()?.isInstalled) return null;
  return (
    <Disclosure
      id="install"
      icon={<Smartphone />}
      title="האפליקציה במסך הבית"
      detail="סרטון קצר לאייפון ולאנדרואיד"
    >
      <div className="border-t p-4 sm:p-6">
        <InstallGuide />
      </div>
    </Disclosure>
  );
}

/** Floats at the end of the screen, so it is visible beside any field that changed. */
function SaveStatus() {
  const state = useSaveState();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30 flex justify-center lg:bottom-6"
    >
      {state.status === "saving" && <Badge className="shadow-lift">שומרים</Badge>}
      {state.status === "saved" && (
        <Badge variant="success" className="shadow-lift">
          נשמר
        </Badge>
      )}
      {state.status === "error" && (
        <Notice variant="error" className="pointer-events-auto shadow-lift">
          השינוי לא נשמר. {state.message}{" "}
          <button
            type="button"
            onClick={retrySavingPreferences}
            className="font-semibold underline underline-offset-4"
          >
            ניסיון נוסף
          </button>
        </Notice>
      )}
    </div>
  );
}
