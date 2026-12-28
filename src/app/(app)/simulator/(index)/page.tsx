import type { Metadata } from "next";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { ExamForm } from "@/features/simulator/exam-form";
import { ExamList } from "@/features/simulator/exam-list";
import { services } from "@/services";

export const metadata: Metadata = { title: "סימולטור בגרות" };

export default async function SimulatorPage() {
  const [exams, chapters] = await Promise.all([
    services.writtenExams.getExams(),
    services.writtenExams.getChapters(),
  ]);
  return (
    <div className="space-y-8">
      <PageHeader
        inBar
        title="סימולטור בגרות"
        description="בחינות תרגול במתכונת הבגרות. השאלות נכתבות על ידי AI מהחומרים שלך, והן לא בחינות רשמיות."
      />
      {chapters.some((chapter) => chapter.hasMaterial) ? (
        <ExamForm chapters={chapters} />
      ) : (
        <Card>
          <EmptyState
            title="צריך קודם חומר לימוד"
            text="הבחינות נכתבות מהקבצים שלך. אחרי שקובץ אחד לפחות ינותח, אפשר יהיה ליצור כאן בחינה."
            link={{ href: routes.materials, label: "הוספת חומר" }}
          />
        </Card>
      )}
      {exams.length > 0 && (
        <Section title="הבחינות שלי">
          <ExamList exams={exams} />
        </Section>
      )}
    </div>
  );
}
