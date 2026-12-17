import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CodeBlockProps {
  language: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const lines = code.replace(/\n$/, "").split("\n");
  let filename = "";
  let displayLines = lines;

  if (lines.length > 1 && /^\/\/\s+\S+\.\S+/.test(lines[0].trim())) {
    filename = lines[0].trim().replace(/^\/\/\s+/, "");
    displayLines = lines.slice(1);
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayLines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="rounded-md border border-border bg-sidebar overflow-hidden my-1">
      <div className="flex items-center justify-between px-4 py-2 bg-surface-elevated border-b border-border gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-sidebar border border-border font-code text-xs font-medium text-on-primary-container uppercase shrink-0">
            {language || "text"}
          </span>
          {filename && (
            <span className="font-code text-xs text-text-secondary truncate">{filename}</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sidebar border border-border text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span className="text-primary">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <div className="p-4 font-code text-[13px] leading-5 overflow-x-auto flex gap-4">
        <div
          className="flex flex-col text-right text-text-secondary/50 select-none tabular-nums shrink-0"
          aria-hidden="true"
        >
          {displayLines.map((_, idx) => (
            <span key={idx}>{idx + 1}</span>
          ))}
        </div>
        <pre className="text-text-primary flex-1 m-0">
          <code>{displayLines.join("\n")}</code>
        </pre>
      </div>
    </div>
  );
};

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`")) {
      parts.push(
        <code
          key={keyIdx++}
          className="font-code text-[13px] px-1.5 py-0.5 rounded-sm bg-surface-elevated text-on-primary-container"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**")) {
      parts.push(
        <strong key={keyIdx++} className="font-semibold text-text-primary">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*")) {
      parts.push(
        <em key={keyIdx++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (match[2] && match[3]) {
      parts.push(
        <a
          key={keyIdx++}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2 hover:opacity-80"
        >
          {match[2]}
        </a>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, isStreaming }) => {
  const blocks: React.ReactNode[] = [];
  const lines = content.split("\n");
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith("```")) {
      const lang = line.trimStart().slice(3).trim();
      i++;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(<CodeBlock key={key++} language={lang} code={codeLines.join("\n")} />);
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2];
      if (level <= 2) {
        blocks.push(
          <h3 key={key++} className="font-headline text-[20px] leading-7 font-semibold text-text-primary mt-1">
            {renderInline(text)}
          </h3>
        );
      } else if (level === 3) {
        blocks.push(
          <h3 key={key++} className="font-headline text-[18px] leading-7 font-semibold text-text-primary mt-1">
            {renderInline(text)}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={key++} className="font-title text-[16px] leading-6 font-semibold text-text-primary mt-1">
            {renderInline(text)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Markdown table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div key={key++} className="overflow-x-auto rounded-md border border-border bg-surface-muted">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-elevated">
                {headers.map((h, idx) => (
                  <th key={idx} className="px-4 py-3 text-xs font-medium text-text-secondary">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-surface-elevated/40 transition-colors">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-4 py-3 text-sm ${
                        cIdx === 0 ? "text-text-primary font-medium" : "text-text-secondary"
                      }`}
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        quoteLines.push(lines[i].trimStart().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="px-4 py-3 rounded-r-md border-l-2 border-primary bg-primary-container/25 text-sm leading-6 text-text-primary max-w-prose"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="flex flex-col gap-2 text-[14px] leading-[22px] text-text-primary max-w-prose">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" aria-hidden="true" />
              <span>{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={key++}
          className="list-decimal pl-6 flex flex-col gap-1.5 text-[14px] leading-[22px] text-text-primary max-w-prose"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trimStart().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith(">") &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const paraText = paraLines.join(" ");
    const showInlineCursor = isStreaming && i >= lines.length;
    blocks.push(
      <p key={key++} className="text-[16px] leading-[26px] text-text-primary text-pretty max-w-prose">
        {renderInline(paraText)}
        {showInlineCursor && (
          <span
            className="inline-block w-2 h-4 bg-primary align-middle ml-1.5 animate-pulse"
            aria-hidden="true"
          />
        )}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {blocks}
      {isStreaming && blocks.length === 0 && (
        <p className="text-[16px] leading-[26px] text-text-secondary">
          <span className="inline-block w-2 h-4 bg-primary align-middle animate-pulse" aria-hidden="true" />
        </p>
      )}
    </div>
  );
};
