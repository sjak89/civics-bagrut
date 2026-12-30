"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { Card } from "@/components/ui/card";
import { DocumentCard } from "@/features/materials/document-card";
import { UploadList } from "@/features/materials/upload-list";
import { UploadZone } from "@/features/materials/upload-zone";
import { useUploads } from "@/features/materials/use-uploads";
import { callApi } from "@/lib/api/client";
import type { StudyDocument } from "@/types/domain";

const POLL_MS = 3000;

const isWorking = (document: StudyDocument) =>
  document.status === "pending" || document.status === "processing";

export function MaterialsLibrary({ documents: loaded }: { documents: StudyDocument[] }) {
  const { uploads, add, retry, cancel } = useUploads();
  const documents = useLiveDocuments(loaded);

  return (
    <div className="space-y-6">
      <UploadZone onFiles={add} />
      {uploads.length > 0 && <UploadList uploads={uploads} onRetry={retry} onCancel={cancel} />}
      <Section title="הקבצים שלי">
        {documents.length > 0 ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5">
            {documents.map((document) => (
              <li key={document.id}>
                <DocumentCard document={document} />
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <EmptyState
              title="עוד אין כאן קבצים"
              text="סיכום, מצגת או צילום מחברת שיועלו ינותחו ויחוברו לפרקי הלימוד."
            />
          </Card>
        )}
      </Section>
    </div>
  );
}

/** Follows the processing while the page is open and visible. */
function useLiveDocuments(loaded: StudyDocument[]) {
  const router = useRouter();
  const [update, setUpdate] = useState({ loaded, documents: loaded });
  // A fresh load from the server is newer than any earlier update.
  const documents = update.loaded === loaded ? update.documents : loaded;
  const working = documents.filter(isWorking).length;

  useEffect(() => {
    if (working === 0) return;
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const result = await callApi<StudyDocument[]>("/api/materials/status");
      if (!result.ok) return;
      setUpdate({ loaded, documents: result.data });
      // Refreshes the rest of the page, such as the link to the knowledge base.
      if (result.data.filter(isWorking).length < working) router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [working, loaded, router]);

  return documents;
}
