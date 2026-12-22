import type { StudyDocument } from "@/types/domain";

/* SAMPLE DATA. None of these files exist. */
export const sampleDocuments: StudyDocument[] = [
  {
    id: "d1",
    fileName: "סיכום זכויות האדם והאזרח.pdf",
    sizeBytes: 2_411_724,
    uploadedAt: "2026-12-18T10:00:00Z",
    status: "ready",
    sample: true,
  },
  {
    id: "d2",
    fileName: "מחברת אזרחות מחצית א.docx",
    sizeBytes: 1_153_433,
    uploadedAt: "2026-12-20T10:00:00Z",
    status: "processing",
    sample: true,
  },
  {
    id: "d3",
    fileName: "מצגת הפרדת רשויות.pptx",
    sizeBytes: 5_872_025,
    uploadedAt: "2026-12-21T10:00:00Z",
    status: "queued",
    sample: true,
  },
  {
    id: "d4",
    fileName: "צילום לוח שיעור 12.jpg",
    sizeBytes: 3_355_443,
    uploadedAt: "2026-12-15T10:00:00Z",
    status: "failed",
    sample: true,
  },
];
