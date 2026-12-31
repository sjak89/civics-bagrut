import { cn } from "@/lib/utils";

/** A neutral illustrated examiner. The ring pulses while the examiner speaks. */
export function ExaminerAvatar({ active }: { active: boolean }) {
  return (
    <div className="relative grid size-16 shrink-0 place-items-center sm:size-32 sideways:size-16">
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 rounded-full bg-ai/12 transition-transform duration-500",
          active && "animate-pulse",
        )}
      />
      <svg
        viewBox="0 0 96 96"
        className="relative size-14 rounded-full sm:size-28 sideways:size-14"
        role="img"
        aria-label="דמות הבוחן"
      >
        <defs>
          <clipPath id="examiner-clip">
            <circle cx="48" cy="48" r="48" />
          </clipPath>
        </defs>
        <g clipPath="url(#examiner-clip)">
          <rect width="96" height="96" fill="#dcd5f8" />
          <path d="M10 104c0-22 16-34 38-34s38 12 38 34z" fill="#0e1c3d" />
          <path d="M37 70l11 13 11-13-4-6H41z" fill="#fff" />
          <path d="M45.5 79h5l2.5 21h-10z" fill="#6d4fd6" />
          <path d="M40 54h16v13c0 4.5-3.5 8-8 8s-8-3.5-8-8z" fill="#d9a583" />
          <ellipse cx="48" cy="42" rx="17" ry="20" fill="#e9b998" />
          <path
            d="M29 42c-3-17 6-27 20-27 13 0 21 9 18 26-2-7-5-11-10-13-8 3-17 3-22 1-3 3-5 7-6 13z"
            fill="#33363f"
          />
          <g fill="none" stroke="#0e1c3d" strokeWidth="1.8">
            <rect x="34" y="38" width="11.5" height="9" rx="4" />
            <rect x="50.5" y="38" width="11.5" height="9" rx="4" />
            <path d="M45.5 41.500h5" />
            <path d="M43 54c3 2.2 7 2.2 10 0" strokeLinecap="round" />
          </g>
          <g fill="#0e1c3d">
            <circle cx="39.8" cy="42.5" r="1.5" />
            <circle cx="56.2" cy="42.5" r="1.5" />
          </g>
        </g>
      </svg>
    </div>
  );
}
