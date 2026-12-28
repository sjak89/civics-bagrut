import * as React from "react";

const colors = ["#ffc53d", "#6cb4ff", "#b29bff", "#4fdc9c", "#ff7eb0", "#ffffff"];

/** Paper that flies up and falls down once. The pieces are the same each time, on every device. */
const pieces = Array.from({ length: 46 }, (_, index) => {
  const side = index % 2 === 0 ? 1 : -1;
  const spread = ((index * 37) % 100) / 100;
  return {
    "--x": `${side * (4 + spread * 44)}vw`,
    "--y": `${-(14 + ((index * 53) % 42))}vh`,
    "--spin": `${side * (300 + ((index * 91) % 540))}deg`,
    animationDelay: `${(index * 29) % 260}ms`,
    background: colors[index % colors.length],
    width: `${7 + (index % 4) * 2}px`,
    height: `${index % 3 === 0 ? 7 : 14}px`,
    borderRadius: index % 3 === 0 ? "50%" : "2px",
  } as React.CSSProperties;
});

export function Burst() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-60 overflow-hidden in-data-[reduce-motion=true]:hidden motion-reduce:hidden"
    >
      {pieces.map((style, index) => (
        <span key={index} style={style} className="absolute start-1/2 top-[62%] confetti" />
      ))}
    </div>
  );
}
