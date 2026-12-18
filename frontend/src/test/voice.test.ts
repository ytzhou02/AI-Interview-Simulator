import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createVoiceSessionController,
  NON_RETRYABLE_VOICE_ERRORS,
  VOICE_TIMING,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionLike,
  type VoiceSessionSnapshot,
} from '../hooks/useVoiceInput';
import {
  finalizeVoiceTranscript,
  joinVoiceParts,
  mergeVoiceDraft,
  normalizeRawTranscript,
  punctuateFinalSegment,
} from '../utils/voiceText';

class MockSpeechRecognition implements SpeechRecognitionLike {
  lang = '';
  continuous = false;
  interimResults = false;
  onstart: (() => void) | null = null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  startCalls = 0;
  stopCalls = 0;
  abortCalls = 0;

  start() {
    this.startCalls += 1;
  }

  stop() {
    this.stopCalls += 1;
  }

  abort() {
    this.abortCalls += 1;
  }

  emitStart() {
    this.onstart?.();
  }

  private accumulatedResults: Array<{
    isFinal: boolean;
    length: number;
    0: { transcript: string };
  }> = [];

  emitResult(items: Array<{ transcript: string; isFinal: boolean }>, resultIndex = 0) {
    items.forEach((item, offset) => {
      this.accumulatedResults[resultIndex + offset] = {
        isFinal: item.isFinal,
        length: 1,
        0: { transcript: item.transcript },
      };
    });
    const snapshot = [...this.accumulatedResults];
    this.onresult?.({
      resultIndex,
      results: Object.assign(snapshot, { length: snapshot.length }),
    });
  }

  emitError(error: string) {
    this.onerror?.({ error });
  }

  emitEnd() {
    this.onend?.();
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('语音转写文本后处理（断句标点与英文/数字边界补空格）', () => {
  it('自动在英文/数字与英文标点边界补空格，且不破坏技术包名、类名与参数', () => {
    expect(joinVoiceParts('Java', 'HashMap')).toBe('Java HashMap');
    expect(joinVoiceParts('JDK', '8')).toBe('JDK 8');
    expect(joinVoiceParts('JVM', '-Xms256m')).toBe('JVM -Xms256m');
    expect(joinVoiceParts('Welcome guests.', 'The next step')).toBe(
      'Welcome guests. The next step',
    );
    expect(normalizeRawTranscript('Welcome guests.The API works.')).toBe(
      'Welcome guests. The API works.',
    );

    // 保护常见技术词与版本号不被误拆
    expect(
      normalizeRawTranscript(
        '先排查 java.util.HashMap 和 window.SpeechRecognition 以及 Node.js v2.1 在 127.0.0.1 的行为',
      ),
    ).toBe(
      '先排查 java.util.HashMap 和 window.SpeechRecognition 以及 Node.js v2.1 在 127.0.0.1 的行为',
    );
    expect(normalizeRawTranscript('参数用 -Xms256m -Xmx256m 和 React.FC')).toBe(
      '参数用 -Xms256m -Xmx256m 和 React.FC',
    );
  });

  it('清理中文字符间多余空白并按停顿/疑问/收尾自动补标点，不重复添加已有标点', () => {
    expect(punctuateFinalSegment('我 先 查 了 慢查询日志')).toBe('我先查了慢查询日志，');
    expect(punctuateFinalSegment('这样可以避免回表吗')).toBe('这样可以避免回表吗？');
    expect(punctuateFinalSegment('已经有句号了。')).toBe('已经有句号了。');

    // 超长无标点单段在明确中文连接词前保守插逗号
    expect(
      punctuateFinalSegment(
        '我先看了慢查询日志定位全表扫描然后给订单表加了联合索引避免回表',
        { isTerminal: true },
      ),
    ).toBe('我先看了慢查询日志定位全表扫描，然后给订单表加了联合索引避免回表。');

    // 停止收尾时将末尾逗号收敛为句号，并吸收未 finalize 的最后半句
    expect(
      finalizeVoiceTranscript('我先查了慢查询日志，', '然后加了联合索引'),
    ).toBe('我先查了慢查询日志，然后加了联合索引。');
    expect(finalizeVoiceTranscript('这样可以避免并发冲突吗，')).toBe(
      '这样可以避免并发冲突吗？',
    );
  });

  it('拼接草稿时保留既有内容不覆盖，并在英文/数字边界补空格', () => {
    expect(mergeVoiceDraft('已有草稿测试：先分析瓶颈，', '再加联合索引。')).toBe(
      '已有草稿测试：先分析瓶颈，再加联合索引。',
    );
    expect(mergeVoiceDraft('Use Redis', 'cluster mode')).toBe(
      'Use Redis cluster mode',
    );
    expect(mergeVoiceDraft('existing text.', 'Next sentence.')).toBe(
      'existing text. Next sentence.',
    );
  });
});

describe('语音会话控制器（自动续听、退出条件与 500–800ms 延迟收尾）', () => {
  function setupController(initialDraft = '') {
    const instances: MockSpeechRecognition[] = [];
    let draft = initialDraft;
    let focusCount = 0;
    let latestSnapshot: VoiceSessionSnapshot = {
      state: 'idle',
      showPermissionHint: false,
      errorKind: null,
      errorMessage: null,
    };

    const controller = createVoiceSessionController({
      getDraft: () => draft,
      onDraftChange: (next) => {
        draft = next;
      },
      onFocusEditor: () => {
        focusCount += 1;
      },
      onSnapshot: (snap) => {
        latestSnapshot = snap;
      },
      getCtor: () =>
        class extends MockSpeechRecognition {
          constructor() {
            super();
            instances.push(this);
          }
        },
      hasConsented: () => true,
      markConsented: () => {},
      queryMicPermission: async () => 'granted',
      scheduleFrame: (cb) => cb(),
    });

    return {
      controller,
      instances,
      getDraft: () => draft,
      setDraft: (v: string) => {
        draft = v;
      },
      getFocusCount: () => focusCount,
      getSnapshot: () => latestSnapshot,
    };
  }

  it('非手动停止触发 onend 时自动续听，并完整衔接多段转写与停顿标点', () => {
    vi.useFakeTimers();
    const ctx = setupController('排查思路：');

    ctx.controller.requestStart();
    expect(ctx.instances).toHaveLength(1);
    ctx.instances[0].emitStart();
    expect(ctx.getSnapshot().state).toBe('listening');

    // 第一段先出 final，随后有一句尚未 final 的 interim 就被浏览器静默断麦
    ctx.instances[0].emitResult([{ transcript: '先看慢查询日志', isFinal: true }], 0);
    ctx.instances[0].emitResult([{ transcript: '再看执行计划 EXPLAIN', isFinal: false }], 1);
    vi.advanceTimersByTime(1000);
    ctx.instances[0].emitEnd();

    // 150ms 后自动续听第二轮，状态始终保持 listening
    expect(ctx.getSnapshot().state).toBe('listening');
    vi.advanceTimersByTime(VOICE_TIMING.autoRestartDelayMs);
    expect(ctx.instances).toHaveLength(2);

    ctx.instances[1].emitStart();
    ctx.instances[1].emitResult([{ transcript: '最后加联合索引', isFinal: true }], 0);

    // 手动停止：进入 stopping，延迟 650ms 后再调 stop()
    ctx.controller.stopListening();
    expect(ctx.getSnapshot().state).toBe('stopping');
    expect(ctx.instances[1].stopCalls).toBe(0);

    vi.advanceTimersByTime(VOICE_TIMING.stopFinalizeDelayMs);
    expect(ctx.instances[1].stopCalls).toBe(1);
    ctx.instances[1].emitEnd();

    expect(ctx.getSnapshot().state).toBe('idle');
    expect(ctx.getDraft()).toBe(
      '排查思路：先看慢查询日志，再看执行计划 EXPLAIN。最后加联合索引。',
    );
    expect(ctx.getFocusCount()).toBe(1);

    // 手动停止后绝不自动重启
    vi.advanceTimersByTime(2000);
    expect(ctx.instances).toHaveLength(2);
  });

  it('停止后延迟 500–800ms 收尾：窗口内接收最后半句 finalize 后再回填，不自动提交', () => {
    vi.useFakeTimers();
    expect(VOICE_TIMING.stopFinalizeDelayMs).toBeGreaterThanOrEqual(500);
    expect(VOICE_TIMING.stopFinalizeDelayMs).toBeLessThanOrEqual(800);

    const ctx = setupController('');
    ctx.controller.requestStart();
    ctx.instances[0].emitStart();
    ctx.instances[0].emitResult([{ transcript: '先说第一句', isFinal: true }], 0);

    // 点击停止，进入延迟收尾窗口
    ctx.controller.stopListening();
    expect(ctx.getSnapshot().state).toBe('stopping');
    expect(ctx.instances[0].stopCalls).toBe(0);

    // 在 300ms 时最后半句才到达（且先是 interim，后在 stop 前后 finalize）
    vi.advanceTimersByTime(300);
    ctx.instances[0].emitResult([{ transcript: '最后半句补充完整', isFinal: false }], 1);
    expect(ctx.getDraft()).toContain('最后半句补充完整');

    // 到达 650ms 触发 recognition.stop()
    vi.advanceTimersByTime(VOICE_TIMING.stopFinalizeDelayMs - 300);
    expect(ctx.instances[0].stopCalls).toBe(1);

    // stop 后收到最终 isFinal 与 onend
    ctx.instances[0].emitResult([{ transcript: '最后半句补充完整', isFinal: true }], 1);
    ctx.instances[0].emitEnd();

    expect(ctx.getSnapshot().state).toBe('idle');
    expect(ctx.getDraft()).toBe('先说第一句，最后半句补充完整。');
    expect(ctx.getFocusCount()).toBe(1);
  });

  it('停止收尾期间若浏览器未触发 onend，兜底超时也能安全落盘回 idle', () => {
    vi.useFakeTimers();
    const ctx = setupController('');
    ctx.controller.requestStart();
    ctx.instances[0].emitStart();
    ctx.instances[0].emitResult([{ transcript: '尾句还没转最终态', isFinal: false }], 0);

    ctx.controller.stopListening();
    vi.advanceTimersByTime(
      VOICE_TIMING.stopFinalizeDelayMs + VOICE_TIMING.stopEndFallbackMs,
    );

    expect(ctx.getSnapshot().state).toBe('idle');
    expect(ctx.getDraft()).toBe('尾句还没转最终态。');
    expect(ctx.instances[0].abortCalls).toBe(1);
  });

  it('收尾或监听期间直接取消（如点击发送），立刻中止且绝不延迟回写草稿', () => {
    vi.useFakeTimers();
    const ctx = setupController('');
    ctx.controller.requestStart();
    ctx.instances[0].emitStart();
    ctx.instances[0].emitResult([{ transcript: '已准备发送的内容', isFinal: true }], 0);

    ctx.controller.stopListening();
    expect(ctx.getSnapshot().state).toBe('stopping');

    // 模拟用户直接点发送：先 cancelVoice，再清空草稿
    ctx.controller.cancelVoice();
    ctx.setDraft('');
    vi.advanceTimersByTime(2000);

    expect(ctx.getSnapshot().state).toBe('idle');
    expect(ctx.getDraft()).toBe('');
    expect(ctx.instances).toHaveLength(1);
  });

  it.each([
    ['not-allowed', 'permission_denied'],
    ['service-not-allowed', 'permission_denied'],
    ['audio-capture', 'audio_capture'],
    ['network', 'network'],
  ] as const)(
    '错误 %s 触发后严格退出，绝不自动重启也不反复弹权限',
    (errorCode, expectedKind) => {
      vi.useFakeTimers();
      expect(NON_RETRYABLE_VOICE_ERRORS.has(errorCode)).toBe(true);

      const ctx = setupController('保留原有草稿');
      ctx.controller.requestStart();
      ctx.instances[0].emitStart();
      ctx.instances[0].emitError(errorCode);
      ctx.instances[0].emitEnd();

      vi.advanceTimersByTime(3000);

      expect(ctx.instances).toHaveLength(1);
      expect(ctx.getSnapshot().state).toBe('error');
      expect(ctx.getSnapshot().errorKind).toBe(expectedKind);
      expect(ctx.getDraft()).toBe('保留原有草稿');
    },
  );

  it('浏览器不支持（unsupported）时直接报错且不创建识别实例也不重启', () => {
    vi.useFakeTimers();
    expect(NON_RETRYABLE_VOICE_ERRORS.has('unsupported')).toBe(true);

    let latest: VoiceSessionSnapshot = {
      state: 'idle',
      showPermissionHint: false,
      errorKind: null,
      errorMessage: null,
    };

    const controller = createVoiceSessionController({
      getDraft: () => '草稿不变',
      onDraftChange: () => {},
      onFocusEditor: () => {},
      onSnapshot: (snap) => {
        latest = snap;
      },
      getCtor: () => null,
      hasConsented: () => true,
    });

    controller.requestStart();
    vi.advanceTimersByTime(3000);

    expect(latest.state).toBe('error');
    expect(latest.errorKind).toBe('unsupported');
  });

  it('连续无语音达到上限后自动退出，避免忘关麦无限空转', () => {
    vi.useFakeTimers();
    const ctx = setupController('');
    ctx.controller.requestStart();

    for (let i = 0; i < VOICE_TIMING.maxConsecutiveSilentRestarts; i += 1) {
      const current = ctx.instances[i];
      current.emitStart();
      vi.advanceTimersByTime(1000);
      current.emitError('no-speech');
      current.emitEnd();
      vi.advanceTimersByTime(VOICE_TIMING.autoRestartDelayMs);
    }

    expect(ctx.instances).toHaveLength(VOICE_TIMING.maxConsecutiveSilentRestarts);
    expect(ctx.getSnapshot().state).toBe('error');
    expect(ctx.getSnapshot().errorKind).toBe('no_speech');
  });
});
