import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { MaterialsLibrary } from "@/features/materials/materials-library";
import { services } from "@/services";

export const metadata: Metadata = { title: "חומרי לימוד" };

export default async function MaterialsPage() {
  const documents = await services.materials.getDocuments();
  return (
    <div className="space-y-6">
      <PageHeader title="חומרי לימוד" description="סיכומים, מצגות וצילומי מחברת, במקום אחד." />
      <MaterialsLibrary sampleDocuments={documents} />
    </div>
  );
}
