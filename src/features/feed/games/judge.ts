import { z } from "zod";

/** A picture that is larger than this does not fit in one request. */
export const LARGEST_DRAWING = 58_000;

export const drawingSchema = z.object({
  idea: z.string().min(1).max(80),
  image: z
    .string()
    .max(LARGEST_DRAWING)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/),
});

/** What the AI says about a drawing. */
export interface Judgement {
  score: number;
  sees: string;
  good: string;
  better: string;
}
