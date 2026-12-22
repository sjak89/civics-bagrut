"use client";

import { Bot, Database, FileScan, Mic, type LucideIcon } from "lucide-react";
import * as React from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { capabilities, type Capability } from "@/config/capabilities";
import { formatDuration } from "@/lib/format";
import {
  retrySavingPreferences,
  updatePreferences,
  usePreferences,
  useSaveState,
} from "@/lib/preferences";
import type { Preferences } from "@/types/domain";

const goals = [15, 30, 45, 60, 90];

const services: { key: Capability; label: string; text: string; icon: LucideIcon }[] = [
  {
    key: "database",
    label: "חשבון ושמירת התקדמות",
    text: "כניסה ממכשירים שונים ושמירת תוצאות",
    icon: Database,
  },
  {
    key: "ai",
    label: "המורה האישי ובדיקת תשובות",
    text: "הסברים ומשוב על שאלות פתוחות",
    icon: Bot,
  },
  {
    key: "documentProcessing",
    label: "עיבוד חומרי לימוד",
    text: "העלאה וניתוח של סיכומים ומצגות",
    icon: FileScan,
  },
  { key: "voice", label: "קול ומיקרופון", text: "הקלטה ותמלול בבחינה בעל פה", icon: Mic },
];

export function SettingsForm({ initial }: { initial: Preferences }) {
  const preferences = usePreferences(initial);

  return (
    <div className="max-w-3xl space-y-5">
      <SaveStatus />
      <Group title="פרופיל" description="השם מופיע בראש העמוד.">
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
        <Row label="יעד יומי" hint="נשמר, ועדיין לא משפיע על התוכנית היומית" htmlFor="daily-goal">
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

      <Group title="מצב השירותים" description="מה כבר פועל ומה יתווסף בשלבים הבאים.">
        {services.map(({ key, label, text, icon: Icon }) => (
          <div key={key} className="flex items-center gap-4 py-4">
            <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{label}</p>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
            <Badge variant={capabilities[key] ? "success" : "neutral"}>
              {capabilities[key] ? "פעיל" : "עוד לא מחובר"}
            </Badge>
          </div>
        ))}
      </Group>
    </div>
  );
}

/** Floats at the end of the screen, so it is visible beside any field that changed. */
function SaveStatus() {
  const state = useSaveState();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex justify-center lg:bottom-6"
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

function Group({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="px-5 pt-5 pb-2 sm:px-6 sm:pt-6">
      <CardTitle>{title}</CardTitle>
      {description && <CardDescription>{description}</CardDescription>}
      <div className="mt-2 divide-y">{children}</div>
    </Card>
  );
}

function Row({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div>
        <label htmlFor={htmlFor} className="font-medium">
          {label}
        </label>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div className="w-full sm:w-64">{children}</div>
    </div>
  );
}

function ToggleRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
