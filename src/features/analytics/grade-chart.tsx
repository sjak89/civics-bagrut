import { LineChart } from "@/components/charts/line-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { countLabel } from "@/lib/format";
import type { GradePoint } from "@/types/domain";

/** Grades over time, with what changed between the first and the last one in words. */
export function GradeChart({
  title,
  unit,
  caption,
  points,
  empty,
}: {
  title: string;
  /** What one point is, for example "ממוצע שבועי". */
  unit: string;
  caption: string;
  points: GradePoint[];
  empty: React.ComponentProps<typeof EmptyState>;
}) {
  const from = points.some((point) => point.grade < 50) ? 0 : 50;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{describe(unit, points)}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <EmptyState {...empty} />
        ) : (
          <LineChart
            caption={caption}
            min={from}
            max={100}
            ticks={from === 0 ? [0, 20, 40, 60, 80, 100] : [50, 60, 70, 80, 90, 100]}
            data={points.map(({ id, label, grade, detail }) => ({
              id,
              label,
              value: grade,
              detail,
            }))}
          />
        )}
      </CardContent>
    </Card>
  );
}

function describe(unit: string, points: GradePoint[]) {
  if (points.length < 2) return unit;
  const change = points[points.length - 1].grade - points[0].grade;
  if (change === 0) return `${unit}, ללא שינוי`;
  return `${unit}, ${change > 0 ? "עלייה" : "ירידה"} של ${countLabel(Math.abs(change), "נקודה אחת", "נקודות")}`;
}
