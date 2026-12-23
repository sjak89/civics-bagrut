"use client";

import { ColumnChart } from "@/components/charts/column-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { StudyDay } from "@/types/domain";

/** An axis of round numbers that always fits the data. */
function axis(data: StudyDay[]) {
  const step = Math.max(20, Math.ceil(Math.max(...data.map((day) => day.minutes)) / 60) * 20);
  return { max: step * 3.75, ticks: [0, 1, 2, 3].map((index) => index * step) };
}

export function StudyTime({ week, weeks }: { week: StudyDay[]; weeks: StudyDay[] }) {
  const charts = [
    { value: "week", label: "השבוע", caption: "דקות למידה בכל יום השבוע", data: week },
    { value: "weeks", label: "8 שבועות", caption: "דקות למידה בכל שבוע", data: weeks },
  ];
  return (
    <Tabs defaultValue="week" dir="rtl">
      <TabsList className="mb-6">
        {charts.map((chart) => (
          <TabsTrigger key={chart.value} value={chart.value}>
            {chart.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {charts.map(({ value, caption, data }) => (
        <TabsContent key={value} value={value}>
          <ColumnChart
            caption={caption}
            {...axis(data)}
            data={data.map((day) => ({
              label: day.label,
              fullLabel: day.fullLabel,
              value: day.minutes,
            }))}
          />
        </TabsContent>
      ))}
    </Tabs>
  );
}
