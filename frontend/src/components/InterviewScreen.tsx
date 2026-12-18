import {
  useCallback,
  useEffect,
  useLayoutEffect,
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
import { useTextTypewriter } from '../hooks/useTypewriter';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type { InterviewConfig, InterviewMessage } from '../types/interview';
import { BrandAvatar } from './BrandAvatar';
import {
  ArrowDownIcon,
  MicIcon,
  SendReturnIcon,
  StopSquareIcon,
} from './Icons';
import { MessageItem } from './MessageItem';
import { Modal } from './Modal';
import { OverlayScrollbar } from './OverlayScrollbar';
import { TypewriterText } from './TypewriterText';

const NEAR_BOTTOM_THRESHOLD = 88;
const ANCHOR_BAR_HEIGHT = 44;

interface CurrentQuestionProps {
  message: InterviewMessage;
  shouldAnimate: boolean;
  onTypingComplete: (id: string) => void;
  elementRef: (el: HTMLElement | null) => void;
}

function CurrentQuestion({
  message,
  shouldAnimate,
  onTypingComplete,
  elementRef,
}: CurrentQuestionProps) {
  const [animate] = useState(shouldAnimate);
  const { typed, untyped, phase, isTyping, showCursor } = useTextTypewriter(
    message.text,
    {
      enabled: animate,
      startDelayMs: 100,
      maxDurationMs: 3200,
      onComplete: () => onTypingComplete(message.id),
    },
  );

  return (
    <article
      ref={elementRef}
      className="msg-interviewer-current animate-in"
      aria-label={message.isFollowUp ? '当前追问' : '当前问题'}
    >
      <div className="msg-meta-row tabular-nums">
        <BrandAvatar state={isTyping ? 'running' : 'settled'} size={18} />
        <span>第 {message.mainQuestionIndex} 题</span>
        {message.isFollowUp && <span className="followup-badge">追问</span>}
      </div>

      {message.isFollowUp && message.quotedExcerpt && (
        <blockquote className="quoted-excerpt">
          你刚才提到：「{message.quotedExcerpt}」
        </blockquote>
      )}

      <div className="msg-current-question">
        <TypewriterText
          typed={typed}
          untyped={untyped}
          showCursor={showCursor}
          variant="question"
          isBlinking={phase === 'idle_start'}
          isFinishing={phase === 'done'}
        />
      </div>
    </article>
  );
}

interface InterviewScreenProps {
  config: InterviewConfig;
  messages: InterviewMessage[];
  totalQuestions: number;
  isAwaitingReply: boolean;
  sendError: string | null;
  failedAnswerDraft: string | null;
  simulateDenyVoice: boolean;
  finishModalOpen: boolean;
  onCloseFinishModal: () => void;
  onSendAnswer: (answer: string) => void;
  onRetryFailedAnswer: () => void;
  onDismissSendError: () => void;
  onConfirmFinish: () => void;
}

export function InterviewScreen({
  config,
  messages,
  totalQuestions,
  isAwaitingReply,
  sendError,
  failedAnswerDraft,
  simulateDenyVoice,
  finishModalOpen,
  onCloseFinishModal,
  onSendAnswer,
  onRetryFailedAnswer,
  onDismissSendError,
  onConfirmFinish,
}: InterviewScreenProps) {
  const [draft, setDraft] = useState('');
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [showAnchorBar, setShowAnchorBar] = useState(false);
  const [hasAnchorClearance, setHasAnchorClearance] = useState(false);
  const [composerClearance, setComposerClearance] = useState(196);

  const isComposingRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const scrollingToBottomRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const completedQuestionIdsRef = useRef<Set<string>>(new Set());

  const markQuestionCompleted = useCallback((id: string) => {
    completedQuestionIdsRef.current.add(id);
  }, []);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const leftScrollRef = useRef<HTMLDivElement | null>(null);
  const leftContentRef = useRef<HTMLDivElement | null>(null);
  const chatStageRef = useRef<HTMLDivElement | null>(null);
  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const composerOverlayRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const messageRefs = useRef<Record<string, HTMLElement | null>>({});

  const rolePreset = ROLE_PRESETS[config.role];
  const diffLabel = getDifficultyLabel(config.difficulty);

  // 自动调整输入框高度（单行紧凑，超过最大高度后再显示内部滚动条）
  const syncTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const maxHeight = 164;
    el.style.height = 'auto';
    const scrollHeight = el.scrollHeight;
    const needsScroll = scrollHeight > maxHeight;
    el.style.overflowY = needsScroll ? 'auto' : 'hidden';
    const nextHeight = Math.min(scrollHeight, maxHeight);
    el.style.height = `${Math.max(28, nextHeight)}px`;
  }, []);

  useEffect(() => {
    syncTextareaHeight();
  }, [draft, syncTextareaHeight]);

  useEffect(() => {
    window.addEventListener('resize', syncTextareaHeight);
    return () => window.removeEventListener('resize', syncTextareaHeight);
  }, [syncTextareaHeight]);

  // 动态同步悬浮输入区高度至对话流底部留白，确保末条消息完整停留在渐隐区上方
  useEffect(() => {
    const overlay = composerOverlayRef.current;
    const stage = chatStageRef.current;
    if (!overlay || !stage) return;

    let lastClearance = 0;
    const syncClearance = () => {
      const height = Math.ceil(overlay.getBoundingClientRect().height);
      const nextClearance = height > 0 ? height + 8 : 0;
      if (nextClearance > 0 && nextClearance !== lastClearance) {
        lastClearance = nextClearance;
        stage.style.setProperty('--composer-clearance', `${nextClearance}px`);
        setComposerClearance(nextClearance);
        if (isNearBottomRef.current && scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop =
            scrollContainerRef.current.scrollHeight;
        }
      }
    };

    syncClearance();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncClearance);
    observer.observe(overlay);
    return () => observer.disconnect();
  }, []);

  // 当对话内容足以触发顶部「当前问题/追问」悬浮条时，提前预留顶部留白，
  // 避免滚回首题或点击目录跳转第 1 题时被悬浮条遮挡，且滚动过阈值时不产生画面跳动
  useEffect(() => {
    const el = scrollContainerRef.current;
    const stream = chatStreamRef.current;
    if (!el || !stream) return;

    const syncAnchorClearance = () => {
      const appliedExtra = el.classList.contains('has-anchor-clearance')
        ? ANCHOR_BAR_HEIGHT
        : 0;
      const baseMaxScroll = el.scrollHeight - appliedExtra - el.clientHeight;
      const next = messages.length >= 3 && baseMaxScroll >= NEAR_BOTTOM_THRESHOLD;
      setHasAnchorClearance((prev) => (prev === next ? prev : next));
      if (!next) {
        setShowAnchorBar((prev) => (prev ? false : prev));
        if (baseMaxScroll < NEAR_BOTTOM_THRESHOLD) {
          isNearBottomRef.current = true;
          setIsNearBottom((prev) => (prev ? prev : true));
        }
      }
    };

    syncAnchorClearance();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncAnchorClearance);
    observer.observe(el);
    observer.observe(stream);
    return () => observer.disconnect();
  }, [messages.length, isAwaitingReply, composerClearance]);

  // 预留顶部留白生效时，若当前位于底部则同步贴底，避免对话末行出现视觉抖动
  useLayoutEffect(() => {
    if (hasAnchorClearance && isNearBottomRef.current && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop =
        scrollContainerRef.current.scrollHeight;
    }
  }, [hasAnchorClearance]);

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

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = true;
    scrollingToBottomRef.current = behavior === 'smooth' && distanceFromBottom > 16;
    setIsNearBottom(true);
    setShowAnchorBar(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior,
    });
  }, []);

  // 仅在新增消息或等待态切换时自动滚到底部；绝不监听 isNearBottom 避免手动滚近底部时被反向拉扯
  useEffect(() => {
    if (!isNearBottomRef.current) return;
    const rafId = window.requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (!el || !isNearBottomRef.current) return;
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (distanceFromBottom <= 2) return;
      scrollingToBottomRef.current = distanceFromBottom > 16;
      el.scrollTo({
        top: el.scrollHeight,
        behavior: 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [messages.length, isAwaitingReply]);

  const cancelAutoScrollFlag = useCallback(() => {
    scrollingToBottomRef.current = false;
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const currentTop = el.scrollTop;
    const isScrollingUp = currentTop < lastScrollTopRef.current - 1;
    lastScrollTopRef.current = currentTop;

    const distanceFromBottom = Math.max(
      0,
      el.scrollHeight - currentTop - el.clientHeight,
    );

    if (scrollingToBottomRef.current) {
      if (isScrollingUp || distanceFromBottom <= 16) {
        scrollingToBottomRef.current = false;
        if (!isScrollingUp) return;
      } else {
        return;
      }
    }

    const nearBottom = distanceFromBottom < NEAR_BOTTOM_THRESHOLD;
    isNearBottomRef.current = nearBottom;
    setIsNearBottom((prev) => (prev === nearBottom ? prev : nearBottom));
    const nextAnchor = !nearBottom && messages.length >= 3;
    setShowAnchorBar((prev) => (prev === nextAnchor ? prev : nextAnchor));
  }, [messages.length]);

  const scrollToMessage = useCallback((id: string) => {
    const target = messageRefs.current[id];
    if (target) {
      scrollingToBottomRef.current = false;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const canSubmit = draft.trim().length > 0 && !isAwaitingReply;

  const handleSubmit = useCallback(() => {
    const trimmed = draftRef.current.trim();
    if (!trimmed || isAwaitingReply) return;

    if (
      voice.state === 'listening' ||
      voice.state === 'stopping' ||
      voice.state === 'requesting'
    ) {
      voice.cancelVoice();
    }

    if (activeQuestionId) {
      completedQuestionIdsRef.current.add(activeQuestionId);
    }

    setDraft('');
    isNearBottomRef.current = true;
    setIsNearBottom(true);
    setShowAnchorBar(false);
    onSendAnswer(trimmed);
  }, [activeQuestionId, isAwaitingReply, onSendAnswer, voice]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    // 中文输入法选词期间绝不误发送
    if (isComposingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) {
      return;
    }
    e.preventDefault();
    handleSubmit();
  };

  const totalRounds = Math.max(1, totalQuestions);
  const currentRound = useMemo(() => {
    const candidateCount = messages.filter((m) => m.sender === 'candidate').length;
    return Math.min(totalRounds, candidateCount + 1);
  }, [messages, totalRounds]);

  const progressPercent = Math.min(
    100,
    Math.round((currentRound / totalRounds) * 100),
  );

  const hasUnsentDraft = draft.trim().length > 0;

  return (
    <>
      <div className="split-shell interview-shell">
        {/* 桌面左侧：本场进度与提问记录（不再保留置灰的配置选项） */}
        <aside className="left-rail interview-left" aria-label="本场进度与提问记录">
          <div ref={leftScrollRef} className="interview-left-scroll">
            <div ref={leftContentRef} className="interview-left-inner">
              <div className="session-brief">
                <div className="session-brief-role">{rolePreset.name}</div>
                <div className="session-brief-meta">{diffLabel}难度</div>

                <div className="progress-row tabular-nums">
                  <span>当前进度</span>
                  <strong>
                    第 {currentRound} / {totalRounds} 轮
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
            </div>
          </div>
          <OverlayScrollbar
            targetRef={leftScrollRef}
            contentRef={leftContentRef}
            syncKey={outlineItems.length}
            compact
          />
        </aside>

        {/* 右侧：手机端轻量进度条 + 阅读流 + 统一输入区 */}
        <section className="interview-right">
          <div className="mobile-session-bar" aria-label="当前面试进度">
            <span className="mobile-session-role">
              {rolePreset.shortName} · {diffLabel}难度
            </span>
            <strong className="mobile-session-progress tabular-nums">
              第 {currentRound} / {totalRounds} 轮
            </strong>
          </div>

          <div ref={chatStageRef} className="chat-stage">
            {showAnchorBar && activeQuestion && (
              <div className="current-anchor-bar">
                <div className="current-anchor-inner">
                  <span className="current-anchor-text">
                    {activeQuestion.isFollowUp
                      ? '当前追问：'
                      : `当前第 ${activeQuestion.mainQuestionIndex} 题：`}
                    {activeQuestion.text}
                  </span>
                  <button
                    type="button"
                    className="current-anchor-jump"
                    onClick={() => scrollToBottom('smooth')}
                  >
                    回到当前
                  </button>
                </div>
              </div>
            )}

            <div
              ref={scrollContainerRef}
              className={`chat-scroll${hasAnchorClearance ? ' has-anchor-clearance' : ''}`}
              onScroll={handleScroll}
              onWheel={cancelAutoScrollFlag}
              onTouchStart={cancelAutoScrollFlag}
              onPointerDown={cancelAutoScrollFlag}
            >
              <div ref={chatStreamRef} className="chat-stream">
                {messages.map((msg) => {
                  const isCurrent =
                    msg.sender === 'interviewer' &&
                    msg.id === activeQuestionId &&
                    !isAwaitingReply;

                  if (isCurrent) {
                    return (
                      <CurrentQuestion
                        key={msg.id}
                        message={msg}
                        shouldAnimate={!completedQuestionIdsRef.current.has(msg.id)}
                        onTypingComplete={markQuestionCompleted}
                        elementRef={(el) => {
                          messageRefs.current[msg.id] = el;
                        }}
                      />
                    );
                  }

                  return (
                    <MessageItem
                      key={msg.id}
                      message={msg}
                      animateCandidate
                      showQuote
                      elementRef={(el) => {
                        messageRefs.current[msg.id] = el;
                      }}
                    />
                  );
                })}

                {isAwaitingReply && (
                  <div className="thinking-row animate-in" role="status" aria-live="polite">
                    <BrandAvatar state="running" size={22} />
                    <span>正在整理下一轮回复…</span>
                  </div>
                )}
              </div>
            </div>

            {/* 底部羽化渐隐 + 悬浮输入区（不遮挡右侧全高滚动条） */}
            <div ref={composerOverlayRef} className="composer-overlay">
              <div className="composer-dock">
                {!isNearBottom && (
                  <button
                    type="button"
                    className="scroll-latest-btn animate-in"
                    onClick={() => scrollToBottom('smooth')}
                    aria-label="回到最新消息"
                    title="回到最新消息"
                  >
                    <ArrowDownIcon size={16} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                )}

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

            {/* 等待浏览器授权（已授权或瞬时启动不闪烁提示，仅真正等待系统授权弹窗时展示） */}
            {voice.state === 'requesting' && voice.showPermissionHint && (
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

            <div className="composer-box">
              <label htmlFor="answer-composer" className="sr-only">
                输入你的回答
              </label>
              <div className="composer-textarea-wrap">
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
                      : voice.state === 'stopping'
                        ? '正在收尾最后半句，稍候即可编辑…'
                        : '写下你的思路，或点击左下角语音输入…'
                  }
                  disabled={isAwaitingReply}
                />
                <OverlayScrollbar
                  targetRef={textareaRef}
                  syncKey={draft}
                  compact
                  insetY={2}
                />
              </div>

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
                  ) : voice.state === 'stopping' ? (
                    <button
                      type="button"
                      className="voice-btn is-active"
                      disabled
                      aria-label="正在收尾语音输入"
                    >
                      <StopSquareIcon size={13} strokeWidth={1.8} aria-hidden="true" />
                      <span>收尾中…</span>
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
            </div>

            <OverlayScrollbar
              targetRef={scrollContainerRef}
              contentRef={chatStreamRef}
              syncKey={`${messages.length}:${isAwaitingReply}:${composerClearance}:${hasAnchorClearance}`}
            />
          </div>
        </section>
      </div>

      {/* 提前结束二次确认弹窗 */}
      <Modal
        open={finishModalOpen}
        title="提前结束本次面试？"
        titleId="finish-modal-title"
        closeLabel="关闭弹窗"
        variant="confirm"
        onClose={onCloseFinishModal}
        actions={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={onCloseFinishModal}
            >
              继续答题
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                onCloseFinishModal();
                if (
                  voice.state === 'listening' ||
                  voice.state === 'stopping' ||
                  voice.state === 'requesting'
                ) {
                  voice.cancelVoice();
                }
                onConfirmFinish();
              }}
            >
              结束并生成报告
            </button>
          </>
        }
      >
        <p>
          结束后将根据目前已提交的回答生成评估报告，你可以继续回看完整问答记录。
        </p>
        {hasUnsentDraft && (
          <p className="modal-draft-warning">
            输入框中还有未发送的草稿内容，直接结束不会将这段草稿计入评估。
          </p>
        )}
      </Modal>
    </>
  );
}
