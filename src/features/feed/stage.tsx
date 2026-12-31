"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { artUrl, tinyBack } from "./art";
import type { Clip } from "./clips";
import { backOf, type Scene, withoutPoints } from "./scenes";
import { Moves, Sprite } from "./sprite";

const DIGIT_MS = 70;

/** Words that jump in one after the other. */
function Pop({ text, after = 0, step = 60 }: { text: string; after?: number; step?: number }) {
  return withoutPoints(text)
    .split(" ")
    .map((word, index) => (
      <React.Fragment key={index}>
        <span className="feed-word" style={{ animationDelay: `${after + index * step}ms` }}>
          {word}
        </span>{" "}
      </React.Fragment>
    ));
}

/** Short words are large, long ones still fit. */
function sizeFor(text: string, steps: [upTo: number, size: number][]) {
  return (steps.find(([upTo]) => text.length <= upTo) ?? steps[steps.length - 1])[1];
}

const fit = (size: number) => ({ "--size": size }) as React.CSSProperties;

/** What is seen behind and around the words of a clip. `shot` is the sentence that is heard. */
export const Stage = React.memo(function Stage({
  clip,
  scenes,
  shot,
  talks,
  moves,
}: {
  clip: Clip;
  scenes: Scene[];
  shot: number;
  /** False in the pauses, when the mouths rest. */
  talks: boolean;
  moves: boolean;
}) {
  const at = Math.max(
    0,
    scenes.findLastIndex((scene) => scene.from <= shot),
  );
  // The scene before stays for a moment and leaves while the new one comes in.
  const shown = scenes.map((scene, index) => ({ scene, index })).slice(Math.max(0, at - 1), at + 1);
  return (
    <Moves value={moves}>
      {shown.map(({ scene, index }) => (
        <div
          key={index}
          className={cn("feed-scene", index < at && "feed-scene-out")}
          data-kind={scene.kind}
        >
          <Backdrop
            name={backOf(scene, clip)}
            turn={index}
            isPlace={scene.kind === "people"}
            isSame={index > 0 && backOf(scenes[index - 1], clip) === backOf(scene, clip)}
          />
          <div className="feed-box">
            <Picture scene={scene} shot={shot - scene.from} talks={talks && index === at} />
          </div>
        </div>
      ))}
    </Moves>
  );
});

function Backdrop({
  name,
  turn,
  isPlace,
  isSame,
}: {
  name: string;
  turn: number;
  isPlace: boolean;
  isSame: boolean;
}) {
  return (
    <div
      className={cn("feed-back", isPlace && "feed-place", isSame && "feed-back-same")}
      style={{ backgroundImage: tinyBack(name) }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already in its final size */}
      <img
        src={artUrl(`back/${name}`)}
        alt=""
        decoding="async"
        data-turn={isPlace ? "place" : turn % 4}
      />
    </div>
  );
}

function Picture({ scene, shot, talks }: { scene: Scene; shot: number; talks: boolean }) {
  switch (scene.kind) {
    case "hook": {
      const { icon, text } = scene.shots[0];
      return (
        <div className="feed-column">
          <div className="feed-hero">
            <span className="feed-rays" />
            <span className="feed-ring" />
            <Sprite name={`obj/${icon}`} className="feed-hero-art" />
          </div>
          <p
            className="feed-headline"
            style={fit(
              sizeFor(text, [
                [14, 14.5],
                [22, 12.2],
                [32, 10.4],
                [99, 8.8],
              ]),
            )}
          >
            <Pop text={text} after={120} step={85} />
          </p>
        </div>
      );
    }
    case "numbers":
      return <Numbers scene={scene} shot={shot} />;
    case "items":
      return <Items scene={scene} shot={shot} />;
    case "term": {
      const { icon, text, detail } = scene.shots[0];
      return (
        <div className="feed-column">
          <div className="feed-hero feed-hero-small">
            <span className="feed-ring" />
            <Sprite name={`obj/${icon}`} className="feed-hero-art" />
          </div>
          <div className="feed-term">
            <p
              style={fit(
                sizeFor(text, [
                  [12, 11],
                  [20, 9],
                  [30, 7.4],
                  [99, 6.4],
                ]),
              )}
            >
              <mark>{withoutPoints(text)}</mark>
            </p>
            <p
              style={fit(
                sizeFor(detail, [
                  [26, 6.6],
                  [48, 5.8],
                  [99, 5.1],
                ]),
              )}
            >
              <Pop text={detail} after={420} step={90} />
            </p>
          </div>
        </div>
      );
    }
    case "people":
      return <People scene={scene} shot={shot} talks={talks} />;
    case "sides":
      return <Sides scene={scene} shot={shot} />;
    case "verdict":
      return <Verdict scene={scene} shot={shot} />;
    case "tip": {
      const { text } = scene.shots[0];
      return (
        <div className="feed-column">
          <div className="feed-hero feed-hero-small">
            <span className="feed-rays" />
            <Sprite name="obj/idea" className="feed-hero-art" />
          </div>
          <div className="feed-tip">
            <span className="feed-tag">לבחינה</span>
            <p
              style={fit(
                sizeFor(text, [
                  [22, 9.4],
                  [36, 8],
                  [56, 6.8],
                  [99, 6],
                ]),
              )}
            >
              <Pop text={text} after={260} step={90} />
            </p>
          </div>
        </div>
      );
    }
  }
}

type SceneOf<K extends Scene["kind"]> = Extract<Scene, { kind: K }>;

function Numbers({ scene, shot }: { scene: SceneOf<"numbers">; shot: number }) {
  const now = scene.shots[Math.min(shot, scene.shots.length - 1)];
  const isLine = scene.shots.length > 1;
  return (
    <div className="feed-column">
      <div key={now.number} className="feed-number">
        <span className="feed-rays" />
        <p
          dir="ltr"
          aria-label={now.number}
          style={fit(
            sizeFor(now.number, [
              [2, 46],
              [3, 38],
              [4, 32],
              [5, 26],
              [7, 20],
              [99, 15],
            ]),
          )}
        >
          {[...now.number].map((digit, index) => (
            <span
              key={index}
              data-digit={digit}
              style={{ animationDelay: `${index * DIGIT_MS}ms` }}
            >
              {digit}
            </span>
          ))}
        </p>
      </div>
      <p
        key={now.text}
        className="feed-headline"
        style={fit(
          sizeFor(now.text, [
            [16, 10],
            [26, 8.4],
            [99, 7.2],
          ]),
        )}
      >
        <Pop text={now.text} after={300} />
      </p>
      {isLine && (
        <ol className="feed-line">
          {scene.shots.map((item, index) => (
            <li key={index} data-state={index < shot ? "past" : index === shot ? "now" : "next"}>
              <span />
              <bdi>{item.number}</bdi>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Items({ scene, shot }: { scene: SceneOf<"items">; shot: number }) {
  if (scene.shots.length === 1) {
    const { icon, text, detail } = scene.shots[0];
    return (
      <div className="feed-column">
        <div className="feed-hero">
          <span className="feed-ring" />
          <Sprite name={`obj/${icon}`} className="feed-hero-art" />
        </div>
        <div className="feed-card">
          <p
            style={fit(
              sizeFor(text, [
                [14, 10],
                [22, 8.4],
                [99, 7],
              ]),
            )}
          >
            <Pop text={text} after={160} />
          </p>
          {detail && (
            <p
              className="feed-dim"
              style={fit(
                sizeFor(detail, [
                  [28, 5.8],
                  [99, 5],
                ]),
              )}
            >
              <Pop text={detail} after={420} />
            </p>
          )}
        </div>
      </div>
    );
  }
  return (
    <ul className="feed-list" data-count={scene.shots.length}>
      {scene.shots.map(({ icon, text, detail }, index) => (
        <li key={index} data-state={index < shot ? "past" : index === shot ? "now" : "next"}>
          <Sprite name={`small/${icon}`} className="feed-list-art" />
          <div>
            <p
              style={fit(
                sizeFor(text, [
                  [14, 6.9],
                  [22, 6],
                  [99, 5.2],
                ]),
              )}
            >
              {withoutPoints(text)}
            </p>
            {detail && (
              <p
                className="feed-dim"
                style={fit(
                  sizeFor(detail, [
                    [24, 4.6],
                    [99, 4.1],
                  ]),
                )}
              >
                {withoutPoints(detail)}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function People({
  scene,
  shot,
  talks,
}: {
  scene: SceneOf<"people">;
  shot: number;
  talks: boolean;
}) {
  const now = scene.shots[Math.min(shot, scene.shots.length - 1)];
  const bubble = (
    <p
      key={`${shot}`}
      className="feed-bubble"
      data-side={now.kind === "pair" ? now.active : "middle"}
      style={fit(
        sizeFor(now.text, [
          [14, 8.4],
          [26, 7.1],
          [40, 6.1],
          [99, 5.3],
        ]),
      )}
    >
      <Pop text={now.text} after={140} />
    </p>
  );
  if (now.kind === "actor")
    return (
      <div className="feed-people">
        {bubble}
        <Sprite name={`char/${now.look}-${now.mood}`} talks={talks} className="feed-figure" />
      </div>
    );
  return (
    <div className="feed-people">
      {bubble}
      {now.looks.map((look, index) => (
        <Sprite
          key={index}
          name={`char/${look}-calm`}
          talks={talks && now.active === index}
          className={cn(
            "feed-figure feed-figure-pair",
            now.active === index ? "feed-figure-now" : "feed-figure-rest",
          )}
          style={{ "--side": index } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

function Sides({ scene, shot }: { scene: SceneOf<"sides">; shot: number }) {
  const { names } = scene.shots[0];
  const now = scene.shots[Math.min(shot, scene.shots.length - 1)].side;
  return (
    <div className="feed-sides">
      <span className="feed-versus">מול</span>
      {names.map((name, side) => (
        <div key={side} data-side={side} data-now={side === now}>
          <p
            className="feed-side-name"
            style={fit(
              sizeFor(name, [
                [8, 6.8],
                [14, 5.6],
                [22, 4.7],
                [99, 4],
              ]),
            )}
          >
            {withoutPoints(name)}
          </p>
          <ul>
            {scene.shots.map(
              (point, index) =>
                point.side === side &&
                index <= shot && (
                  <li
                    key={index}
                    data-state={index === shot ? "now" : "past"}
                    style={fit(
                      sizeFor(point.text, [
                        [14, 6.2],
                        [26, 5.3],
                        [40, 4.7],
                        [99, 4.2],
                      ]),
                    )}
                  >
                    <Pop text={point.text} />
                  </li>
                ),
            )}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Verdict({ scene, shot }: { scene: SceneOf<"verdict">; shot: number }) {
  return (
    <div className="feed-column feed-verdict">
      {scene.shots.map((item, index) =>
        index > shot ? null : (
          <div key={index} data-kind={item.kind} data-old={index < shot}>
            <Sprite
              name={item.kind === "wrong" ? "obj/no" : "obj/yes"}
              className="feed-verdict-art"
            />
            <p
              style={fit(
                sizeFor(item.text, [
                  [20, 8.6],
                  [34, 7.4],
                  [52, 6.4],
                  [99, 5.6],
                ]),
              )}
            >
              <Pop text={item.text} after={180} />
            </p>
          </div>
        ),
      )}
    </div>
  );
}
