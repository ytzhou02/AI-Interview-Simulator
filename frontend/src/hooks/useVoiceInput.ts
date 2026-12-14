import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceErrorKind, VoiceState } from '../types/interview';
import { hasVoiceConsented, markVoiceConsented } from '../utils/storage';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseVoiceInputOptions {
  /** 获取当前输入框草稿，用于保留已有文字并拼接转写结果 */
  getDraft: () => string;
  /** 将转写后的完整草稿写回输入框（停止后绝不自动提交） */
  onDraftChange: (nextText: string) => void;
  /** 停止后聚焦回输入框方便修改技术名词 */
  onFocusEditor: () => void;
  /** 仅用于 QA 验证麦克风权限被拒状态 */
  simulatePermissionDenied?: boolean;
}

export interface UseVoiceInputReturn {
  state: VoiceState;
  errorKind: VoiceErrorKind | null;
  errorMessage: string | null;
  elapsedSeconds: number;
  interimPreview: string;
  isSupported: boolean;
  requestStart: () => void;
  confirmConsentAndStart: () => void;
  cancelVoice: () => void;
  stopListening: () => void;
  clearError: () => void;
}

export function useVoiceInput({
  getDraft,
  onDraftChange,
  onFocusEditor,
  simulatePermissionDenied = false,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<VoiceState>('idle');
  const [errorKind, setErrorKind] = useState<VoiceErrorKind | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimPreview, setInterimPreview] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseDraftRef = useRef('');
  const committedTranscriptRef = useRef('');
  const manualStopRef = useRef(false);
  const receivedSpeechRef = useRef(false);

  const isSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    if (state !== 'listening') {
      setElapsedSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [state]);

  // 组件卸载时确保关闭识别
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const mergeDraft = useCallback((base: string, spoken: string): string => {
    const trimmedSpoken = spoken.trim();
    if (!trimmedSpoken) return base;
    if (!base.trim()) return trimmedSpoken;
    const needsSpace = /[A-Za-z0-9]$/.test(base) && /^[A-Za-z0-9]/.test(trimmedSpoken);
    return `${base}${needsSpace ? ' ' : ''}${trimmedSpoken}`;
  }, []);

  const startRecognitionNow = useCallback(() => {
    setErrorKind(null);
    setErrorMessage(null);
    setInterimPreview('');

    if (simulatePermissionDenied) {
      setState('error');
      setErrorKind('permission_denied');
      setErrorMessage('未获得麦克风权限。请在浏览器地址栏允许麦克风访问，或直接继续打字。');
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setState('error');
      setErrorKind('unsupported');
      setErrorMessage('当前浏览器暂不支持语音转写，请直接使用键盘打字回答。');
      return;
    }

    baseDraftRef.current = getDraft();
    committedTranscriptRef.current = '';
    manualStopRef.current = false;
    receivedSpeechRef.current = false;

    setState('requesting');

    try {
      const recognition = new Ctor();
      recognition.lang = 'zh-CN';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setState('listening');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }

        if (finalChunk || interimChunk) {
          receivedSpeechRef.current = true;
        }

        if (finalChunk) {
          committedTranscriptRef.current += finalChunk;
        }

        setInterimPreview(interimChunk);
        const combinedSpoken = `${committedTranscriptRef.current}${interimChunk}`;
        onDraftChange(mergeDraft(baseDraftRef.current, combinedSpoken));
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        recognitionRef.current = null;
        setInterimPreview('');

        if (manualStopRef.current && event.error === 'aborted') {
          setState('idle');
          return;
        }

        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            setState('error');
            setErrorKind('permission_denied');
            setErrorMessage(
              '未获得麦克风权限。请在浏览器地址栏允许麦克风访问，或直接继续打字。',
            );
            break;
          case 'no-speech':
            setState('error');
            setErrorKind('no_speech');
            setErrorMessage('没听清这句话。再说一次，或继续打字。');
            break;
          case 'audio-capture':
            setState('error');
            setErrorKind('permission_denied');
            setErrorMessage('未检测到可用的麦克风设备，请检查系统输入设备或继续打字。');
            break;
          case 'network':
            setState('error');
            setErrorKind('network');
            setErrorMessage('语音识别服务当前无法连接，已有草稿已保留，请重试或改用打字。');
            break;
          default:
            setState('error');
            setErrorKind('unknown');
            setErrorMessage('语音转写意外中断。已有草稿已保留，可以重试或继续打字。');
            break;
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setInterimPreview('');

        // 如果未报错且没有识别到任何声音，提示用户再说一次或打字
        setState((prev) => {
          if (prev === 'error') return 'error';
          if (!manualStopRef.current && !receivedSpeechRef.current && prev === 'listening') {
            setErrorKind('no_speech');
            setErrorMessage('没听清这句话。再说一次，或继续打字。');
            return 'error';
          }
          return 'idle';
        });

        // 停止后聚焦回输入框，便于修改专业术语（停止不等于提交）
        window.requestAnimationFrame(() => {
          onFocusEditor();
        });
      };

      recognition.start();
    } catch {
      recognitionRef.current = null;
      setState('error');
      setErrorKind('unknown');
      setErrorMessage('无法启动语音识别，请直接打字回答。');
    }
  }, [getDraft, mergeDraft, onDraftChange, onFocusEditor, simulatePermissionDenied]);

  const requestStart = useCallback(() => {
    setErrorKind(null);
    setErrorMessage(null);

    if (simulatePermissionDenied) {
      startRecognitionNow();
      return;
    }

    if (!getSpeechRecognitionCtor()) {
      setState('error');
      setErrorKind('unsupported');
      setErrorMessage('当前浏览器暂不支持语音转写，请直接使用键盘打字回答。');
      return;
    }

    if (!hasVoiceConsented()) {
      setState('consent');
      return;
    }

    startRecognitionNow();
  }, [simulatePermissionDenied, startRecognitionNow]);

  const confirmConsentAndStart = useCallback(() => {
    markVoiceConsented();
    startRecognitionNow();
  }, [startRecognitionNow]);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        recognitionRef.current = null;
        setState('idle');
      }
    } else {
      setState('idle');
    }
    setInterimPreview('');
    window.requestAnimationFrame(() => {
      onFocusEditor();
    });
  }, [onFocusEditor]);

  const cancelVoice = useCallback(() => {
    manualStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setInterimPreview('');
    setErrorKind(null);
    setErrorMessage(null);
    setState('idle');
    window.requestAnimationFrame(() => {
      onFocusEditor();
    });
  }, [onFocusEditor]);

  const clearError = useCallback(() => {
    setErrorKind(null);
    setErrorMessage(null);
    setState('idle');
  }, []);

  return {
    state,
    errorKind,
    errorMessage,
    elapsedSeconds,
    interimPreview,
    isSupported,
    requestStart,
    confirmConsentAndStart,
    cancelVoice,
    stopListening,
    clearError,
  };
}
