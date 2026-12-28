/** A question about a passage is stored as the passage, a new line and then the question. */
export function splitQuestion(text: string) {
  const end = text.lastIndexOf("\n");
  return {
    passage: end < 0 ? null : text.slice(0, end),
    question: text.slice(end + 1),
  };
}

const MAX_TITLE_LENGTH = 28;

/** A model answer has a line for each step, "title: text". Older ones are one paragraph. */
export function answerSteps(answer: string) {
  const lines = answer.split("\n").filter((line) => line.trim());
  if (lines.length < 2) return [{ title: null, text: answer.trim() }];
  return lines.map((line) => {
    const end = line.indexOf(": ");
    return end > 0 && end <= MAX_TITLE_LENGTH
      ? { title: line.slice(0, end), text: line.slice(end + 2) }
      : { title: null, text: line };
  });
}

const wordsOf = (text: string) =>
  new Set(
    text
      .replace(/[\u0591-\u05c7"'״׳]/g, "")
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 2),
  );
const REQUEST =
  /(^|[^\p{L}])(הציגו?|הסבירו?|ציינו?|הביעו?|תארו|הגדירו|מהו|מהי|כיצד|מדוע)(?!\p{L})/u;
/** Words that only ask to answer. They say nothing about which question it is. */
const COMMON = wordsOf(
  "הציגו הצג הסבירו הסבר ציינו ציין הביעו הבע תארו הגדירו מהו מהי כיצד מדוע תודה נמשיך בסדר השאלה הבאה את המושג עקרון עיקרון לידי ביטוי בקטע",
);

/**
 * Whether the examiner asked something that is not the question on the screen. It happens when the
 * live model goes on by itself, without reporting the answer first.
 */
export function asksAnotherQuestion(spoken: string, question: string) {
  if (!REQUEST.test(spoken)) return false;
  const current = wordsOf(question);
  const words = [...wordsOf(spoken)].filter((word) => !COMMON.has(word));
  if (words.length < 2) return false;
  return words.filter((word) => current.has(word)).length / words.length < 0.25;
}
