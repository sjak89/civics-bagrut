"use client";

import {
  ArrowLeftRight,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CircleHelp,
  Clock,
  Coins,
  Eye,
  FileText,
  Flag,
  Gavel,
  Globe,
  Handshake,
  Heart,
  House,
  Key,
  Landmark,
  Lightbulb,
  Lock,
  Megaphone,
  Newspaper,
  Scale,
  School,
  Shield,
  Siren,
  Star,
  TriangleAlert,
  User,
  Users,
  Vote,
  X,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

import { Backdrop } from "./backdrop";
import { Character } from "./character";
import type { Beat, CheckScene, SceneIcon, ShownScene } from "./scenes";

const icons: Record<SceneIcon, LucideIcon> = {
  person: User,
  people: Users,
  scales: Scale,
  gavel: Gavel,
  parliament: Landmark,
  building: Building2,
  vote: Vote,
  book: BookOpen,
  shield: Shield,
  heart: Heart,
  money: Coins,
  school: School,
  alarm: Siren,
  newspaper: Newspaper,
  megaphone: Megaphone,
  lock: Lock,
  key: Key,
  world: Globe,
  flag: Flag,
  star: Star,
  warning: TriangleAlert,
  yes: Check,
  no: X,
  home: House,
  agreement: Handshake,
  document: FileText,
  idea: Lightbulb,
  question: CircleHelp,
  time: Clock,
  eye: Eye,
  work: Briefcase,
};
const tones = ["bg-primary", "bg-ai", "bg-success", "bg-[#c2621b]", "bg-[#b83a78]"];
const enter = "animate-in fade-in zoom-in-90 slide-in-from-bottom-6 duration-500 ease-out-soft";

/** What the student watches while the teacher speaks. Everything appears when it is said. */
export function Stage({
  scene,
  beat,
  isTalking,
}: {
  scene: ShownScene;
  beat: number;
  isTalking: boolean;
}) {
  if (scene.kind === "story") return <Story scene={scene} beat={beat} />;
  if (scene.kind === "talk") {
    return (
      <div className="relative size-full overflow-hidden">
        <Backdrop place={scene.place} />
        <Title className="absolute inset-x-4 top-4 text-center">{scene.title}</Title>
        <Character
          look="teacher"
          mood={scene.beats[beat]?.mood}
          isTalking={isTalking}
          isActive={isTalking && scene.beats[beat]?.mood === "happy"}
          className="absolute inset-x-0 bottom-[4%] mx-auto h-[62%] animate-in duration-500 slide-in-from-bottom-10 fade-in"
        />
      </div>
    );
  }
  const shown = scene.beats.slice(0, beat + 1);
  return (
    <div className="size-full overflow-y-auto bg-[radial-gradient(circle_at_top,#ffffff,#e4ecff)] p-4 sm:p-8">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-4 sm:gap-6">
        <Title className="text-center">{scene.title}</Title>
        {scene.kind === "compare" ? (
          <Compare scene={scene} shown={shown} />
        ) : scene.kind === "mistake" ? (
          <Mistake shown={shown} />
        ) : (
          <Items kind={scene.kind} shown={shown} />
        )}
      </div>
    </div>
  );
}

function Title({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <h2 className="inline-block animate-in rounded-lg bg-navy px-4 py-2 text-lg leading-snug font-bold text-white duration-500 fade-in slide-in-from-top-4 sm:text-2xl">
        {children}
      </h2>
    </div>
  );
}

/** Keeps what was just added in sight on a small screen. */
function Newest({ isNewest, ...props }: React.ComponentProps<"li"> & { isNewest: boolean }) {
  const ref = React.useRef<HTMLLIElement>(null);
  React.useEffect(() => {
    if (isNewest) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [isNewest]);
  return <li ref={ref} {...props} />;
}

function Items({ kind, shown }: { kind: ShownScene["kind"]; shown: Beat[] }) {
  return (
    <ol
      className={cn(
        kind === "parts" ? "grid gap-3 sm:grid-cols-2 sideways:grid-cols-1" : "space-y-3",
        kind === "parts" && shown.length === 1 && "sm:grid-cols-1",
      )}
    >
      {shown.map((item, index) => {
        const Icon = icons[item.icon] ?? Lightbulb;
        const isNewest = index === shown.length - 1;
        return (
          <Newest
            key={index}
            isNewest={isNewest}
            className={cn(
              "relative flex items-center gap-3.5 rounded-lg bg-card p-3.5 shadow-lift transition-shadow duration-500 sm:p-4",
              enter,
              isNewest && "ring-2 ring-primary",
            )}
          >
            {kind === "steps" && index > 0 && (
              <span
                aria-hidden
                className="absolute start-8 -top-3 h-3 w-1 animate-in bg-primary/40 duration-700 fade-in sm:start-9"
              />
            )}
            <span
              aria-hidden
              className={cn(
                "grid size-11 shrink-0 animate-in place-items-center rounded-full text-white duration-700 zoom-in-50 spin-in-90",
                tones[index % tones.length],
              )}
            >
              {kind === "steps" ? (
                <b className="text-lg">{index + 1}</b>
              ) : (
                <Icon className="size-5.5" />
              )}
            </span>
            <span className="min-w-0">
              <b className="block text-[1.0625rem] leading-snug">{item.label}</b>
              {item.detail && (
                <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted-foreground">
                  {item.detail}
                </span>
              )}
            </span>
          </Newest>
        );
      })}
    </ol>
  );
}

function Compare({ scene, shown }: { scene: ShownScene; shown: Beat[] }) {
  return (
    <div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center font-bold text-white sm:gap-4 sm:text-xl">
        <span className="animate-in rounded-lg bg-primary p-3 duration-500 slide-in-from-right-10 fade-in">
          {scene.first}
        </span>
        <ArrowLeftRight className="size-5 text-navy" aria-hidden />
        <span className="animate-in rounded-lg bg-ai p-3 duration-500 slide-in-from-left-10 fade-in">
          {scene.second}
        </span>
      </div>
      <ol className="mt-4 space-y-3">
        {shown.map((item, index) => (
          <Newest key={index} isNewest={index === shown.length - 1} className={enter}>
            <p className="mb-1 text-center text-sm font-semibold text-muted-foreground">
              {item.label}
            </p>
            <div className="grid grid-cols-2 gap-2 text-center text-[0.9375rem] leading-snug sm:gap-4 sm:text-base">
              <p className="grid place-items-center rounded-md border-2 border-primary/30 bg-card p-3">
                {item.detail}
              </p>
              <p className="grid place-items-center rounded-md border-2 border-ai/30 bg-card p-3">
                {item.other}
              </p>
            </div>
          </Newest>
        ))}
      </ol>
    </div>
  );
}

function Mistake({ shown }: { shown: Beat[] }) {
  const [wrong, right] = shown;
  return (
    <div className="space-y-4 text-lg leading-relaxed font-medium">
      <div className={cn("flex gap-3 rounded-lg bg-destructive-soft p-4 sm:p-5", enter)}>
        <X className="mt-0.5 size-7 shrink-0 text-destructive" aria-label="טעות" />
        <p>
          <span className={cn("box-decoration-clone", right && "live-strike")}>{wrong.label}</span>
        </p>
      </div>
      {right && (
        <div className={cn("flex gap-3 rounded-lg bg-success-soft p-4 sm:p-5", enter)}>
          <Check className="mt-0.5 size-7 shrink-0 text-success" aria-label="נכון" />
          <p>{right.label}</p>
        </div>
      )}
    </div>
  );
}

function Story({ scene, beat }: { scene: ShownScene; beat: number }) {
  const now = scene.beats[beat];
  /** Everyone keeps the feeling of the last time that the story was about them. */
  const moodOf = (actor: number) =>
    scene.beats.slice(0, beat + 1).findLast((item) => item.actor === actor)?.mood ?? "calm";
  const Icon = icons[now.icon] ?? Lightbulb;
  return (
    <div className="relative size-full overflow-hidden">
      <Backdrop place={scene.place} />
      <Title className="absolute inset-x-4 top-3 text-center">{scene.title}</Title>
      <span className="absolute start-3 bottom-2 rounded-full bg-white/85 px-2.5 py-1 text-xs font-medium text-muted-foreground">
        סיפור להמחשה
      </span>
      {now.actor === 0 && (
        <span
          key={beat}
          aria-hidden
          className="absolute inset-x-0 top-[20%] mx-auto grid size-16 animate-in place-items-center rounded-full bg-white text-primary shadow-pop duration-500 zoom-in-50 fade-in sm:size-20"
        >
          <Icon className="size-8 sm:size-10" />
        </span>
      )}
      <div className="absolute inset-x-2 bottom-[7%] flex h-[min(78%,calc(93%-3.75rem))] items-end justify-evenly sm:inset-x-[12%] sideways:inset-x-1 sideways:bottom-9 sideways:h-[calc(100%-6rem)]">
        {scene.actors.map((actor, index) => {
          const isActive = now.actor === index + 1;
          return (
            <div
              key={index}
              className={cn(
                "relative flex h-full max-w-[11rem] min-w-0 flex-1 flex-col items-center justify-end",
                "animate-in duration-700 fade-in",
                index === 0 ? "slide-in-from-right-24" : "slide-in-from-left-24",
              )}
              style={{ animationDelay: `${index * 150}ms`, animationFillMode: "backwards" }}
            >
              {isActive && now.label && (
                <p
                  key={beat}
                  className="relative z-10 mb-2 w-max max-w-[min(11rem,31vw)] animate-in rounded-2xl bg-white px-3.5 py-2 text-center text-[0.9375rem] leading-snug font-semibold shadow-pop duration-300 zoom-in-75 fade-in after:absolute after:start-1/2 after:-bottom-1.5 after:size-3.5 after:rotate-45 after:bg-white sm:max-w-52 sm:text-base sideways:max-w-[min(13rem,calc(50vw-10.75rem))]"
                >
                  {now.label}
                </p>
              )}
              <Character
                look={actor.look}
                mood={moodOf(index + 1)}
                isTalking={isActive && now.label !== ""}
                isActive={isActive}
                className={cn(
                  "min-h-0 w-full shrink transition-[height] duration-500",
                  isActive || now.actor === 0 ? "h-[62%]" : "h-[56%]",
                )}
              />
              <span className="mt-1 rounded-full bg-navy px-3 py-0.5 text-sm font-medium text-white">
                {actor.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The teacher waits here until the student chooses. */
export function CheckStage({
  scene,
  choice,
  onChoose,
}: {
  scene: CheckScene;
  choice: number | null;
  onChoose(option: number): void;
}) {
  return (
    <div className="size-full overflow-y-auto bg-[radial-gradient(circle_at_top,#ffffff,#ece6ff)] p-4 sm:p-8">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-4">
        <Title className="text-center">{scene.title}</Title>
        <p className="text-center text-lg leading-relaxed font-semibold sm:text-xl">
          {scene.question}
        </p>
        <ul className="space-y-2.5">
          {scene.options.map((option, index) => {
            const isRight = choice !== null && index === scene.correctIndex;
            const isWrong = choice === index && !isRight;
            return (
              <li key={index}>
                <button
                  type="button"
                  disabled={choice !== null}
                  onClick={() => onChoose(index)}
                  className={cn(
                    "flex min-h-13 w-full items-center gap-3 rounded-lg border-2 border-transparent bg-card px-4 py-3 text-start leading-snug font-medium shadow-card transition-colors",
                    enter,
                    choice === null && "hover:border-primary",
                    isRight && "border-success bg-success-soft",
                    isWrong && "border-destructive bg-destructive-soft",
                  )}
                  style={{ animationDelay: `${index * 120}ms`, animationFillMode: "backwards" }}
                >
                  <span className="min-w-0 flex-1">{option}</span>
                  {isRight && <Check className="size-6 text-success" aria-label="נכון" />}
                  {isWrong && <X className="size-6 text-destructive" aria-label="לא נכון" />}
                </button>
              </li>
            );
          })}
        </ul>
        {choice !== null && (
          <p className={cn("rounded-lg bg-card p-4 leading-relaxed shadow-card", enter)}>
            {scene.explanation}
          </p>
        )}
      </div>
    </div>
  );
}
