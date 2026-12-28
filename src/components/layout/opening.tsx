import "./opening.css";

import * as React from "react";

import { REDUCE_MOTION_KEY } from "@/config/storage";

import { InlineScript } from "./inline-script";

/** The sticks of the logo in src/app/icon.svg, on its grid of 64, and where each lies at first. */
const sticks = [
  // The base, the four columns, the beam and the two sides of the roof, in the order of building.
  {
    cx: 32,
    cy: 48,
    length: 39.5,
    angle: 0,
    x: "-24vw",
    y: "27vh",
    turn: "-38deg",
    colour: "#6cb4ff",
  },
  {
    cx: 18,
    cy: 34.5,
    length: 16.5,
    angle: 90,
    x: "-20vw",
    y: "-24vh",
    turn: "64deg",
    colour: "#b29bff",
  },
  {
    cx: 27.3,
    cy: 34.5,
    length: 16.5,
    angle: 90,
    x: "30vw",
    y: "13vh",
    turn: "-118deg",
    colour: "#4fdc9c",
  },
  {
    cx: 36.7,
    cy: 34.5,
    length: 16.5,
    angle: 90,
    x: "-34vw",
    y: "6vh",
    turn: "142deg",
    colour: "#ffbe5c",
  },
  {
    cx: 46,
    cy: 34.5,
    length: 16.5,
    angle: 90,
    x: "18vw",
    y: "-27vh",
    turn: "-74deg",
    colour: "#ff7eb0",
  },
  {
    cx: 32,
    cy: 22,
    length: 37.5,
    angle: 0,
    x: "20vw",
    y: "36vh",
    turn: "57deg",
    colour: "#b29bff",
  },
  {
    cx: 40.5,
    cy: 17.5,
    length: 22.7,
    angle: 27.9,
    x: "22vw",
    y: "-9vh",
    turn: "96deg",
    colour: "#6cb4ff",
  },
  {
    cx: 23.5,
    cy: 17.5,
    length: 22.7,
    angle: -27.9,
    x: "-26vw",
    y: "-14vh",
    turn: "-131deg",
    colour: "#4fdc9c",
  },
];

const lines = ["הכנה לבגרות", "באזרחות"];
/** Where the letters lie at first, in the order they are read. */
const places = [
  [-52, -46, 80],
  [18, 9, -60],
  [-14, -58, 140],
  [30, 12, 48],
  [-30, -34, -96],
  [8, 17, 170],
  [36, -50, -35],
  [-8, 6, 110],
  [22, -39, -150],
  [48, 13, 65],
  [26, -62, -80],
  [-34, -54, 125],
  [12, 4, -45],
  [-20, -30, 95],
  [38, -8, -130],
  [-44, 5, 55],
  [2, -44, 160],
  [54, -26, -70],
];

/**
 * Plays once each time the app is opened, and not again when it reloads itself. An exam that is
 * open in the middle is not kept waiting. The timer is only for a browser that never says that
 * the animation has ended.
 */
const script = `(function(){try{
var root=document.documentElement,box=document.getElementById("opening"),key="opened";
if(sessionStorage.getItem(key))return;
sessionStorage.setItem(key,"1");
if(/\\/take$|^\\/oral-exam\\/./.test(location.pathname)||localStorage.getItem("${REDUCE_MOTION_KEY}")||
matchMedia("(prefers-reduced-motion: reduce)").matches||
!(navigator.standalone||matchMedia("(any-pointer: coarse), (display-mode: standalone)").matches))return;
var end=function(){root.removeAttribute("data-opening")};
root.setAttribute("data-opening","play");
box.addEventListener("click",function(){root.setAttribute("data-opening","skip")});
box.addEventListener("animationend",function(event){if(event.target===box)end()});
setTimeout(end,6000);
}catch(error){document.documentElement.removeAttribute("data-opening")}})()`;

const styled = (values: Record<`--${string}`, string | number>) => values as React.CSSProperties;

/** The sticks of the logo and the letters lie scattered, and come together into the name of the app. */
export function Opening() {
  let count = 0;
  return (
    <>
      <div id="opening" className="opening" aria-hidden>
        <div className="opening-building">
          <span className="opening-light" />
          <span className="opening-tile" />
          {sticks.map(({ cx, cy, length, angle, x, y, turn, colour }, index) => (
            <span
              key={index}
              className="opening-stick"
              style={styled({
                "--cx": cx,
                "--cy": cy,
                "--length": length,
                "--angle": `${angle}deg`,
                "--x": x,
                "--y": y,
                "--turn": turn,
                "--colour": colour,
                "--at": `${1.15 + index * 0.1}s`,
              })}
            />
          ))}
        </div>
        <div className="opening-words">
          {lines.map((line) => (
            <div key={line}>
              {[...line].map((letter, index) => {
                if (letter === " ") return " ";
                const [x, y, turn] = places[count % places.length];
                const at = 1.6 + count++ * 0.045;
                return (
                  <span
                    key={index}
                    className="opening-letter"
                    style={styled({
                      "--x": `${x * 0.6}vw`,
                      "--y": `${y > 0 ? y * 1.35 : y}vh`,
                      "--turn": `${turn}deg`,
                      "--at": `${at.toFixed(3)}s`,
                    })}
                  >
                    {letter}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <InlineScript html={script} />
    </>
  );
}
