import type { Place } from "./scenes";

const skies: Record<Place, [string, string]> = {
  street: ["#cfe6ff", "#f3f9ff"],
  square: ["#ffe3c2", "#fff7ec"],
  parliament: ["#cddcff", "#f1f5ff"],
  court: ["#e9e2d3", "#f8f4ea"],
  school: ["#d8f0e4", "#f4fbf7"],
  home: ["#fde4dc", "#fff6f2"],
};
const grounds: Record<Place, string> = {
  street: "#aeb8c9",
  square: "#e3c79c",
  parliament: "#a9cf9d",
  court: "#b98f63",
  school: "#d9b98a",
  home: "#d4a57f",
};

const building = (x: number, width: number, height: number, fill: string) => (
  <g key={x}>
    <rect x={x} y={300 - height} width={width} height={height} rx="6" fill={fill} />
    {Array.from({ length: Math.floor(height / 42) }, (_, row) =>
      [0.2, 0.6].map((place) => (
        <rect
          key={`${row} ${place}`}
          x={x + width * place}
          y={300 - height + 16 + row * 40}
          width={width * 0.2}
          height="18"
          rx="3"
          fill="#fff"
          opacity="0.75"
        />
      )),
    )}
  </g>
);

const flag = (x: number, y: number) => (
  <g>
    <rect x={x} y={y} width="4" height="80" rx="2" fill="#7b88a5" />
    <g className="live-flag" style={{ transformOrigin: `${x}px ${y}px` }}>
      <rect x={x + 4} y={y + 2} width="50" height="34" fill="#fff" />
      <rect x={x + 4} y={y + 6} width="50" height="5" fill="#2457e6" />
      <rect x={x + 4} y={y + 27} width="50" height="5" fill="#2457e6" />
      <path
        d={`M${x + 29} ${y + 13} l5 9 h-10z M${x + 29} ${y + 25} l5 -9 h-10z`}
        fill="none"
        stroke="#2457e6"
        strokeWidth="1.4"
      />
    </g>
  </g>
);

/** The place where a story happens. */
export function Backdrop({ place }: { place: Place }) {
  const [top, bottom] = skies[place];
  const isOutside = place === "street" || place === "square" || place === "parliament";
  return (
    <svg
      viewBox="0 0 640 400"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
      className="absolute inset-0 size-full"
    >
      <defs>
        <linearGradient id={`sky-${place}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width="640" height="400" fill={`url(#sky-${place})`} />
      {isOutside && (
        <>
          <circle cx="420" cy="62" r="26" fill="#ffd257" />
          <g fill="#fff" className="live-drift">
            <ellipse cx="240" cy="70" rx="46" ry="15" />
            <ellipse cx="268" cy="58" rx="28" ry="17" />
          </g>
        </>
      )}
      {place === "street" && (
        <>
          {building(60, 100, 170, "#9db7e8")}
          {building(180, 90, 210, "#f2b8a0")}
          {building(290, 110, 150, "#b9a7ea")}
          {building(420, 90, 190, "#93ccb4")}
          {building(530, 90, 140, "#f3cf86")}
        </>
      )}
      {place === "square" && (
        <>
          {building(70, 120, 130, "#e2a98d")}
          {building(450, 120, 150, "#d79a8a")}
          <rect x="225" y="236" width="190" height="64" rx="8" fill="#b9805a" />
          <g fill="#4f9d69">
            <circle cx="210" cy="240" r="30" />
            <circle cx="430" cy="240" r="30" />
          </g>
          <g fill="#7a5434">
            <rect x="206" y="262" width="8" height="40" />
            <rect x="426" y="262" width="8" height="40" />
          </g>
        </>
      )}
      {place === "parliament" && (
        <>
          <rect x="170" y="180" width="300" height="120" fill="#efe6d2" />
          <rect x="155" y="166" width="330" height="18" rx="3" fill="#d8caa9" />
          {[190, 232, 274, 316, 358, 400, 438].map((x) => (
            <rect key={x} x={x} y="184" width="14" height="116" fill="#d8caa9" />
          ))}
          {flag(318, 84)}
        </>
      )}
      {place === "court" && (
        <>
          {[90, 190, 430, 530].map((x) => (
            <g key={x} fill="#d9cdb2">
              <rect x={x} y="70" width="26" height="230" />
              <rect x={x - 8} y="60" width="42" height="14" rx="3" />
              <rect x={x - 8} y="290" width="42" height="12" rx="3" />
            </g>
          ))}
          <g stroke="#8a6a3f" strokeWidth="5" fill="none" strokeLinecap="round">
            <path d="M320 70 V150 M276 86 H364" />
            <path d="M276 86 l-16 34 h32z M364 86 l-16 34 h32z" fill="#e6c77e" strokeWidth="3" />
          </g>
          <rect x="230" y="232" width="180" height="70" rx="6" fill="#8a5f38" />
          <rect x="218" y="222" width="204" height="14" rx="4" fill="#6f4a2a" />
        </>
      )}
      {place === "school" && (
        <>
          <rect x="190" y="70" width="260" height="140" rx="8" fill="#8a5f38" />
          <rect x="200" y="80" width="240" height="120" rx="4" fill="#1f5b47" />
          <g stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7">
            <path d="M330 108 H416 M290 132 H416 M350 156 H416" />
          </g>
          <circle cx="110" cy="110" r="30" fill="#fff" stroke="#7b88a5" strokeWidth="5" />
          <path d="M110 92 V110 H124" stroke="#0e1c3d" strokeWidth="4" fill="none" />
          <rect x="490" y="110" width="90" height="190" rx="4" fill="#c89f6c" />
          <g>
            {["#2457e6", "#c22f3d", "#0b7a52", "#e6a51e"].map((fill, index) => (
              <rect key={fill} x={500 + index * 18} y="126" width="14" height="46" fill={fill} />
            ))}
            {["#6d4fd6", "#e6a51e", "#2457e6"].map((fill, index) => (
              <rect key={fill} x={508 + index * 22} y="200" width="16" height="46" fill={fill} />
            ))}
          </g>
        </>
      )}
      {place === "home" && (
        <>
          <rect x="230" y="60" width="180" height="130" rx="8" fill="#fff" />
          <rect x="240" y="70" width="160" height="110" fill="#bfe0ff" />
          <path d="M320 70 V180 M240 125 H400" stroke="#fff" strokeWidth="8" />
          <rect x="60" y="200" width="150" height="70" rx="20" fill="#6d86c9" />
          <rect x="46" y="230" width="178" height="60" rx="18" fill="#5570b8" />
          <path d="M520 150 h60 l14 50 h-88z" fill="#ffd98a" />
          <rect x="546" y="200" width="8" height="100" fill="#7a5434" />
        </>
      )}
      <rect y="298" width="640" height="102" fill={grounds[place]} />
      {place === "street" && (
        <path d="M0 372 H640" stroke="#fff" strokeWidth="5" strokeDasharray="34 26" opacity="0.8" />
      )}
    </svg>
  );
}
