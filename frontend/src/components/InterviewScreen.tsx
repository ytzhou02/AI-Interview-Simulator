import {
  ArrowDownIcon,
  CloseIcon,
  MicIcon,
  SendReturnIcon,
  StopSquareIcon,
} from './Icons';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  ROLE_PRESETS,
  formatDuration,
  getDifficultyLabel,
} from '../data/presets';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type { InterviewConfig, InterviewMessage } from '../types/interview';
import { RichText } from './RichText';

interface InterviewScreenProps {
  config: InterviewConfig;
  messages: InterviewMessage[];
  currentMainIndex: number;
  totalQuestions: number;
  elapsedSeconds: number;
  isAwaitingReply: boolean;
  sendError: string | null;
  failedAnswerDraft: string | null;
  simulateDenyVoice: boolean;
  onSendAnswer: (answer: string) => void;
  onRetryFailedAnswer: () => void;
  onDismissSendError: () => void;
  onConfirmFinish: () => void;
}

export function InterviewScreen({
  config,
  messages,
  currentMainIndex,
  totalQuestions,
  elapsedSeconds,
  isAwaitingReply,
  sendError,
  failedAnswerDraft,
  simulateDenyVoice,
  onSendAnswer,
  onRetryFailedAnswer,
  onDismissSendError,
  onConfirmFinish,
}: InterviewScreenProps) {
  const [draft, setDraft] = useState('');
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [showAnchorBar, setShowAnchorBar] = useState(false);

  const isComposingRef = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const endMarkerRef = useRef<HTMLDivElement | null>(null);
  const messageRefs = useRef<Record<string, HTMLElement | null>>({});

  const rolePreset = ROLE_PRESETS[config.role];
  const diffLabel = getDifficultyLabel(config.difficulty);

  // 自动调整输入框高度（单行紧凑，最多约 6 行后内部滚动）
  const syncTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, 164);
    el.style.height = `${Math.max(28, nextHeight)}px`;
  }, []);

  useEffect(() => {
    syncTextareaHeight();
  }, [draft, syncTextareaHeight]);

  // 首次进入且首题出现后，将焦点移至输入框
  useEffect(() => {
    if (messages.length === 1 && !isAwaitingReply) {
      window.requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    }
  }, [messages.length, isAwaitingReply]);

  // 如果发送失败，恢复原回答草稿到输入框，避免学生白打
  useEffect(() => {
    if (failedAnswerDraft && !draftRef.current.trim()) {
      setDraft(failedAnswerDraft);
    }
  }, [failedAnswerDraft]);

  const focusEditorAtEnd = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, []);

  const voice = useVoiceInput({
    getDraft: () => draftRef.current,
    onDraftChange: (next) => setDraft(next),
    onFocusEditor: focusEditorAtEnd,
    simulatePermissionDenied: simulateDenyVoice,
  });

  // 左侧目录：仅列出已经出现过的面试官提问（主问题编号，追问缩进）
  const outlineItems = useMemo(
    () => messages.filter((m) => m.sender === 'interviewer'),
    [messages],
  );

  // 当前正在回答的最后一条面试官提问
  const activeQuestionId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender === 'interviewer') {
        return messages[i].id;
      }
    }
    return null;
  }, [messages]);

  const activeQuestion = useMemo(
    () => messages.find((m) => m.id === activeQuestionId) ?? null,
    [messages, activeQuestionId],
  );

  // 用户在最底部时自动跟随新消息；向上翻阅时保持阅读位置不动
  useEffect(() => {
    if (isNearBottom) {
      endMarkerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isAwaitingReply, isNearBottom]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 88;
    setIsNearBottom(nearBottom);
    setShowAnchorBar(!nearBottom && messages.length >= 3);
  }, [messages.length]);

  const scrollToBottom = useCallback(() => {
    setIsNearBottom(true);
    setShowAnchorBar(false);
    endMarkerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, []);

  const scrollToMessage = useCallback((id: string) => {
    const target = messageRefs.current[id];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const canSubmit = draft.trim().length > 0 && !isAwaitingReply;

  const handleSubmit = useCallback(() => {
    const trimmed = draftRef.current.trim();
    if (!trimmed || isAwaitingReply) return;

    if (voice.state === 'listening' || voice.state === 'requesting') {
      voice.stopListening();
    }

    setDraft('');
    setIsNearBottom(true);
    onSendAnswer(trimmed);
  }, [isAwaitingReply, onSendAnswer, voice]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    // 中文输入法选词期间绝不误发送
    if (isComposingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) {
      return;
    }
    e.preventDefault();
    handleSubmit();
  };

  // Esc 关闭结束确认弹窗
  useEffect(() => {
    if (!showFinishModal) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setShowFinishModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFinishModal]);

  const progressPercent = Math.min(
    100,
    Math.round((currentMainIndex / Math.max(1, totalQuestions)) * 100),
  );

  const hasUnsentDraft = draft.trim().length > 0;

  return (
    <>
      <div className="split-shell interview-shell">
        {/* 桌面左侧：本场进度与提问记录（不再保留置灰的配置选项） */}
        <aside className="left-rail interview-left" aria-label="本场进度与提问记录">
          <div className="session-brief">
            <div className="session-brief-role">{rolePreset.name}</div>
            <div className="session-brief-meta">{diffLabel}难度</div>

            <div className="progress-row tabular-nums">
              <span>当前进度</span>
              <strong>
                第 {currentMainIndex} / {totalQuestions} 题
              </strong>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="outline-section">
            <div className="outline-title">已提问记录</div>
            <ol className="outline-list">
              {outlineItems.map((item) => {
                const isCurrent = item.id === activeQuestionId;
                const labelText = item.summary || item.text;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`outline-btn ${item.isFollowUp ? 'is-followup' : ''} ${
                        isCurrent ? 'is-current' : ''
                      }`}
                      onClick={() => scrollToMessage(item.id)}
                    >
                      {item.isFollowUp ? (
                        <span className="outline-followup-mark" aria-hidden="true">
                          └ 追问
                        </span>
                      ) : (
                        <span className="outline-num tabular-nums">
                          {String(item.mainQuestionIndex).padStart(2, '0')}
                        </span>
                      )}
                      <span className="outline-text">{labelText}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* 右侧：轻量头部 + 阅读流 + 统一输入区 */}
        <section className="interview-right">
          <div className="interview-header">
            <div className="interview-status-group">
              <span className="mobile-session-tag tabular-nums">
                {rolePreset.shortName} · 第 {currentMainIndex}/{totalQuestions} 题
              </span>
              <span
                className={`interviewer-status ${isAwaitingReply ? 'is-thinking-mobile' : ''}`}
                role="status"
                aria-live="polite"
              >
                <span
                  className={`status-dot ${isAwaitingReply ? 'is-thinking' : ''}`}
                  aria-hidden="true"
                />
                <span className="interviewer-status-label">
                  {isAwaitingReply ? '思考中…' : '面试官 · 请作答'}
                </span>
              </span>
            </div>

            <div className="interview-header-right">
              <span
                className="timer-display tabular-nums"
                aria-label={`已用时 ${formatDuration(elapsedSeconds)}`}
              >
                {formatDuration(elapsedSeconds)}
              </span>
              <button
                type="button"
                className="finish-trigger"
                onClick={() => setShowFinishModal(true)}
                disabled={isAwaitingReply}
              >
                结束面试
              </button>
            </div>
          </div>

          {showAnchorBar && activeQuestion && (
            <div className="current-anchor-bar">
              <span className="current-anchor-text">
                {activeQuestion.isFollowUp ? '当前追问：' : `当前第 ${activeQuestion.mainQuestionIndex} 题：`}
                {activeQuestion.text}
              </span>
              <button
                type="button"
                className="current-anchor-jump"
                onClick={scrollToBottom}
              >
                回到当前
              </button>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="chat-scroll"
            onScroll={handleScroll}
          >
            <div className="chat-stream">
              {messages.map((msg) => {
                if (msg.sender === 'candidate') {
                  return (
                    <article
                      key={msg.id}
                      ref={(el) => {
                        messageRefs.current[msg.id] = el;
                      }}
                      className="msg-candidate animate-in"
                      aria-label="你的回答"
                    >
                      <span className="msg-candidate-label">你的回答</span>
                      <div className="msg-candidate-body">
                        <RichText text={msg.text} />
                      </div>
                    </article>
                  );
                }

                const isCurrent = msg.id === activeQuestionId && !isAwaitingReply;

                if (isCurrent) {
                  return (
                    <article
                      key={msg.id}
                      ref={(el) => {
                        messageRefs.current[msg.id] = el;
                      }}
                      className="msg-interviewer-current animate-in"
                      aria-label={msg.isFollowUp ? '当前追问' : '当前问题'}
                    >
                      <div className="msg-meta-row tabular-nums">
                        <span>第 {msg.mainQuestionIndex} 题</span>
                        {msg.isFollowUp && (
                          <span className="followup-badge">追问</span>
                        )}
                      </div>

                      {msg.isFollowUp && msg.quotedExcerpt && (
                        <blockquote className="quoted-excerpt">
                          你刚才提到：「{msg.quotedExcerpt}」
                        </blockquote>
                      )}

                      <div className="msg-current-question">{msg.text}</div>
                    </article>
                  );
                }

                return (
                  <article
                    key={msg.id}
                    ref={(el) => {
                      messageRefs.current[msg.id] = el;
                    }}
                    className="msg-interviewer-past"
                    aria-label={msg.isFollowUp ? '历史追问' : '历史问题'}
                  >
                    <div className="msg-meta-row tabular-nums">
                      <span>第 {msg.mainQuestionIndex} 题</span>
                      {msg.isFollowUp && (
                        <span className="followup-badge-past">追问</span>
                      )}
                    </div>
                    {msg.isFollowUp && msg.quotedExcerpt && (
                      <blockquote className="quoted-excerpt quoted-excerpt-past">
                        引用回答：「{msg.quotedExcerpt}」
                      </blockquote>
                    )}
                    <div className="msg-interviewer-past-text">
                      <RichText text={msg.text} />
                    </div>
                  </article>
                );
              })}

              {isAwaitingReply && (
                <div className="thinking-row animate-in" role="status" aria-live="polite">
                  <span className="status-dot is-thinking" aria-hidden="true" />
                  <span>正在整理下一轮回复…</span>
                </div>
              )}

              <div ref={endMarkerRef} style={{ height: 12 }} />
            </div>

            {!isNearBottom && (
              <div className="scroll-latest-wrap">
                <button
                  type="button"
                  className="scroll-latest-btn"
                  onClick={scrollToBottom}
                >
                  <ArrowDownIcon size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>回到最新消息</span>
                </button>
              </div>
            )}
          </div>

          {/* 统一输入区 */}
          <div className="composer-dock">
            {/* 网络超时 / 发送失败恢复条 */}
            {sendError && (
              <div className="composer-feedback-banner is-error" role="alert">
                <span>{sendError}</span>
                <div className="banner-actions">
                  {failedAnswerDraft && (
                    <button
                      type="button"
                      className="banner-btn-solid"
                      onClick={onRetryFailedAnswer}
                      disabled={isAwaitingReply}
                    >
                      重新发送
                    </button>
                  )}
                  <button
                    type="button"
                    className="banner-btn"
                    onClick={onDismissSendError}
                  >
                    知道了
                  </button>
                </div>
              </div>
            )}

            {/* 语音首次使用说明 */}
            {voice.state === 'consent' && (
              <div className="composer-feedback-banner is-info" role="region" aria-label="语音输入说明">
                <span>
                  首次使用语音：音频将交由浏览器语音服务转写为文字，并先填入输入框供你核对修改。
                </span>
                <div className="banner-actions">
                  <button
                    type="button"
                    className="banner-btn-solid"
                    onClick={voice.confirmConsentAndStart}
                  >
                    继续开启
                  </button>
                  <button
                    type="button"
                    className="banner-btn"
                    onClick={voice.cancelVoice}
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            {/* 等待浏览器授权 */}
            {voice.state === 'requesting' && (
              <div className="composer-feedback-banner is-info" role="status">
                <span>请在浏览器弹窗中允许麦克风权限…</span>
                <div className="banner-actions">
                  <button
                    type="button"
                    className="banner-btn"
                    onClick={voice.cancelVoice}
                  >
                    取消并打字
                  </button>
                </div>
              </div>
            )}

            {/* 正在语音转写 */}
            {voice.state === 'listening' && (
              <div className="composer-feedback-banner is-recording" role="status">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span className="rec-dot" aria-hidden="true" />
                  <span className="tabular-nums">
                    正在听 · {formatDuration(voice.elapsedSeconds)}
                  </span>
                  <span>（转写结果会直接填入下方，停止后可修改再发送）</span>
                </span>
                <div className="banner-actions">
                  <button
                    type="button"
                    className="banner-btn-terracotta"
                    onClick={voice.stopListening}
                  >
                    停止录音
                  </button>
                </div>
              </div>
            )}

            {/* 语音失败恢复条 */}
            {voice.state === 'error' && voice.errorMessage && (
              <div className="composer-feedback-banner is-error" role="alert">
                <span>{voice.errorMessage}</span>
                <div className="banner-actions">
                  {voice.errorKind !== 'unsupported' && (
                    <button
                      type="button"
                      className="banner-btn"
                      onClick={voice.requestStart}
                    >
                      重试语音
                    </button>
                  )}
                  <button
                    type="button"
                    className="banner-btn"
                    onClick={() => {
                      voice.clearError();
                      focusEditorAtEnd();
                    }}
                  >
                    继续打字
                  </button>
                </div>
              </div>
            )}

            <div
              className={`composer-box ${voice.state === 'listening' ? 'is-recording' : ''}`}
            >
              <label htmlFor="answer-composer" className="sr-only">
                输入你的回答
              </label>
              <textarea
                id="answer-composer"
                ref={textareaRef}
                className="composer-textarea"
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={() => {
                  isComposingRef.current = false;
                }}
                onKeyDown={handleKeyDown}
                placeholder={
                  voice.state === 'listening'
                    ? '请开始说话，识别出的文字会显示在这里…'
                    : '写下你的思路，或点击左下角语音输入…'
                }
                disabled={isAwaitingReply}
              />

              <div className="composer-toolbar">
                <div className="composer-left-tools">
                  {voice.state === 'listening' ? (
                    <button
                      type="button"
                      className="voice-btn is-active"
                      onClick={voice.stopListening}
                      aria-label="停止语音输入"
                    >
                      <StopSquareIcon size={13} strokeWidth={1.8} aria-hidden="true" />
                      <span className="tabular-nums">
                        停止 · {formatDuration(voice.elapsedSeconds)}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="voice-btn"
                      onClick={voice.requestStart}
                      disabled={isAwaitingReply || voice.state === 'requesting'}
                      aria-label="语音输入"
                    >
                      <MicIcon size={16} strokeWidth={1.7} aria-hidden="true" />
                      <span>语音输入</span>
                    </button>
                  )}
                </div>

                <div className="composer-right-tools">
                  <span className="shortcut-hint">Enter 发送 · Shift+Enter 换行</span>
                  <button
                    type="button"
                    className="send-btn"
                    onClick={handleSubmit}
                    disabled={!canSubmit}
                  >
                    <span>发送</span>
                    <SendReturnIcon size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 提前结束二次确认弹窗 */}
      {showFinishModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-modal-title"
          onClick={() => setShowFinishModal(false)}
        >
          <div className="modal-panel animate-in" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="finish-modal-title" className="modal-title">
                提前结束本次面试？
              </h2>
              <button
                type="button"
                className="modal-close"
                aria-label="关闭弹窗"
                onClick={() => setShowFinishModal(false)}
              >
                <CloseIcon size={18} strokeWidth={1.7} />
              </button>
            </div>
            <div className="modal-body">
              <p>
                结束后将根据目前已提交的回答生成评估报告，你可以继续回看完整问答记录。
              </p>
              <div className="modal-draft-warning">
                {hasUnsentDraft
                  ? '输入框中还有未发送的草稿内容，直接结束不会将这段草稿计入评估。'
                  : '说明：仅已点击发送的回答会计入本次评估，未发送的草稿不会计入。'}
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowFinishModal(false)}
              >
                继续答题
              </button>
              <button
                type="button"
                className="btn-danger-solid"
                onClick={() => {
                  setShowFinishModal(false);
                  if (voice.state === 'listening' || voice.state === 'requesting') {
                    voice.cancelVoice();
                  }
                  onConfirmFinish();
                }}
              >
                结束并生成报告
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
