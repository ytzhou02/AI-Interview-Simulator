import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROLE_PRESETS } from '../data/presets';
import type { InterviewConfig } from '../types/interview';

export type TypewriterPhase =
  | 'idle_start'
  | 'typing_question'
  | 'pause_between'
  | 'typing_hint'
  | 'done';

export type TextTypewriterPhase = 'idle_start' | 'typing' | 'done';

export interface TextTypewriterState {
  typed: string;
  untyped: string;
  phase: TextTypewriterPhase;
  isTyping: boolean;
  showCursor: boolean;
}

export interface TextTypewriterOptions {
  enabled?: boolean;
  startDelayMs?: number;
  maxDurationMs?: number;
  onComplete?: () => void;
}

export interface SampleTypewriterState {
  typedQuestion: string;
  untypedQuestion: string;
  typedHint: string;
  untypedHint: string;
  phase: TypewriterPhase;
  isTyping: boolean;
  cursorLine: 'question' | 'hint' | null;
}

const SENTENCE_PAUSE_RE = /[。？！?!]/;
const CLAUSE_PAUSE_RE = /[，、：；,:;]/;
const ASCII_CHAR_RE = /^[\x21-\x7E]$/;

const START_DELAY_MS = 160;
const BETWEEN_LINES_DELAY_MS = 240;
const MIN_SCALED_DELAY_MS = 12;

/**
 * 计算单个字符敲出后的自然停顿间隔（毫秒）。
 * 使用确定性微抖动模拟真实敲击节奏，并在逗号/句号处做轻微呼吸停顿。
 */
export function getTypingDelay(
  char: string,
  index: number,
  isHint: boolean,
): number {
  if (char === ' ') {
    return isHint ? 16 : 24;
  }

  if (SENTENCE_PAUSE_RE.test(char)) {
    return isHint ? 170 : 270;
  }

  if (CLAUSE_PAUSE_RE.test(char)) {
    return isHint ? 105 : 155;
  }

  if (ASCII_CHAR_RE.test(char)) {
    const jitter = ((index * 7) % 11) - 4;
    return (isHint ? 20 : 30) + jitter;
  }

  const jitter = ((index * 13) % 17) - 6;
  return (isHint ? 30 : 48) + jitter;
}

/**
 * 较长题目自适应压缩单字间隔，保证常规题目保持自然敲击节奏，
 * 同时避免大模型输出较长追问时总耗时过长。
 */
export function computeTypingScale(
  chars: readonly string[],
  maxDurationMs?: number,
): number {
  if (!maxDurationMs || maxDurationMs <= 0 || chars.length <= 1) {
    return 1;
  }

  let rawTotal = 0;
  for (let i = 0; i < chars.length - 1; i += 1) {
    rawTotal += getTypingDelay(chars[i], i + 1, false);
  }

  if (rawTotal <= maxDurationMs) {
    return 1;
  }
  return maxDurationMs / rawTotal;
}

function getScaledTypingDelay(
  char: string,
  index: number,
  scale: number,
): number {
  const base = getTypingDelay(char, index, false);
  if (scale >= 1) {
    return base;
  }
  return Math.max(MIN_SCALED_DELAY_MS, Math.round(base * scale));
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    readReducedMotion(),
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  return reducedMotion;
}

/**
 * 单段文本打字机（用于面试进行页的当前提问 / 追问）。
 */
export function useTextTypewriter(
  text: string,
  options: TextTypewriterOptions = {},
): TextTypewriterState {
  const {
    enabled = true,
    startDelayMs = 100,
    maxDurationMs = 3200,
    onComplete,
  } = options;

  const chars = useMemo(() => Array.from(text), [text]);
  const scale = useMemo(
    () => computeTypingScale(chars, maxDurationMs),
    [chars, maxDurationMs],
  );
  const reducedMotion = usePrefersReducedMotion();
  const shouldSkip = !enabled || reducedMotion;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [count, setCount] = useState<number>(() =>
    shouldSkip ? chars.length : 0,
  );
  const [phase, setPhase] = useState<TextTypewriterPhase>(() =>
    shouldSkip ? 'done' : 'idle_start',
  );

  useEffect(() => {
    if (shouldSkip) {
      setCount(chars.length);
      setPhase('done');
      onCompleteRef.current?.();
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    let idx = 0;

    setCount(0);
    setPhase('idle_start');

    const schedule = (fn: () => void, delayMs: number) => {
      timerId = window.setTimeout(() => {
        if (!cancelled) {
          fn();
        }
      }, delayMs);
    };

    const finish = () => {
      setPhase('done');
      onCompleteRef.current?.();
    };

    const step = () => {
      if (idx >= chars.length) {
        finish();
        return;
      }

      const char = chars[idx];
      idx += 1;
      setCount(idx);

      if (idx >= chars.length) {
        finish();
        return;
      }

      schedule(step, getScaledTypingDelay(char, idx, scale));
    };

    schedule(() => {
      if (chars.length > 0) {
        setPhase('typing');
        step();
      } else {
        finish();
      }
    }, startDelayMs);

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [chars, scale, shouldSkip, startDelayMs]);

  const typed = chars.slice(0, count).join('');
  const untyped = chars.slice(count).join('');
  const isTyping = phase === 'idle_start' || phase === 'typing';

  return {
    typed,
    untyped,
    phase,
    isTyping,
    showCursor: !shouldSkip,
  };
}

/**
 * 双段打字机（用于准备页示例问题 + 提示语依次敲出）。
 */
export function useSampleTypewriter(
  question: string,
  hint: string,
  enabled = true,
): SampleTypewriterState {
  const questionChars = useMemo(() => Array.from(question), [question]);
  const hintChars = useMemo(() => Array.from(hint), [hint]);
  const reducedMotion = usePrefersReducedMotion();
  const shouldSkip = !enabled || reducedMotion;

  const [questionCount, setQuestionCount] = useState<number>(() =>
    shouldSkip ? questionChars.length : 0,
  );
  const [hintCount, setHintCount] = useState<number>(() =>
    shouldSkip ? hintChars.length : 0,
  );
  const [phase, setPhase] = useState<TypewriterPhase>(() =>
    shouldSkip ? 'done' : 'idle_start',
  );

  useEffect(() => {
    if (shouldSkip) {
      setQuestionCount(questionChars.length);
      setHintCount(hintChars.length);
      setPhase('done');
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    let qIdx = 0;
    let hIdx = 0;

    setQuestionCount(0);
    setHintCount(0);
    setPhase('idle_start');

    const schedule = (fn: () => void, delayMs: number) => {
      timerId = window.setTimeout(() => {
        if (!cancelled) {
          fn();
        }
      }, delayMs);
    };

    const stepHint = () => {
      if (hIdx >= hintChars.length) {
        setPhase('done');
        return;
      }

      const char = hintChars[hIdx];
      hIdx += 1;
      setHintCount(hIdx);

      if (hIdx >= hintChars.length) {
        setPhase('done');
        return;
      }

      schedule(stepHint, getTypingDelay(char, hIdx, true));
    };

    const transitionToHint = () => {
      if (hintChars.length === 0) {
        setPhase('done');
        return;
      }
      setPhase('pause_between');
      schedule(() => {
        setPhase('typing_hint');
        stepHint();
      }, BETWEEN_LINES_DELAY_MS);
    };

    const stepQuestion = () => {
      if (qIdx >= questionChars.length) {
        transitionToHint();
        return;
      }

      const char = questionChars[qIdx];
      qIdx += 1;
      setQuestionCount(qIdx);

      if (qIdx >= questionChars.length) {
        transitionToHint();
        return;
      }

      schedule(stepQuestion, getTypingDelay(char, qIdx, false));
    };

    schedule(() => {
      if (questionChars.length > 0) {
        setPhase('typing_question');
        stepQuestion();
      } else if (hintChars.length > 0) {
        setPhase('typing_hint');
        stepHint();
      } else {
        setPhase('done');
      }
    }, START_DELAY_MS);

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [questionChars, hintChars, shouldSkip]);

  const typedQuestion = questionChars.slice(0, questionCount).join('');
  const untypedQuestion = questionChars.slice(questionCount).join('');
  const typedHint = hintChars.slice(0, hintCount).join('');
  const untypedHint = hintChars.slice(hintCount).join('');

  const isTyping =
    phase === 'idle_start' ||
    phase === 'typing_question' ||
    phase === 'pause_between' ||
    phase === 'typing_hint';

  let cursorLine: 'question' | 'hint' | null = null;
  if (!shouldSkip) {
    if (
      phase === 'idle_start' ||
      phase === 'typing_question' ||
      phase === 'pause_between'
    ) {
      cursorLine = 'question';
    } else if (phase === 'typing_hint' || phase === 'done') {
      cursorLine = hintChars.length > 0 ? 'hint' : 'question';
    }
  }

  return {
    typedQuestion,
    untypedQuestion,
    typedHint,
    untypedHint,
    phase,
    isTyping,
    cursorLine,
  };
}

/**
 * 管理准备页示例问题的轮换索引与打字机触发时机：
 * - 初次进入/刷新准备页、切换目标岗位或切换难度时触发打字动效；
 * - 切换主问题数、从历史页切回或面试结束后返回准备页时不重播；
 * - 再次回到已看过的「岗位 + 难度」组合时自动轮换下一道示例题。
 */
export function useSamplePreview(config: InterviewConfig) {
  const [shouldAnimate, setShouldAnimate] = useState(true);
  const [indexMap, setIndexMap] = useState<Record<string, number>>({});
  const seenKeysRef = useRef<Set<string>>(
    new Set([`${config.role}:${config.difficulty}`]),
  );

  const onConfigChange = useCallback(
    (prev: InterviewConfig, next: InterviewConfig) => {
      const difficultyChanged = next.difficulty !== prev.difficulty;
      const roleChanged = next.role !== prev.role;

      if (difficultyChanged || roleChanged) {
        const bucketKey = `${next.role}:${next.difficulty}`;
        const sampleCount =
          ROLE_PRESETS[next.role].samplesByDifficulty[next.difficulty].length;

        if (seenKeysRef.current.has(bucketKey)) {
          setIndexMap((map) => ({
            ...map,
            [bucketKey]: ((map[bucketKey] ?? 0) + 1) % sampleCount,
          }));
        } else {
          seenKeysRef.current.add(bucketKey);
        }

        setShouldAnimate(true);
      }
    },
    [],
  );

  const suppressAnimation = useCallback(() => {
    setShouldAnimate(false);
  }, []);

  const sampleIndex = indexMap[`${config.role}:${config.difficulty}`] ?? 0;

  return {
    shouldAnimate,
    sampleIndex,
    onConfigChange,
    suppressAnimation,
  };
}
