/** A question about a passage is stored as the passage, a new line and then the question. */
export function splitQuestion(text: string) {
  const end = text.lastIndexOf("\n");
  return {
    passage: end < 0 ? null : text.slice(0, end),
    question: text.slice(end + 1),
  };
}
