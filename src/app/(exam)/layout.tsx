import * as React from "react";

import { StudyTimer } from "@/components/layout/study-timer";

/** An exam fills the screen, without the menus of the app. */
export default function ExamLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <React.Suspense>
        <StudyTimer />
      </React.Suspense>
    </>
  );
}
