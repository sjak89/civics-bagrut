import "server-only";

import { ApiError } from "@/lib/api/route";
import { IngestionError } from "@/server/ingestion/types";

/**
 * Turns a failure of the AI service into an error for the student. Anything else is thrown
 * again as it is. `what` names the work in the logs.
 */
export function toApiError(error: unknown, what: string): ApiError {
  if (error instanceof IngestionError) {
    console.error(`${what} failed:`, error.message, error.cause ?? "");
    return new ApiError(
      503,
      error.reason ?? "ai_failed",
      error.reason === "quota"
        ? "המכסה החינמית של ה־AI מלאה כרגע. אפשר לנסות שוב מאוחר יותר."
        : error.reason === "busy"
          ? "שירות ה־AI עמוס כרגע. אפשר לנסות שוב בעוד רגע."
          : error.message,
    );
  }
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return new ApiError(503, "ai_slow", "ה־AI לא ענה בזמן. אפשר לנסות שוב.");
  }
  throw error;
}
