/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = code;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[#E0D8C8] bg-[#20242C] text-[#FAF9F6] shadow-sm max-w-full">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#181B22] border-b border-[#303644] text-[11px] font-mono text-[#A0A6B2]">
        <span className="uppercase tracking-wider font-semibold text-[#C5A059]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[#A0A6B2] hover:text-white hover:bg-[#2C3240] transition-colors cursor-pointer"
          title="Copy code snippet"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400 font-sans text-[10px]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span className="font-sans text-[10px]">Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto font-mono text-xs leading-relaxed text-[#EAE8E2] selection:bg-[#C5A059]/40">
        <code>{code}</code>
      </pre>
    </div>
  );
}

// Inline Markdown parser (Bold, Italic, Code, Strikethrough, Links)
function parseInlineMarkdown(text: string): React.ReactNode[] {
  const elements: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  // Pattern matches:
  // 1. Inline code: `code`
  // 2. Bold: **text** or __text__
  // 3. Italic: *text* or _text_
  // 4. Strikethrough: ~~text~~
  // 5. Links: [text](url)
  const regex = /(`([^`]+)`)|(\*\*([^*]+)\*\*)|(__([^_]+)__)|(\*([^*]+)\*)|(_([^_]+)_)|(~~([^~]+)~~)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/;

  while (remaining.length > 0) {
    const match = regex.exec(remaining);
    if (!match) {
      elements.push(remaining);
      break;
    }

    const matchIndex = match.index;
    if (matchIndex > 0) {
      elements.push(remaining.substring(0, matchIndex));
    }

    const fullMatch = match[0];

    if (fullMatch.startsWith('`') && fullMatch.endsWith('`') && fullMatch.length >= 2) {
      // Inline code
      const codeContent = match[2];
      elements.push(
        <code
          key={`code-${keyIndex++}`}
          className="font-mono text-[11px] sm:text-xs px-1.5 py-0.5 rounded bg-[#F0E8D8] text-[#7A5B20] border border-[#E2D8C3] font-medium"
        >
          {codeContent}
        </code>
      );
    } else if (fullMatch.startsWith('**') && fullMatch.endsWith('**') && fullMatch.length >= 4) {
      // Bold **
      elements.push(
        <strong key={`b-${keyIndex++}`} className="font-bold text-[#20242C]">
          {match[4]}
        </strong>
      );
    } else if (fullMatch.startsWith('__') && fullMatch.endsWith('__') && fullMatch.length >= 4) {
      // Bold __
      elements.push(
        <strong key={`b-${keyIndex++}`} className="font-bold text-[#20242C]">
          {match[6]}
        </strong>
      );
    } else if (fullMatch.startsWith('~~') && fullMatch.endsWith('~~') && fullMatch.length >= 4) {
      // Strikethrough
      elements.push(
        <del key={`del-${keyIndex++}`} className="line-through text-[#687080]">
          {match[12]}
        </del>
      );
    } else if (fullMatch.startsWith('*') && fullMatch.endsWith('*') && fullMatch.length >= 2) {
      // Italic *
      elements.push(
        <em key={`em-${keyIndex++}`} className="italic text-[#384050]">
          {match[8]}
        </em>
      );
    } else if (fullMatch.startsWith('_') && fullMatch.endsWith('_') && fullMatch.length >= 2) {
      // Italic _
      elements.push(
        <em key={`em-${keyIndex++}`} className="italic text-[#384050]">
          {match[10]}
        </em>
      );
    } else if (match[13] && match[14] && match[15]) {
      // Link
      elements.push(
        <a
          key={`a-${keyIndex++}`}
          href={match[15]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#967428] underline underline-offset-2 hover:text-[#7A5B20] font-medium"
        >
          {match[14]}
        </a>
      );
    } else {
      elements.push(fullMatch);
    }

    remaining = remaining.substring(matchIndex + fullMatch.length);
  }

  return elements;
}

export function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  if (!content) return null;

  // Split into tokens: code blocks vs regular markdown blocks
  const parts: React.ReactNode[] = [];
  const lines = content.split('\n');

  let inCodeBlock = false;
  let codeBlockLang = '';
  let codeBlockLines: string[] = [];
  let currentParagraphLines: string[] = [];
  let currentListItems: { type: 'ul' | 'ol'; text: string; isNested?: boolean; index?: number }[] = [];
  let currentTableRows: string[][] = [];
  let hasTableHeader = false;

  const flushParagraph = () => {
    if (currentParagraphLines.length > 0) {
      const text = currentParagraphLines.join(' ').trim();
      if (text) {
        parts.push(
          <p key={`p-${parts.length}`} className="my-2 leading-relaxed text-[#20242C] first:mt-0 last:mb-0">
            {parseInlineMarkdown(text)}
          </p>
        );
      }
      currentParagraphLines = [];
    }
  };

  const flushList = () => {
    if (currentListItems.length > 0) {
      const isOrdered = currentListItems[0].type === 'ol';
      const items = currentListItems.map((item, idx) => (
        <li
          key={`li-${idx}`}
          className={`leading-relaxed ${item.isNested ? 'ml-5 list-[circle] text-[#485060]' : ''}`}
        >
          {parseInlineMarkdown(item.text)}
        </li>
      ));

      if (isOrdered) {
        parts.push(
          <ol key={`ol-${parts.length}`} className="my-2 pl-5 space-y-1 list-decimal text-[#20242C]">
            {items}
          </ol>
        );
      } else {
        parts.push(
          <ul key={`ul-${parts.length}`} className="my-2 pl-5 space-y-1 list-disc text-[#20242C] marker:text-[#C5A059]">
            {items}
          </ul>
        );
      }
      currentListItems = [];
    }
  };

  const flushTable = () => {
    if (currentTableRows.length > 0) {
      const rows = [...currentTableRows];
      const header = hasTableHeader ? rows[0] : null;
      const body = hasTableHeader ? rows.slice(1) : rows;

      parts.push(
        <div key={`table-${parts.length}`} className="my-3 overflow-x-auto rounded-xl border border-[#E8E4DC] shadow-xs bg-white">
          <table className="w-full text-xs text-left border-collapse">
            {header && (
              <thead className="bg-[#FAF9F6] border-b border-[#E8E4DC] text-[#7A5B20] font-semibold font-display">
                <tr>
                  {header.map((cell, idx) => (
                    <th key={idx} className="px-3.5 py-2 whitespace-nowrap">
                      {parseInlineMarkdown(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-[#F0ECE4] text-[#20242C]">
              {body.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#FAF9F6]/80 even:bg-[#FAF9F6]/40 transition-colors">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2 leading-relaxed">
                      {parseInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

      currentTableRows = [];
      hasTableHeader = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Check code fence
    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        // Start code block
        flushParagraph();
        flushList();
        flushTable();
        inCodeBlock = true;
        codeBlockLang = trimmed.slice(3).trim();
        codeBlockLines = [];
      } else {
        // End code block
        inCodeBlock = false;
        parts.push(
          <CodeBlock
            key={`code-block-${parts.length}`}
            language={codeBlockLang}
            code={codeBlockLines.join('\n')}
          />
        );
        codeBlockLines = [];
        codeBlockLang = '';
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockLines.push(rawLine);
      continue;
    }

    // Markdown Table Line (| Col1 | Col2 |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length >= 3) {
      flushParagraph();
      flushList();

      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());

      // Check if this is a separator row (| --- | :---: |)
      const isSeparator = cells.every((c) => /^:?-+:?$/.test(c));
      if (isSeparator) {
        if (currentTableRows.length > 0) {
          hasTableHeader = true;
        }
      } else {
        currentTableRows.push(cells);
      }
      continue;
    } else if (currentTableRows.length > 0) {
      flushTable();
    }

    // Horizontal Rule
    if (/^(\*\*\*|---|___)$/.test(trimmed)) {
      flushParagraph();
      flushList();
      flushTable();
      parts.push(<hr key={`hr-${parts.length}`} className="my-3 border-[#E8E4DC]" />);
      continue;
    }

    // Headings
    if (/^#{1,6}\s+/.test(trimmed)) {
      flushParagraph();
      flushList();
      flushTable();

      if (trimmed.startsWith('# ')) {
        parts.push(
          <h1 key={`h1-${parts.length}`} className="font-display font-bold text-base sm:text-lg text-[#20242C] mt-3.5 mb-1.5 first:mt-0 tracking-wide border-b border-[#E8E4DC] pb-1">
            {parseInlineMarkdown(trimmed.slice(2).trim())}
          </h1>
        );
      } else if (trimmed.startsWith('## ')) {
        parts.push(
          <h2 key={`h2-${parts.length}`} className="font-display font-semibold text-sm sm:text-base text-[#20242C] mt-3 mb-1 first:mt-0 tracking-wide">
            {parseInlineMarkdown(trimmed.slice(3).trim())}
          </h2>
        );
      } else if (trimmed.startsWith('### ')) {
        parts.push(
          <h3 key={`h3-${parts.length}`} className="font-sans font-bold text-xs sm:text-sm text-[#384050] mt-2.5 mb-1 first:mt-0 tracking-tight">
            {parseInlineMarkdown(trimmed.slice(4).trim())}
          </h3>
        );
      } else {
        // h4, h5, h6
        const headingText = trimmed.replace(/^#{4,6}\s+/, '');
        parts.push(
          <h4 key={`h4-${parts.length}`} className="font-sans font-semibold text-xs sm:text-xs text-[#505868] mt-2 mb-0.5 first:mt-0 uppercase tracking-wider font-mono">
            {parseInlineMarkdown(headingText)}
          </h4>
        );
      }
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      flushParagraph();
      flushList();
      flushTable();
      const quoteText = trimmed.replace(/^>\s?/, '');
      parts.push(
        <blockquote
          key={`quote-${parts.length}`}
          className="border-l-2 border-[#C5A059] pl-3 py-1 my-2 bg-[#FAF7F0] text-xs sm:text-sm text-[#505868] italic rounded-r"
        >
          {parseInlineMarkdown(quoteText)}
        </blockquote>
      );
      continue;
    }

    // List indentation check
    const leadingWhitespace = rawLine.search(/\S/);
    const isNested = leadingWhitespace >= 2;

    // Unordered List (- or *)
    const ulMatch = /^[*-]\s+(.+)/.exec(trimmed);
    if (ulMatch) {
      flushParagraph();
      flushTable();
      currentListItems.push({ type: 'ul', text: ulMatch[1], isNested });
      continue;
    }

    // Ordered List (1. 2.)
    const olMatch = /^(\d+)\.\s+(.+)/.exec(trimmed);
    if (olMatch) {
      flushParagraph();
      flushTable();
      currentListItems.push({ type: 'ol', text: olMatch[2], isNested, index: parseInt(olMatch[1], 10) });
      continue;
    }

    // Empty line separates paragraphs/lists/tables
    if (trimmed === '') {
      flushParagraph();
      flushList();
      flushTable();
      continue;
    }

    // Regular text accumulates into current paragraph
    currentParagraphLines.push(rawLine);
  }

  // Handle active streaming where code block might still be open
  if (inCodeBlock && codeBlockLines.length > 0) {
    parts.push(
      <CodeBlock
        key={`code-block-stream-${parts.length}`}
        language={codeBlockLang}
        code={codeBlockLines.join('\n')}
      />
    );
  }

  flushParagraph();
  flushList();
  flushTable();

  return <div className={`space-y-1 font-sans text-xs sm:text-sm leading-relaxed ${className}`}>{parts}</div>;
}
