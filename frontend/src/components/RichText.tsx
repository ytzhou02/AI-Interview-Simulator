import { Fragment } from 'react';

interface RichTextProps {
  text: string;
}

interface TextSegment {
  type: 'text' | 'code';
  content: string;
}

function splitCodeBlocks(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const regex = /```[\w-]*\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: input.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', content: match[1].replace(/\n$/, '') });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', content: input.slice(lastIndex) });
  }

  return segments;
}

function renderInlineCode(paragraph: string) {
  const parts = paragraph.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="rich-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function RichText({ text }: RichTextProps) {
  const segments = splitCodeBlocks(text);

  return (
    <div className="rich-text">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          return (
            <pre key={idx} className="rich-code-block">
              <code>{seg.content}</code>
            </pre>
          );
        }

        const paragraphs = seg.content
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);

        return paragraphs.map((p, pIdx) => (
          <p key={`${idx}-${pIdx}`}>{renderInlineCode(p)}</p>
        ));
      })}
    </div>
  );
}
