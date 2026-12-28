import * as React from "react";

type Block =
  | { type: "text"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; rows: string[][] };

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d{1,2}[.)]\s+/;
const TABLE_ROW = /^\s*\|.*\|?\s*(?:\[\d+\]\s*)*$/;
const TABLE_RULE = /^[\s|:-]+$/;

/** Groups the lines of an answer into paragraphs, lists and tables. */
export function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let last: Block | undefined;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      // An empty line ends a paragraph, but not a list: models write lists either way.
      if (last?.type === "text") last = undefined;
      continue;
    }
    const isBullet = BULLET.test(line);
    if (isBullet || NUMBER.test(line)) {
      const item = line.replace(isBullet ? BULLET : NUMBER, "");
      if (last?.type === "list" && last.ordered === !isBullet) last.items.push(item);
      else blocks.push((last = { type: "list", ordered: !isBullet, items: [item] }));
    } else if (TABLE_ROW.test(line)) {
      if (TABLE_RULE.test(line)) continue;
      // Source numbers after the last | belong to the last cell.
      const cells = line
        .trim()
        .replace(/^\|/, "")
        .replace(/\|\s*((?:\[\d+\]\s*)*)$/, " $1")
        .split("|")
        .map((cell) => cell.replace(/\s+/g, " ").trim());
      if (last?.type === "table") last.rows.push(cells);
      else blocks.push((last = { type: "table", rows: [cells] }));
    } else if (last?.type === "text") last.lines.push(line);
    else blocks.push((last = { type: "text", lines: [line] }));
  }
  return blocks;
}

/** Shows the few kinds of formatting that the tutor may use. Never renders HTML from the text. */
export function RichText({
  text,
  renderSource,
}: {
  text: string;
  renderSource: (number: number) => React.ReactNode;
}) {
  const inline = (value: string) =>
    value.split(/(\*\*[^*\n]+\*\*|\s*\[\d+\])/).map((piece, index) => {
      if (/^\*\*.+\*\*$/.test(piece)) return <strong key={index}>{piece.slice(2, -2)}</strong>;
      const source = piece.match(/^\s*\[(\d+)\]$/);
      if (source) {
        return <React.Fragment key={index}>{renderSource(Number(source[1]))}</React.Fragment>;
      }
      return piece.replaceAll("**", "");
    });

  return (
    <div className="space-y-3 leading-[1.8] selectable">
      {toBlocks(text).map((block, index) => {
        if (block.type === "text") {
          return (
            <p key={index} className="whitespace-pre-line">
              {block.lines.map((line, i) => (
                <React.Fragment key={i}>
                  {i > 0 && "\n"}
                  {inline(line)}
                </React.Fragment>
              ))}
            </p>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={index}
              className={`space-y-1.5 ps-5 marker:text-ai ${block.ordered ? "list-decimal" : "list-disc"}`}
            >
              {block.items.map((item, i) => (
                <li key={i} className="ps-1">
                  {inline(item)}
                </li>
              ))}
            </List>
          );
        }
        const [head, ...rows] = block.rows;
        return (
          <div key={index} className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-96 border-collapse text-start text-[0.9375rem] leading-relaxed">
              <thead className="bg-secondary">
                <tr>
                  {head.map((cell, i) => (
                    <th key={i} scope="col" className="px-3 py-2 text-start font-semibold">
                      {inline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r} className="border-t">
                    {row.map((cell, i) => (
                      <td key={i} className="px-3 py-2 align-top">
                        {inline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
