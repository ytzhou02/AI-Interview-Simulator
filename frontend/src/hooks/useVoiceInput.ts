import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceErrorKind, VoiceState } from '../types/interview';
import { hasVoiceConsented, markVoiceConsented } from '../utils/storage';
import {
  finalizeVoiceTranscript,
  joinVoiceParts,
  mergeVoiceDraft,
  normalizeRawTranscript,
  punctuateFinalSegment,
} from '../utils/voiceText';

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionLike {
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

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/**
 * 明确禁止自动续听重启的错误类型（避免反复弹权限或陷入无效重试）。
 */
export const NON_RETRYABLE_VOICE_ERRORS: ReadonlySet<string> = new Set([
  'not-allowed',
  'service-not-allowed',
  'audio-capture',
  'unsupported',
  'network',
  'aborted',
]);

export const VOICE_TIMING = {
  permissionHintDelayMs: 450,
  autoRestartDelayMs: 150,
  /** 停止后延迟收尾窗口（落在 500–800ms 口径内），等最后半句 finalize */
  stopFinalizeDelayMs: 650,
  /** 调用 recognition.stop() 后若浏览器长时间不触发 onend 的兜底超时 */
  stopEndFallbackMs: 700,
  /** 连续无语音自动续听上限，防止忘关麦无限空转 */
  maxConsecutiveSilentRestarts: 3,
  /** 异常瞬断判定窗口（毫秒）与最大连续瞬断次数 */
  rapidEndThresholdMs: 300,
  maxRapidEnds: 3,
} as const;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface VoiceSessionSnapshot {
  state: VoiceState;
  showPermissionHint: boolean;
  errorKind: VoiceErrorKind | null;
  errorMessage: string | null;
}

export interface VoiceSessionControllerOptions {
  getDraft: () => string;
  onDraftChange: (nextText: string) => void;
  onFocusEditor: () => void;
  onSnapshot: (snapshot: VoiceSessionSnapshot) => void;
  getCtor?: () => SpeechRecognitionCtor | null;
  hasConsented?: () => boolean;
  markConsented?: () => void;
  queryMicPermission?: () => Promise<string | null>;
  simulatePermissionDenied?: () => boolean;
  scheduleFrame?: (cb: () => void) => void;
  now?: () => number;
  stopFinalizeDelayMs?: number;
  stopEndFallbackMs?: number;
  autoRestartDelayMs?: number;
  maxConsecutiveSilentRestarts?: number;
}

export interface VoiceSessionController {
  getSnapshot: () => VoiceSessionSnapshot;
  requestStart: () => void;
  confirmConsentAndStart: () => void;
  stopListening: () => void;
  cancelVoice: () => void;
  clearError: () => void;
  dispose: () => void;
}

function defaultQueryMicPermission(): Promise<string | null> {
  const permissionsApi =
    typeof navigator !== 'undefined' ? navigator.permissions : undefined;
  if (!permissionsApi || typeof permissionsApi.query !== 'function') {
    return Promise.resolve(null);
  }
  return permissionsApi
    .query({ name: 'microphone' as PermissionName })
    .then((status) => status.state)
    .catch(() => null);
}

function defaultScheduleFrame(cb: () => void): void {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => cb());
    return;
  }
  cb();
}

function mapFatalVoiceError(errorCode: string): {
  kind: VoiceErrorKind;
  message: string;
  resetMicPermission?: boolean;
} {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        kind: 'permission_denied',
        message: '未获得麦克风权限。请在浏览器地址栏允许麦克风访问，或直接继续打字。',
        resetMicPermission: true,
      };
    case 'audio-capture':
      return {
        kind: 'audio_capture',
        message: '未检测到可用的麦克风设备，请检查系统输入设备或继续打字。',
      };
    case 'unsupported':
      return {
        kind: 'unsupported',
        message: '当前浏览器暂不支持语音转写，请直接使用键盘打字回答。',
      };
    case 'network':
      return {
        kind: 'network',
        message: '语音识别服务当前无法连接，已有草稿已保留，请重试或改用打字。',
      };
    default:
      return {
        kind: 'unknown',
        message: '语音转写意外中断。已有草稿已保留，可以重试或继续打字。',
      };
  }
}

/**
 * 语音识别会话控制器（与 React 解耦，便于单测确定性覆盖全部退出条件与收尾时序）。
 */
export function createVoiceSessionController(
  options: VoiceSessionControllerOptions,
): VoiceSessionController {
  const getCtor = options.getCtor ?? getSpeechRecognitionCtor;
  const hasConsented = options.hasConsented ?? hasVoiceConsented;
  const markConsented = options.markConsented ?? markVoiceConsented;
  const queryMicPermission = options.queryMicPermission ?? defaultQueryMicPermission;
  const simulatePermissionDenied = options.simulatePermissionDenied ?? (() => false);
  const scheduleFrame = options.scheduleFrame ?? defaultScheduleFrame;
  const now = options.now ?? (() => Date.now());
  const stopFinalizeDelayMs =
    options.stopFinalizeDelayMs ?? VOICE_TIMING.stopFinalizeDelayMs;
  const stopEndFallbackMs =
    options.stopEndFallbackMs ?? VOICE_TIMING.stopEndFallbackMs;
  const autoRestartDelayMs =
    options.autoRestartDelayMs ?? VOICE_TIMING.autoRestartDelayMs;
  const maxConsecutiveSilentRestarts =
    options.maxConsecutiveSilentRestarts ??
    VOICE_TIMING.maxConsecutiveSilentRestarts;

  let snapshot: VoiceSessionSnapshot = {
    state: 'idle',
    showPermissionHint: false,
    errorKind: null,
    errorMessage: null,
  };

  let recognition: SpeechRecognitionLike | null = null;
  let sessionId = 0;
  let micPermissionGranted = false;

  let baseDraft = '';
  let committedTranscript = '';
  let interimTranscript = '';
  let manualStop = false;
  let fatalErrorOccurred = false;
  let receivedAnySpeech = false;
  let segmentReceivedSpeech = false;
  let consecutiveSilentSegments = 0;
  let rapidEndCount = 0;
  let segmentStartTime = 0;

  let permissionHintTimer: ReturnType<typeof setTimeout> | null = null;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let stopDelayTimer: ReturnType<typeof setTimeout> | null = null;
  let stopFallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const emit = (patch: Partial<VoiceSessionSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    options.onSnapshot(snapshot);
  };

  const clearTimer = (
    timer: ReturnType<typeof setTimeout> | null,
  ): null => {
    if (timer !== null) {
      globalThis.clearTimeout(timer);
    }
    return null;
  };

  const clearPermissionHint = () => {
    permissionHintTimer = clearTimer(permissionHintTimer);
    if (snapshot.showPermissionHint) {
      emit({ showPermissionHint: false });
    }
  };

  const clearAllTimers = () => {
    permissionHintTimer = clearTimer(permissionHintTimer);
    restartTimer = clearTimer(restartTimer);
    stopDelayTimer = clearTimer(stopDelayTimer);
    stopFallbackTimer = clearTimer(stopFallbackTimer);
  };

  const focusEditorDeferred = () => {
    scheduleFrame(() => {
      options.onFocusEditor();
    });
  };

  const syncLiveDraft = () => {
    const preview = joinVoiceParts(committedTranscript, interimTranscript);
    if (preview) {
      options.onDraftChange(mergeVoiceDraft(baseDraft, preview));
    }
  };

  const finalizeAndFinishToIdle = () => {
    clearAllTimers();
    const finalizedSpoken = finalizeVoiceTranscript(
      committedTranscript,
      interimTranscript,
    );
    committedTranscript = finalizedSpoken;
    interimTranscript = '';

    if (finalizedSpoken) {
      options.onDraftChange(mergeVoiceDraft(baseDraft, finalizedSpoken));
    }

    emit({
      state: 'idle',
      showPermissionHint: false,
      errorKind: null,
      errorMessage: null,
    });
    focusEditorDeferred();
  };

  const abortCurrentInstance = () => {
    if (!recognition) return;
    const current = recognition;
    recognition = null;
    current.onstart = null;
    current.onresult = null;
    current.onerror = null;
    current.onend = null;
    try {
      current.abort();
    } catch {
      // ignore
    }
  };

  const schedulePermissionHint = (activeSessionId: number) => {
    clearPermissionHint();
    if (micPermissionGranted) return;

    permissionHintTimer = globalThis.setTimeout(() => {
      permissionHintTimer = null;
      if (activeSessionId !== sessionId || snapshot.state !== 'requesting') {
        return;
      }

      void queryMicPermission().then((permState) => {
        if (permState === 'granted') {
          micPermissionGranted = true;
          return;
        }
        if (activeSessionId === sessionId && snapshot.state === 'requesting') {
          emit({ showPermissionHint: true });
        }
      });
    }, VOICE_TIMING.permissionHintDelayMs);
  };

  const launchRecognitionInstance = (
    Ctor: SpeechRecognitionCtor,
    activeSessionId: number,
    isAutoRestart: boolean,
  ) => {
    segmentReceivedSpeech = false;
    segmentStartTime = now();
    let lastFinalIndex = -1;

    try {
      const instance = new Ctor();
      instance.lang = 'zh-CN';
      instance.continuous = true;
      instance.interimResults = true;
      recognition = instance;

      instance.onstart = () => {
        if (activeSessionId !== sessionId || recognition !== instance) return;
        micPermissionGranted = true;
        clearPermissionHint();
        if (snapshot.state !== 'stopping') {
          emit({ state: 'listening' });
        }
      };

      instance.onresult = (event: SpeechRecognitionEventLike) => {
        if (activeSessionId !== sessionId || recognition !== instance) return;

        let finalChunk = '';
        let interimChunk = '';
        const startIndex = Math.max(0, event.resultIndex);

        for (let i = startIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (!text) continue;

          if (result.isFinal) {
            if (i > lastFinalIndex) {
              finalChunk = joinVoiceParts(finalChunk, text);
              lastFinalIndex = i;
            }
          } else {
            interimChunk = joinVoiceParts(interimChunk, text);
          }
        }

        if (finalChunk || interimChunk) {
          receivedAnySpeech = true;
          segmentReceivedSpeech = true;
          consecutiveSilentSegments = 0;
          rapidEndCount = 0;
        }

        if (finalChunk) {
          const punctuated = punctuateFinalSegment(finalChunk);
          if (punctuated) {
            committedTranscript = joinVoiceParts(committedTranscript, punctuated);
          }
        }

        interimTranscript = normalizeRawTranscript(interimChunk);
        syncLiveDraft();
      };

      instance.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (activeSessionId !== sessionId || recognition !== instance) return;
        clearPermissionHint();

        const errorCode = event.error;

        // 手动停止或收尾阶段触发 aborted / no-speech 视为正常收尾，交由 onend 落盘
        if (manualStop && (errorCode === 'aborted' || errorCode === 'no-speech')) {
          return;
        }

        // 思考停顿产生的 no-speech 不直接阻断，交由 onend 按续听上限决策
        if (errorCode === 'no-speech' && !NON_RETRYABLE_VOICE_ERRORS.has(errorCode)) {
          return;
        }

        // 严格退出：not-allowed / service-not-allowed / audio-capture / unsupported / network / aborted 等一律不重启
        fatalErrorOccurred = true;
        clearAllTimers();
        recognition = null;

        const mapped = mapFatalVoiceError(errorCode);
        if (mapped.resetMicPermission) {
          micPermissionGranted = false;
        }

        emit({
          state: 'error',
          showPermissionHint: false,
          errorKind: mapped.kind,
          errorMessage: mapped.message,
        });
      };

      instance.onend = () => {
        if (activeSessionId !== sessionId) return;
        if (recognition === instance) {
          recognition = null;
        }
        clearPermissionHint();

        // 已触发不可重试错误（not-allowed / service-not-allowed / audio-capture / unsupported / network 等），绝不重启
        if (fatalErrorOccurred || snapshot.state === 'error') {
          focusEditorDeferred();
          return;
        }

        // 手动停止（包括正在 500–800ms 收尾窗口内自然结束）：直接落盘收尾，绝不重启
        if (manualStop || snapshot.state === 'stopping') {
          finalizeAndFinishToIdle();
          return;
        }

        // 若尚未进入 listening（如权限阶段直接异常结束），不自动续听，避免反复弹权限
        if (snapshot.state !== 'listening') {
          emit({ state: 'idle', showPermissionHint: false });
          focusEditorDeferred();
          return;
        }

        // 自动续听边界：先把本轮残余 interim 按停顿边界落盘，防止续听丢字
        if (interimTranscript) {
          const flushed = punctuateFinalSegment(interimTranscript, {
            isBoundaryPause: true,
          });
          if (flushed) {
            committedTranscript = joinVoiceParts(committedTranscript, flushed);
          }
          interimTranscript = '';
          syncLiveDraft();
        }

        const elapsedMs = now() - segmentStartTime;
        if (elapsedMs < VOICE_TIMING.rapidEndThresholdMs && !segmentReceivedSpeech) {
          rapidEndCount += 1;
          if (rapidEndCount >= VOICE_TIMING.maxRapidEnds) {
            fatalErrorOccurred = true;
            emit({
              state: 'error',
              showPermissionHint: false,
              errorKind: 'unknown',
              errorMessage:
                '语音转写意外中断。已有草稿已保留，可以重试或继续打字。',
            });
            focusEditorDeferred();
            return;
          }
        } else {
          rapidEndCount = 0;
        }

        if (!segmentReceivedSpeech) {
          consecutiveSilentSegments += 1;
          if (consecutiveSilentSegments >= maxConsecutiveSilentRestarts) {
            if (receivedAnySpeech) {
              finalizeAndFinishToIdle();
            } else {
              emit({
                state: 'error',
                showPermissionHint: false,
                errorKind: 'no_speech',
                errorMessage: '没听清这句话。再说一次，或继续打字。',
              });
              focusEditorDeferred();
            }
            return;
          }
        }

        // 无手动停止且无致命错误：短延迟后自动续听下一轮
        const NextCtor = getCtor();
        if (!NextCtor) {
          fatalErrorOccurred = true;
          const mapped = mapFatalVoiceError('unsupported');
          emit({
            state: 'error',
            showPermissionHint: false,
            errorKind: mapped.kind,
            errorMessage: mapped.message,
          });
          focusEditorDeferred();
          return;
        }

        restartTimer = globalThis.setTimeout(() => {
          restartTimer = null;
          if (
            activeSessionId !== sessionId ||
            manualStop ||
            fatalErrorOccurred ||
            snapshot.state !== 'listening'
          ) {
            return;
          }
          launchRecognitionInstance(NextCtor, activeSessionId, true);
        }, autoRestartDelayMs);
      };

      instance.start();
    } catch {
      clearAllTimers();
      recognition = null;
      fatalErrorOccurred = true;
      emit({
        state: 'error',
        showPermissionHint: false,
        errorKind: 'unknown',
        errorMessage: isAutoRestart
          ? '语音转写意外中断。已有草稿已保留，可以重试或继续打字。'
          : '无法启动语音识别，请直接打字回答。',
      });
    }
  };

  const startRecognitionNow = () => {
    clearAllTimers();
    abortCurrentInstance();

    if (simulatePermissionDenied()) {
      const mapped = mapFatalVoiceError('not-allowed');
      emit({
        state: 'error',
        showPermissionHint: false,
        errorKind: mapped.kind,
        errorMessage: mapped.message,
      });
      return;
    }

    const Ctor = getCtor();
    if (!Ctor) {
      const mapped = mapFatalVoiceError('unsupported');
      emit({
        state: 'error',
        showPermissionHint: false,
        errorKind: mapped.kind,
        errorMessage: mapped.message,
      });
      return;
    }

    const activeSessionId = ++sessionId;
    baseDraft = options.getDraft();
    committedTranscript = '';
    interimTranscript = '';
    manualStop = false;
    fatalErrorOccurred = false;
    receivedAnySpeech = false;
    segmentReceivedSpeech = false;
    consecutiveSilentSegments = 0;
    rapidEndCount = 0;

    emit({
      state: 'requesting',
      showPermissionHint: false,
      errorKind: null,
      errorMessage: null,
    });
    schedulePermissionHint(activeSessionId);
    launchRecognitionInstance(Ctor, activeSessionId, false);
  };

  const requestStart = () => {
    if (snapshot.state === 'listening' || snapshot.state === 'stopping' || snapshot.state === 'requesting') {
      return;
    }

    emit({ errorKind: null, errorMessage: null });

    if (simulatePermissionDenied()) {
      startRecognitionNow();
      return;
    }

    if (!getCtor()) {
      const mapped = mapFatalVoiceError('unsupported');
      emit({
        state: 'error',
        showPermissionHint: false,
        errorKind: mapped.kind,
        errorMessage: mapped.message,
      });
      return;
    }

    if (!hasConsented()) {
      emit({ state: 'consent', showPermissionHint: false });
      return;
    }

    startRecognitionNow();
  };

  const confirmConsentAndStart = () => {
    markConsented();
    startRecognitionNow();
  };

  const stopListening = () => {
    if (
      snapshot.state === 'idle' ||
      snapshot.state === 'error' ||
      snapshot.state === 'consent' ||
      snapshot.state === 'stopping'
    ) {
      return;
    }

    manualStop = true;
    restartTimer = clearTimer(restartTimer);
    clearPermissionHint();

    // 仍在等待授权尚未开始录音时，直接取消回 idle
    if (snapshot.state === 'requesting') {
      sessionId += 1;
      abortCurrentInstance();
      emit({ state: 'idle', showPermissionHint: false });
      focusEditorDeferred();
      return;
    }

    // 恰好处于自动续听重启间隙（当前无活跃实例），直接落盘收尾
    if (!recognition) {
      finalizeAndFinishToIdle();
      return;
    }

    // 延迟 500–800ms 收尾：留出尾音窗口，等最后半句 finalize 再回填，不自动提交
    const activeSessionId = sessionId;
    emit({ state: 'stopping', showPermissionHint: false });

    stopDelayTimer = globalThis.setTimeout(() => {
      stopDelayTimer = null;
      if (activeSessionId !== sessionId || snapshot.state !== 'stopping') {
        return;
      }

      if (!recognition) {
        finalizeAndFinishToIdle();
        return;
      }

      try {
        recognition.stop();
      } catch {
        abortCurrentInstance();
        finalizeAndFinishToIdle();
        return;
      }

      // 若浏览器调用 stop() 后长时间未回调 onend，兜底收尾避免卡在 stopping
      stopFallbackTimer = globalThis.setTimeout(() => {
        stopFallbackTimer = null;
        if (activeSessionId !== sessionId || snapshot.state !== 'stopping') {
          return;
        }
        abortCurrentInstance();
        finalizeAndFinishToIdle();
      }, stopEndFallbackMs);
    }, stopFinalizeDelayMs);
  };

  const cancelVoice = () => {
    manualStop = true;
    sessionId += 1;
    clearAllTimers();
    abortCurrentInstance();
    interimTranscript = '';
    emit({
      state: 'idle',
      showPermissionHint: false,
      errorKind: null,
      errorMessage: null,
    });
    focusEditorDeferred();
  };

  const clearError = () => {
    clearPermissionHint();
    emit({
      state: 'idle',
      showPermissionHint: false,
      errorKind: null,
      errorMessage: null,
    });
  };

  const dispose = () => {
    manualStop = true;
    sessionId += 1;
    clearAllTimers();
    abortCurrentInstance();
  };

  return {
    getSnapshot: () => snapshot,
    requestStart,
    confirmConsentAndStart,
    stopListening,
    cancelVoice,
    clearError,
    dispose,
  };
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

export function useVoiceInput({
  getDraft,
  onDraftChange,
  onFocusEditor,
  simulatePermissionDenied = false,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [snapshot, setSnapshot] = useState<VoiceSessionSnapshot>({
    state: 'idle',
    showPermissionHint: false,
    errorKind: null,
    errorMessage: null,
  });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const callbacksRef = useRef({
    getDraft,
    onDraftChange,
    onFocusEditor,
    simulatePermissionDenied,
  });
  callbacksRef.current = {
    getDraft,
    onDraftChange,
    onFocusEditor,
    simulatePermissionDenied,
  };

  const controllerRef = useRef<VoiceSessionController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createVoiceSessionController({
      getDraft: () => callbacksRef.current.getDraft(),
      onDraftChange: (next) => callbacksRef.current.onDraftChange(next),
      onFocusEditor: () => callbacksRef.current.onFocusEditor(),
      simulatePermissionDenied: () => callbacksRef.current.simulatePermissionDenied,
      onSnapshot: (next) => setSnapshot(next),
    });
  }

  useEffect(() => {
    if (snapshot.state === 'stopping') {
      return;
    }
    if (snapshot.state !== 'listening') {
      setElapsedSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [snapshot.state]);

  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      controller?.dispose();
    };
  }, []);

  const requestStart = useCallback(() => {
    controllerRef.current?.requestStart();
  }, []);

  const confirmConsentAndStart = useCallback(() => {
    controllerRef.current?.confirmConsentAndStart();
  }, []);

  const stopListening = useCallback(() => {
    controllerRef.current?.stopListening();
  }, []);

  const cancelVoice = useCallback(() => {
    controllerRef.current?.cancelVoice();
  }, []);

  const clearError = useCallback(() => {
    controllerRef.current?.clearError();
  }, []);

  return {
    state: snapshot.state,
    showPermissionHint: snapshot.showPermissionHint,
    errorKind: snapshot.errorKind,
    errorMessage: snapshot.errorMessage,
    elapsedSeconds,
    requestStart,
    confirmConsentAndStart,
    cancelVoice,
    stopListening,
    clearError,
  };
}
