const CJK_RE = /[\u4e00-\u9fff]/;
const CJK_GAP_RE = /([\u4e00-\u9fff])[ \t]+([\u4e00-\u9fff])/g;
const SPACE_BEFORE_CN_PUNCT_RE = /[ \t]+([，。？！；：、])/g;
const SPACE_AFTER_CN_OPEN_RE = /([（《「『“‘])[ \t]+/g;

const ANY_PUNCT_RE = /[，。？！；：、,.?!;:]/;
const END_PUNCT_RE = /[，。？！；：、,.?!;:]$/;
const TERMINAL_PUNCT_RE = /[。？！；：.?!;:]$/;
const TRAILING_PAUSE_PUNCT_RE = /[，、,]$/;

const QUESTION_ENDING_RE = /(?:吗|呢|么|对吧|行吗|好吗|是不是|能不能|有没有)$/;

const DISCOURSE_CONNECTORS_RE =
  /(但是|不过|所以|因此|然后|接着|另外|同时|其次|最后|此外|而且|并且|比如|例如|如果|因为|虽然)/g;

const LONG_SEGMENT_COMMA_THRESHOLD = 20;
const SENTENCE_END_LENGTH_THRESHOLD = 16;
const MIN_CHARS_BEFORE_CONNECTOR = 6;
const MIN_CHARS_AFTER_CONNECTOR = 4;
const ENGLISH_SENTENCE_MIN_WORDS = 5;

/**
 * 修正单段文本内明显的英文/标点粘连（如 `guests.The` -> `guests. The`），
 * 同时避开 `java.util.HashMap`、`React.FC`、`Node.js`、`v2.1` 等技术标识符与版本号。
 */
export function normalizeAsciiPunctuationSpacing(text: string): string {
  // 英文句末感叹号/问号/分号紧接字母数字
  let next = text.replace(/([A-Za-z0-9])([?!;])([A-Za-z0-9])/g, '$1$2 $3');

  // 英文逗号紧接普通小写词（排除数字千分位如 1,000 与单字母参数如 a,b）
  next = next.replace(/([a-z]{2,})(,)([A-Za-z]{2,})/g, '$1$2 $3');

  // 英文句号紧接句首大写普通词（要求整个词不含内部驼峰且词尾到边界，避开 java.util.HashMap、window.SpeechRecognition、Node.js）
  next = next.replace(
    /(^|[\s\u4e00-\u9fff])([A-Za-z]{2,})\.([A-Z][a-z]+)(?![A-Za-z0-9_])/g,
    '$1$2. $3',
  );

  return next;
}

/**
 * 清理 Web Speech API 原始转写文本中的多余空白与中英文粘连标点，
 * 保留英文词间正常空格与命令行参数（如 `-Xms256m -Xmx256m`）。
 */
export function normalizeRawTranscript(raw: string): string {
  let text = raw.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
  if (!text) return '';

  // Web Speech API 在停顿处偶尔会在中文字符间插入空格，循环收紧
  let prev = '';
  while (prev !== text) {
    prev = text;
    text = text.replace(CJK_GAP_RE, '$1$2');
  }

  text = text
    .replace(SPACE_BEFORE_CN_PUNCT_RE, '$1')
    .replace(SPACE_AFTER_CN_OPEN_RE, '$1');

  return normalizeAsciiPunctuationSpacing(text);
}

/**
 * 判断两段文本拼接时是否需要在英文/数字或英文标点边界自动补一个空格。
 */
export function needsAsciiBoundarySpace(left: string, right: string): boolean {
  if (!left || !right) return false;
  if (/\s$/.test(left) || /^\s/.test(right)) return false;

  const leftEndsAsciiWord = /[A-Za-z0-9]$/.test(left);
  const rightStartsAsciiWord = /^[A-Za-z0-9]/.test(right);
  const leftEndsAsciiPunct = /[.,?!;:)\]]$/.test(left);
  const rightStartsFlagOrParen = /^(?:-[A-Za-z]|[([])/.test(right);

  return (
    (leftEndsAsciiWord && rightStartsAsciiWord) ||
    (leftEndsAsciiPunct && rightStartsAsciiWord) ||
    (leftEndsAsciiWord && rightStartsFlagOrParen)
  );
}

/**
 * 拼接两段转写文本或草稿，在英文/数字与英文标点边界自动补空格。
 */
export function joinVoiceParts(left: string, right: string): string {
  if (!right) return left;
  if (!left) return right;
  return `${left}${needsAsciiBoundarySpace(left, right) ? ' ' : ''}${right}`;
}

/**
 * 对不含标点的长中文片段，在明确的连接/转折词前保守补逗号，不改动原词。
 */
function insertConservativeCommas(text: string): string {
  if (
    !CJK_RE.test(text) ||
    ANY_PUNCT_RE.test(text) ||
    text.length < LONG_SEGMENT_COMMA_THRESHOLD
  ) {
    return text;
  }

  let result = '';
  let lastSliceIndex = 0;
  let charsSinceBreak = 0;

  DISCOURSE_CONNECTORS_RE.lastIndex = 0;
  let match: RegExpExecArray | null = DISCOURSE_CONNECTORS_RE.exec(text);
  while (match !== null) {
    const idx = match.index;
    const chunkLen = idx - lastSliceIndex;
    const remainingAfter = text.length - (idx + match[0].length);

    if (
      charsSinceBreak + chunkLen >= MIN_CHARS_BEFORE_CONNECTOR &&
      remainingAfter >= MIN_CHARS_AFTER_CONNECTOR
    ) {
      result += `${text.slice(lastSliceIndex, idx)}，`;
      lastSliceIndex = idx;
      charsSinceBreak = 0;
    }

    match = DISCOURSE_CONNECTORS_RE.exec(text);
  }

  result += text.slice(lastSliceIndex);
  return result;
}

function countAsciiWords(text: string): number {
  const matches = text.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g);
  return matches ? matches.length : 0;
}

export interface PunctuateSegmentOptions {
  /** 是否为停止收尾时的最终片段 */
  isTerminal?: boolean;
  /** 是否处于静默断麦/自动续听的停顿边界 */
  isBoundaryPause?: boolean;
}

/**
 * 对单段已确认（final）语音转写做轻量断句与标点后处理，结果仍完全可编辑。
 */
export function punctuateFinalSegment(
  raw: string,
  options: PunctuateSegmentOptions = {},
): string {
  const cleaned = normalizeRawTranscript(raw);
  if (!cleaned) return '';

  const hasCjk = CJK_RE.test(cleaned);
  if (!hasCjk) {
    if (END_PUNCT_RE.test(cleaned)) return cleaned;
    if (options.isTerminal && countAsciiWords(cleaned) >= ENGLISH_SENTENCE_MIN_WORDS) {
      return `${cleaned}.`;
    }
    return cleaned;
  }

  const withClauses = insertConservativeCommas(cleaned);
  if (END_PUNCT_RE.test(withClauses)) {
    return withClauses;
  }

  if (QUESTION_ENDING_RE.test(withClauses)) {
    return `${withClauses}？`;
  }

  if (
    options.isTerminal ||
    options.isBoundaryPause ||
    withClauses.length >= SENTENCE_END_LENGTH_THRESHOLD
  ) {
    return `${withClauses}。`;
  }

  return `${withClauses}，`;
}

/**
 * 停止录音收尾时，合并已提交文本与最后半句 interim，并补齐收尾终止标点。
 */
export function finalizeVoiceTranscript(
  committed: string,
  pendingInterim = '',
): string {
  const committedTrimmed = committed.trim();
  const finalizedTail = pendingInterim.trim()
    ? punctuateFinalSegment(pendingInterim, { isTerminal: true })
    : '';

  let combined = joinVoiceParts(committedTrimmed, finalizedTail).trim();
  if (!combined) return '';

  const hasCjk = CJK_RE.test(combined);

  if (TRAILING_PAUSE_PUNCT_RE.test(combined)) {
    const body = combined.slice(0, -1);
    if (hasCjk) {
      return `${body}${QUESTION_ENDING_RE.test(body) ? '？' : '。'}`;
    }
    return countAsciiWords(body) >= ENGLISH_SENTENCE_MIN_WORDS ? `${body}.` : body;
  }

  if (hasCjk && !TERMINAL_PUNCT_RE.test(combined)) {
    return `${combined}${QUESTION_ENDING_RE.test(combined) ? '？' : '。'}`;
  }

  return combined;
}

/**
 * 将本次语音结果拼接到既有草稿后方：绝不覆盖原草稿，在英文/数字/标点边界自动补空格。
 */
export function mergeVoiceDraft(baseDraft: string, spokenText: string): string {
  const trimmedSpoken = spokenText.trim();
  if (!trimmedSpoken) return baseDraft;
  if (!baseDraft.trim()) return trimmedSpoken;
  return joinVoiceParts(baseDraft, trimmedSpoken);
}
