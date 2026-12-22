import "server-only";

import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ReasoningEffort } from "openai/resources/shared";
import type { z } from "zod";

import { IngestionError } from "@/server/ingestion/types";

/** What a request is for. Each task can run on its own model, set by environment variables. */
export type AiTask = "vision" | "analysis" | "merge" | "lesson" | "tutor";

const DEFAULT_MODEL = "gpt-6-luna";

function modelFor(task: AiTask) {
  const models: Record<AiTask, string | undefined> = {
    vision: process.env.OPENAI_VISION_MODEL,
    analysis: process.env.OPENAI_ANALYSIS_MODEL,
    merge: process.env.OPENAI_MERGE_MODEL,
    lesson: undefined,
    tutor: undefined,
  };
  return models[task] || DEFAULT_MODEL;
}

const EFFORT: Record<AiTask, ReasoningEffort> = {
  vision: "low",
  analysis: "low",
  merge: "medium",
  lesson: "medium",
  tutor: "low",
};

export interface AiRequest<T> {
  task: AiTask;
  /** Names the answer format, in snake_case. */
  name: string;
  instructions: string;
  text: string;
  /** JPEG or PNG images as data URLs. */
  images?: string[];
  schema: z.ZodType<T>;
  signal?: AbortSignal;
}

/** Sends one request and returns an answer that matches the schema. */
export type AskAi = <T>(request: AiRequest<T>) => Promise<T>;

export function isAiConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

let client: OpenAI | undefined;

export const askAi: AskAi = async (request) => {
  if (!isAiConfigured()) {
    throw new IngestionError("ניתוח ה־AI עדיין לא הופעל: חסר מפתח OpenAI בשרת.", "manual");
  }
  client ??= new OpenAI({ maxRetries: 2, timeout: 180_000 });

  try {
    const response = await client.responses.parse(
      {
        model: modelFor(request.task),
        reasoning: { effort: EFFORT[request.task] },
        instructions: request.instructions,
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: request.text },
              ...(request.images ?? []).map((image_url) => ({
                type: "input_image" as const,
                image_url,
                detail: "high" as const,
              })),
            ],
          },
        ],
        text: { format: zodTextFormat(request.schema, request.name) },
        // Student files are private: do not keep them in the OpenAI account.
        store: false,
      },
      { signal: request.signal },
    );
    if (response.output_parsed == null) {
      throw new IngestionError("התקבלה מה־AI תשובה חלקית. אפשר לנסות שוב.", "auto");
    }
    return response.output_parsed;
  } catch (error) {
    throw toIngestionError(error);
  }
};

function toIngestionError(error: unknown) {
  if (error instanceof IngestionError) return error;
  const options = { cause: error };
  if (error instanceof OpenAI.APIError) {
    if (error.status === 401 || error.status === 403) {
      return new IngestionError("מפתח ה־OpenAI בשרת לא תקין או חסר הרשאה.", "manual", options);
    }
    if (error.code === "insufficient_quota") {
      return new IngestionError("נגמרה יתרת השימוש בחשבון ה־OpenAI.", "manual", options);
    }
    if (error.status === 429) {
      return new IngestionError("יש כרגע עומס בשירות ה־AI. ננסה שוב בעוד רגע.", "auto", options);
    }
    if (error.status === 400 || error.status === 404) {
      return new IngestionError("שירות ה־AI דחה את הבקשה.", "manual", options);
    }
  }
  // Network failures, server errors, and answers cut off in the middle of the JSON.
  return new IngestionError("לא התקבלה תשובה תקינה משירות ה־AI. אפשר לנסות שוב.", "auto", options);
}
