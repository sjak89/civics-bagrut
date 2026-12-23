import type { Look, Mood } from "./scenes";

interface Style {
  hair: string;
  skin: string;
  shirt: string;
  trousers: string;
  long?: boolean;
  glasses?: boolean;
  tie?: string;
}

const styles: Record<Look | "teacher", Style> = {
  teacher: {
    hair: "#3b2a22",
    skin: "#eab38a",
    shirt: "#6d4fd6",
    trousers: "#2a3558",
    glasses: true,
  },
  boy: { hair: "#5a3a22", skin: "#f0c19a", shirt: "#2457e6", trousers: "#3f4b6b" },
  girl: { hair: "#7a3f1d", skin: "#e8b48c", shirt: "#e0528a", trousers: "#3f4b6b", long: true },
  man: { hair: "#22201f", skin: "#d79a6b", shirt: "#0b7a52", trousers: "#33405f" },
  woman: { hair: "#2a1a14", skin: "#d9a07a", shirt: "#d9822b", trousers: "#33405f", long: true },
  elder: {
    hair: "#d5d9e2",
    skin: "#ecc0a0",
    shirt: "#7b88a5",
    trousers: "#4b5673",
    glasses: true,
  },
  judge: { hair: "#8b8f9b", skin: "#e8b793", shirt: "#1b2136", trousers: "#1b2136" },
  police: { hair: "#22201f", skin: "#dba67c", shirt: "#3c6fc4", trousers: "#1f2d52" },
  minister: {
    hair: "#4a4039",
    skin: "#ecbd98",
    shirt: "#2d3a5e",
    trousers: "#232d4a",
    tie: "#c22f3d",
  },
  worker: { hair: "#22201f", skin: "#c98d61", shirt: "#e6a51e", trousers: "#38527a" },
};

const mouths: Record<Mood, string> = {
  calm: "M52 56 Q60 60 68 56",
  happy: "M50 54 Q60 65 70 54",
  sad: "M52 60 Q60 53 68 60",
  angry: "M52 58 L68 58",
};

/** A small animated person. The face, the arms and the mouth follow the story. */
export function Character({
  look,
  mood = "calm",
  isTalking = false,
  isActive = false,
  isPortrait = false,
  className,
}: {
  look: Look | "teacher";
  mood?: Mood;
  isTalking?: boolean;
  /** Raises an arm and moves more. */
  isActive?: boolean;
  /** Only the head and the shoulders. */
  isPortrait?: boolean;
  className?: string;
}) {
  const style = styles[look];
  const brow = mood === "angry" ? 3 : mood === "sad" ? -3 : 0;
  return (
    <svg
      viewBox={isPortrait ? "18 4 84 100" : "0 0 120 190"}
      aria-hidden
      className={className}
      style={{ overflow: isPortrait ? "hidden" : "visible" }}
    >
      <ellipse cx="60" cy="184" rx="34" ry="5" fill="#0e1c3d" opacity="0.13" />
      <g className={isActive ? "live-hop" : "live-breathe"}>
        <rect x="44" y="132" width="13" height="48" rx="6" fill={style.trousers} />
        <rect x="63" y="132" width="13" height="48" rx="6" fill={style.trousers} />
        <rect x="40" y="174" width="19" height="9" rx="4.5" fill="#0e1c3d" />
        <rect x="61" y="174" width="19" height="9" rx="4.5" fill="#0e1c3d" />
        {/* The arm behind the body */}
        <rect x="26" y="86" width="13" height="46" rx="6.5" fill={style.shirt} />
        <circle cx="32.5" cy="133" r="6.5" fill={style.skin} />
        <g className={isActive ? "live-wave" : undefined} style={{ transformOrigin: "87px 92px" }}>
          <rect x="81" y="86" width="13" height="46" rx="6.5" fill={style.shirt} />
          <circle cx="87.5" cy="133" r="6.5" fill={style.skin} />
        </g>
        <rect
          x="35"
          y="80"
          width="50"
          height={look === "judge" ? 78 : 60}
          rx="16"
          fill={style.shirt}
        />
        {look === "judge" && <path d="M52 80 L60 104 L68 80 Z" fill="#fff" />}
        {style.tie && (
          <>
            <path d="M51 80 L60 96 L69 80 Z" fill="#fff" />
            <path d="M57 86 L63 86 L65 112 L60 119 L55 112 Z" fill={style.tie} />
          </>
        )}
        {look === "police" && (
          <path d="M70 94 l3 5 6 1-4 4 1 6-6-3-5 3 1-6-4-4 6-1z" fill="#f3c93b" />
        )}
        {look === "worker" && <path d="M44 80 V140 M76 80 V140" stroke="#fff3" strokeWidth="6" />}
        <rect x="53" y="68" width="14" height="16" rx="6" fill={style.skin} />
        {style.long && (
          <path d="M31 44 Q29 12 60 12 Q91 12 89 44 L91 84 Q60 92 29 84 Z" fill={style.hair} />
        )}
        <circle cx="60" cy="45" r="27" fill={style.skin} />
        <circle cx="33" cy="47" r="4.5" fill={style.skin} />
        <circle cx="87" cy="47" r="4.5" fill={style.skin} />
        <path d="M32 42 Q32 13 60 13 Q88 13 88 42 Q78 27 60 28 Q42 27 32 42 Z" fill={style.hair} />
        {look === "police" && (
          <>
            <path d="M33 27 Q34 7 60 7 Q86 7 87 27 Z" fill="#1f2d52" />
            <rect x="30" y="25" width="60" height="6" rx="3" fill="#0e1c3d" />
            <circle cx="60" cy="17" r="4" fill="#f3c93b" />
          </>
        )}
        {look === "worker" && (
          <>
            <path d="M33 29 Q34 5 60 5 Q86 5 87 29 Z" fill="#f3c93b" />
            <rect x="28" y="27" width="64" height="6" rx="3" fill="#dba51c" />
          </>
        )}
        <g className="live-blink" style={{ transformOrigin: "60px 45px" }}>
          <circle cx="50" cy="45" r="3.2" fill="#1c1f2b" />
          <circle cx="70" cy="45" r="3.2" fill="#1c1f2b" />
        </g>
        <g
          stroke={look === "elder" ? "#aab1c0" : style.hair}
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d={`M45 ${37 - brow / 2} L55 ${37 + brow}`} />
          <path d={`M65 ${37 + brow} L75 ${37 - brow / 2}`} />
        </g>
        {style.glasses && (
          <g fill="none" stroke="#1c1f2b" strokeWidth="2">
            <circle cx="50" cy="45" r="8" />
            <circle cx="70" cy="45" r="8" />
            <path d="M58 45 H62" />
          </g>
        )}
        {isTalking ? (
          <ellipse
            cx="60"
            cy="59"
            rx="7"
            ry="5"
            fill="#7a1f2b"
            className="live-talk"
            style={{ transformOrigin: "60px 58px" }}
          />
        ) : (
          <path
            d={mouths[mood]}
            fill="none"
            stroke="#7a1f2b"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}
      </g>
    </svg>
  );
}
