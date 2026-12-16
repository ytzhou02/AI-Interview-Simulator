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
  showPermissionHint: boolean;
  errorKind: VoiceErrorKind | null;
  errorMessage: string | null;
  elapsedSeconds: number;
  requestStart: () => void;
  confirmConsentAndStart: () => void;
  cancelVoice: () => void;
  stopListening: () => void;
  clearError: () => void;
}

const PERMISSION_HINT_DELAY_MS = 450;

export function useVoiceInput({
  getDraft,
  onDraftChange,
  onFocusEditor,
  simulatePermissionDenied = false,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<VoiceState>('idle');
  const [showPermissionHint, setShowPermissionHint] = useState(false);
  const [errorKind, setErrorKind] = useState<VoiceErrorKind | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const stateRef = useRef<VoiceState>(state);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const runIdRef = useRef(0);
  const permissionHintTimerRef = useRef<number | null>(null);
  const micPermissionGrantedRef = useRef(false);
  const baseDraftRef = useRef('');
  const committedTranscriptRef = useRef('');
  const manualStopRef = useRef(false);
  const receivedSpeechRef = useRef(false);

  const updateState = useCallback((next: VoiceState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const clearPermissionHint = useCallback(() => {
    if (permissionHintTimerRef.current !== null) {
      window.clearTimeout(permissionHintTimerRef.current);
      permissionHintTimerRef.current = null;
    }
    setShowPermissionHint(false);
  }, []);

  const schedulePermissionHint = useCallback(
    (runId: number) => {
      clearPermissionHint();
      if (micPermissionGrantedRef.current) return;

      permissionHintTimerRef.current = window.setTimeout(() => {
        permissionHintTimerRef.current = null;
        if (runId !== runIdRef.current || stateRef.current !== 'requesting') {
          return;
        }

        const permissionsApi =
          typeof navigator !== 'undefined' ? navigator.permissions : undefined;
        if (permissionsApi && typeof permissionsApi.query === 'function') {
          void permissionsApi
            .query({ name: 'microphone' as PermissionName })
            .then((status) => {
              if (status.state === 'granted') {
                micPermissionGrantedRef.current = true;
                return;
              }
              if (runId === runIdRef.current && stateRef.current === 'requesting') {
                setShowPermissionHint(true);
              }
            })
            .catch(() => {
              if (runId === runIdRef.current && stateRef.current === 'requesting') {
                setShowPermissionHint(true);
              }
            });
          return;
        }

        setShowPermissionHint(true);
      }, PERMISSION_HINT_DELAY_MS);
    },
    [clearPermissionHint],
  );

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

  // 组件卸载时确保关闭识别与延迟计时器
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      clearPermissionHint();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [clearPermissionHint]);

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

    if (simulatePermissionDenied) {
      updateState('error');
      setErrorKind('permission_denied');
      setErrorMessage('未获得麦克风权限。请在浏览器地址栏允许麦克风访问，或直接继续打字。');
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      updateState('error');
      setErrorKind('unsupported');
      setErrorMessage('当前浏览器暂不支持语音转写，请直接使用键盘打字回答。');
      return;
    }

    baseDraftRef.current = getDraft();
    committedTranscriptRef.current = '';
    manualStopRef.current = false;
    receivedSpeechRef.current = false;

    const runId = ++runIdRef.current;
    updateState('requesting');
    schedulePermissionHint(runId);

    try {
      const recognition = new Ctor();
      recognition.lang = 'zh-CN';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        if (runId !== runIdRef.current) return;
        micPermissionGrantedRef.current = true;
        clearPermissionHint();
        updateState('listening');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (runId !== runIdRef.current) return;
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

        const combinedSpoken = `${committedTranscriptRef.current}${interimChunk}`;
        onDraftChange(mergeDraft(baseDraftRef.current, combinedSpoken));
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (runId !== runIdRef.current) return;
        clearPermissionHint();
        recognitionRef.current = null;

        if (manualStopRef.current && event.error === 'aborted') {
          updateState('idle');
          return;
        }

        updateState('error');
        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            micPermissionGrantedRef.current = false;
            setErrorKind('permission_denied');
            setErrorMessage(
              '未获得麦克风权限。请在浏览器地址栏允许麦克风访问，或直接继续打字。',
            );
            break;
          case 'no-speech':
            setErrorKind('no_speech');
            setErrorMessage('没听清这句话。再说一次，或继续打字。');
            break;
          case 'audio-capture':
            setErrorKind('permission_denied');
            setErrorMessage('未检测到可用的麦克风设备，请检查系统输入设备或继续打字。');
            break;
          case 'network':
            setErrorKind('network');
            setErrorMessage('语音识别服务当前无法连接，已有草稿已保留，请重试或改用打字。');
            break;
          default:
            setErrorKind('unknown');
            setErrorMessage('语音转写意外中断。已有草稿已保留，可以重试或继续打字。');
            break;
        }
      };

      recognition.onend = () => {
        if (runId !== runIdRef.current) return;
        clearPermissionHint();
        recognitionRef.current = null;

        // 如果未报错且没有识别到任何声音，提示用户再说一次或打字
        const currentState = stateRef.current;
        if (currentState !== 'error') {
          if (
            !manualStopRef.current &&
            !receivedSpeechRef.current &&
            currentState === 'listening'
          ) {
            setErrorKind('no_speech');
            setErrorMessage('没听清这句话。再说一次，或继续打字。');
            updateState('error');
          } else {
            updateState('idle');
          }
        }

        // 停止后聚焦回输入框，便于修改专业术语（停止不等于提交）
        window.requestAnimationFrame(() => {
          onFocusEditor();
        });
      };

      recognition.start();
    } catch {
      clearPermissionHint();
      recognitionRef.current = null;
      updateState('error');
      setErrorKind('unknown');
      setErrorMessage('无法启动语音识别，请直接打字回答。');
    }
  }, [
    clearPermissionHint,
    getDraft,
    mergeDraft,
    onDraftChange,
    onFocusEditor,
    schedulePermissionHint,
    simulatePermissionDenied,
    updateState,
  ]);

  const requestStart = useCallback(() => {
    setErrorKind(null);
    setErrorMessage(null);

    if (simulatePermissionDenied) {
      startRecognitionNow();
      return;
    }

    if (!getSpeechRecognitionCtor()) {
      updateState('error');
      setErrorKind('unsupported');
      setErrorMessage('当前浏览器暂不支持语音转写，请直接使用键盘打字回答。');
      return;
    }

    if (!hasVoiceConsented()) {
      updateState('consent');
      return;
    }

    startRecognitionNow();
  }, [simulatePermissionDenied, startRecognitionNow, updateState]);

  const confirmConsentAndStart = useCallback(() => {
    markVoiceConsented();
    startRecognitionNow();
  }, [startRecognitionNow]);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    clearPermissionHint();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        recognitionRef.current = null;
        updateState('idle');
      }
    } else {
      updateState('idle');
    }
    window.requestAnimationFrame(() => {
      onFocusEditor();
    });
  }, [clearPermissionHint, onFocusEditor, updateState]);

  const cancelVoice = useCallback(() => {
    manualStopRef.current = true;
    runIdRef.current += 1;
    clearPermissionHint();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setErrorKind(null);
    setErrorMessage(null);
    updateState('idle');
    window.requestAnimationFrame(() => {
      onFocusEditor();
    });
  }, [clearPermissionHint, onFocusEditor, updateState]);

  const clearError = useCallback(() => {
    clearPermissionHint();
    setErrorKind(null);
    setErrorMessage(null);
    updateState('idle');
  }, [clearPermissionHint, updateState]);

  return {
    state,
    showPermissionHint,
    errorKind,
    errorMessage,
    elapsedSeconds,
    requestStart,
    confirmConsentAndStart,
    cancelVoice,
    stopListening,
    clearError,
  };
}
