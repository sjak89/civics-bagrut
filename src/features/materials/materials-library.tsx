"use client";

import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Section } from "@/components/shared/section";
import { DocumentCard } from "@/features/materials/document-card";
import { validateFile } from "@/features/materials/file-rules";
import { UploadZone } from "@/features/materials/upload-zone";
import type { StudyDocument } from "@/types/domain";

export function MaterialsLibrary({ sampleDocuments }: { sampleDocuments: StudyDocument[] }) {
  const [localDocuments, setLocalDocuments] = useState<StudyDocument[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  function addFiles(files: File[]) {
    const problems: string[] = [];
    const accepted: StudyDocument[] = [];
    for (const file of files) {
      const problem = validateFile(file);
      if (problem) {
        problems.push(problem);
        continue;
      }
      // Phase 2: hand the file to DocumentProcessor.upload() here.
      accepted.push({
        id: crypto.randomUUID(),
        fileName: file.name,
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        status: "local",
        sample: false,
      });
    }
    setErrors(problems);
    setLocalDocuments((current) => [...accepted, ...current]);
  }

  return (
    <div className="space-y-6">
      <Notice variant="disconnected">
        ההעלאה עוד לא פעילה. קובץ שנבחר יופיע ברשימה, אבל לא יישלח לשרת ויימחק ברענון העמוד.
      </Notice>
      <UploadZone onFiles={addFiles} />
      {errors.length > 0 && (
        <Notice variant="error" role="alert">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </Notice>
      )}
      {localDocuments.length > 0 && (
        <Section title="הקבצים שבחרת">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {localDocuments.map((document) => (
              <li key={document.id}>
                <DocumentCard
                  document={document}
                  onRemove={() =>
                    setLocalDocuments((current) =>
                      current.filter((item) => item.id !== document.id),
                    )
                  }
                />
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="מסמכים לדוגמה">
        <Notice variant="sample">הקבצים האלה אינם קיימים. הם מראים איך ייראה כל מצב עיבוד.</Notice>
        <ul className="grid gap-4 sm:grid-cols-2 lg:gap-5">
          {sampleDocuments.map((document) => (
            <li key={document.id}>
              <DocumentCard document={document} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
