import { Library } from "lucide-react";
import type { Metadata } from "next";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { MaterialsLibrary } from "@/features/materials/materials-library";
import { isAiConfigured } from "@/server/ai/client";
import { services } from "@/services";

export const metadata: Metadata = { title: "חומרי לימוד" };

export default async function MaterialsPage() {
  const documents = await services.materials.getDocuments();
  return (
    <div className="space-y-6">
      <PageHeader
        title="חומרי לימוד"
        description="סיכומים, מצגות וצילומי מחברת, במקום אחד."
        actions={
          <Button asChild variant="secondary">
            <Link href={routes.knowledge}>
              <Library aria-hidden />
              בסיס הידע שלי
            </Link>
          </Button>
        }
      />
      {!isAiConfigured() && (
        <Notice variant="warning">
          ניתוח ה־AI עדיין לא הופעל בשרת. אפשר להעלות קבצים והם יישמרו, אבל הניתוח שלהם ייעצר עד
          שיוגדר מפתח Gemini.
        </Notice>
      )}
      <MaterialsLibrary documents={documents} />
    </div>
  );
}
