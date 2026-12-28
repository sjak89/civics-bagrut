"use client";

import { Download, Play } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { InstallSteps } from "./install-steps";
import { installNow, useInstallState, type Phone } from "./use-install-state";

const PHONES: { id: Phone; label: string }[] = [
  { id: "iphone", label: "אייפון" },
  { id: "android", label: "אנדרואיד" },
];

/** Two short films, one for each kind of phone, with the same steps in writing. */
export function InstallGuide() {
  const state = useInstallState();
  const [chosen, setChosen] = useState<Phone | null>(null);
  if (!state) return null;
  const phone = chosen ?? state.phone ?? "iphone";

  return (
    <Tabs value={phone} onValueChange={(value) => setChosen(value as Phone)} dir="rtl">
      <TabsList aria-label="סוג הטלפון">
        {PHONES.map(({ id, label }) => (
          <TabsTrigger key={id} value={id}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {PHONES.map(({ id, label }) => (
        <TabsContent key={id} value={id} className="mt-4 space-y-4 outline-none">
          {state.isInsideApp && state.phone === id && (
            <p className="rounded-md bg-warning-soft p-3 text-warning">
              האתר פתוח עכשיו בתוך אפליקציה אחרת. קודם פותחים את התפריט שלה ובוחרים לפתוח בדפדפן.
            </p>
          )}
          {state.canInstallNow && id === "android" && (
            <Button size="lg" className="w-full" onClick={() => void installNow()}>
              <Download aria-hidden />
              התקנה בלחיצה אחת
            </Button>
          )}
          <Film phone={id} label={label} />
          <InstallSteps phone={id} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** A film that plays and stops with a press. The bar of the browser would cover its captions. */
function Film({ phone, label }: { phone: Phone; label: string }) {
  const film = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  function toggle() {
    if (!film.current?.paused) return film.current?.pause();
    // A phone that saves battery may refuse. The button then stays, for another press.
    film.current.play().catch(() => setIsPlaying(false));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isPlaying ? "עצירת הסרטון" : "הפעלת הסרטון"}
      className="relative mx-auto block aspect-4/5 w-full max-w-[min(24rem,44dvh)] overflow-hidden rounded-xl bg-navy"
    >
      <video
        ref={film}
        playsInline
        preload="none"
        poster={`/install/${phone}.jpg`}
        src={`/install/${phone}.mp4`}
        aria-label={`סרטון: הוספה למסך הבית ב${label}`}
        className="size-full"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      {!isPlaying && (
        <span className="absolute inset-0 grid place-items-center bg-black/35" aria-hidden>
          <span className="grid size-18 place-items-center rounded-full bg-primary text-primary-foreground shadow-pop">
            <Play className="ms-1 size-8 fill-current" />
          </span>
        </span>
      )}
    </button>
  );
}
