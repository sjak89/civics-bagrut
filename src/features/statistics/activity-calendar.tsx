import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

const weekdays = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const levels = [
  { max: 0, className: "bg-track", label: "ללא למידה" },
  { max: 20, className: "bg-primary/30", label: "עד 20 דקות" },
  { max: 40, className: "bg-primary/60", label: "21 עד 40 דקות" },
  { max: Infinity, className: "bg-primary", label: "יותר מ־40 דקות" },
];

export function ActivityCalendar({ weeks }: { weeks: number[][] }) {
  return (
    <div>
      <table className="w-full table-fixed border-separate border-spacing-1.5">
        <caption className="sr-only">דקות למידה בכל יום בחמשת השבועות האחרונים</caption>
        <thead>
          <tr>
            {weekdays.map((day) => (
              <th key={day} scope="col" className="pb-1 text-xs font-normal text-muted-foreground">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((minutes, dayIndex) => {
                const level = levels.find((item) => minutes <= item.max)!;
                const text = minutes === 0 ? "ללא למידה" : formatDuration(minutes);
                return (
                  <td
                    key={dayIndex}
                    title={text}
                    className={cn("h-8 rounded-[8px]", level.className)}
                  >
                    <span className="sr-only">{text}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {levels.map((level) => (
          <li key={level.label} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-[4px]", level.className)} aria-hidden />
            {level.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
