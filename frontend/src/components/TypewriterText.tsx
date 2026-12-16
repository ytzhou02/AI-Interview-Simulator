interface TypewriterTextProps {
  typed: string;
  untyped: string;
  showCursor: boolean;
  variant?: 'question' | 'hint';
  isBlinking?: boolean;
  isFinishing?: boolean;
}

/**
 * 打字机文本行渲染：保留透明的未敲出文本占位，避免逐字出现时版面跳动。
 */
export function TypewriterText({
  typed,
  untyped,
  showCursor,
  variant = 'question',
  isBlinking = false,
  isFinishing = false,
}: TypewriterTextProps) {
  return (
    <>
      {typed && <span className="typewriter-typed">{typed}</span>}
      {showCursor && (
        <span
          className={`typewriter-cursor is-${variant}${
            isBlinking ? ' is-blinking' : ''
          }${isFinishing ? ' is-finishing' : ''}`}
          aria-hidden="true"
        />
      )}
      {untyped && <span className="typewriter-untyped">{untyped}</span>}
    </>
  );
}
