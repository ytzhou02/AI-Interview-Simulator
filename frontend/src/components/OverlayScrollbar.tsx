import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

interface OverlayScrollbarProps {
  /** 实际产生滚动的容器 ref（支持普通 div 与 textarea） */
  targetRef: RefObject<HTMLElement | null>;
  /** 可选内部内容容器 ref（内容高度变化时同步滑块长度） */
  contentRef?: RefObject<HTMLElement | null>;
  /** 当外部内容变更不会触发目标尺寸变化时（如 textarea 满高后继续输入），传入变更信号触发重算 */
  syncKey?: string | number;
  /** 紧凑模式（用于多行输入框内部） */
  compact?: boolean;
  /** 滑块上下留白（px） */
  insetY?: number;
  className?: string;
}

const SCROLL_ACTIVE_MS = 700;

/**
 * 悬浮覆盖式自定义滚动条：
 * - 隐藏浏览器原生滚动条轨道，保留 100% 原生滚轮/触控板惯性滚动；
 * - 默认为细圆角微透明条，鼠标移入或拖拽时平滑变宽并加深颜色；
 * - 位置与高度直接写 DOM style，确保高频滚动零 React 重渲染。
 */
export function OverlayScrollbar({
  targetRef,
  contentRef,
  syncKey,
  compact = false,
  insetY = 4,
  className = '',
}: OverlayScrollbarProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);

  const [hasOverflow, setHasOverflow] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const hasOverflowRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const thumbMetricsRef = useRef({
    thumbHeight: 0,
    maxThumbTop: 0,
    maxScrollTop: 0,
  });
  const dragStateRef = useRef<{
    pointerId: number;
    startY: number;
    startScrollTop: number;
  } | null>(null);

  const syncGeometry = useCallback(() => {
    const target = targetRef.current;
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!target) return;

    const clientHeight = target.clientHeight;
    const scrollHeight = target.scrollHeight;
    const overflow = scrollHeight > clientHeight + 1;

    if (overflow !== hasOverflowRef.current) {
      hasOverflowRef.current = overflow;
      setHasOverflow(overflow);
    }

    if (!overflow || !rail || !thumb) {
      thumbMetricsRef.current = {
        thumbHeight: 0,
        maxThumbTop: 0,
        maxScrollTop: 0,
      };
      return;
    }

    const railHeight = rail.clientHeight;
    const trackHeight = Math.max(0, railHeight - insetY * 2);
    if (trackHeight <= 0) return;

    const minThumb = compact
      ? Math.min(28, Math.max(20, Math.floor(trackHeight * 0.22)))
      : Math.min(40, Math.max(28, Math.floor(trackHeight * 0.16)));
    const ratio = clientHeight / scrollHeight;
    const thumbHeight = Math.max(
      minThumb,
      Math.min(trackHeight, Math.round(trackHeight * ratio)),
    );
    const maxScrollTop = Math.max(1, scrollHeight - clientHeight);
    const maxThumbTop = Math.max(0, trackHeight - thumbHeight);
    const clampedTop = Math.min(Math.max(target.scrollTop, 0), maxScrollTop);
    const thumbTop = insetY + (clampedTop / maxScrollTop) * maxThumbTop;

    thumbMetricsRef.current = { thumbHeight, maxThumbTop, maxScrollTop };
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.transform = `translate3d(0, ${thumbTop}px, 0)`;
  }, [compact, insetY, targetRef]);

  const scheduleSync = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      syncGeometry();
    });
  }, [syncGeometry]);

  // 监听滚动与尺寸变化
  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    const handleScroll = () => {
      scheduleSync();
      railRef.current?.classList.add('is-scrolling');
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = window.setTimeout(() => {
        scrollTimerRef.current = null;
        railRef.current?.classList.remove('is-scrolling');
      }, SCROLL_ACTIVE_MS);
    };

    target.addEventListener('scroll', handleScroll, { passive: true });
    syncGeometry();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleSync);
      resizeObserver.observe(target);
      if (contentRef?.current) {
        resizeObserver.observe(contentRef.current);
      }
    }

    window.addEventListener('resize', scheduleSync);

    return () => {
      target.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', scheduleSync);
      resizeObserver?.disconnect();
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [contentRef, scheduleSync, syncGeometry, targetRef]);

  // 内容信号变化时（如 textarea 输入文本）立即在下一帧重算滚动条几何
  useEffect(() => {
    scheduleSync();
  }, [scheduleSync, syncKey]);

  // hasOverflow 从 false 切到 true 时确保渲染出的滑块立刻同步位置与长度
  useEffect(() => {
    if (hasOverflow) {
      syncGeometry();
    }
  }, [hasOverflow, syncGeometry]);

  const handleThumbPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = targetRef.current;
    if (!target || e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    dragStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startScrollTop: target.scrollTop,
    };
    setIsDragging(true);
  };

  const handleThumbPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const target = targetRef.current;
    if (!drag || !target || drag.pointerId !== e.pointerId) return;

    e.preventDefault();
    const { maxThumbTop, maxScrollTop } = thumbMetricsRef.current;
    if (maxThumbTop <= 0) return;

    const deltaY = e.clientY - drag.startY;
    target.scrollTop = drag.startScrollTop + (deltaY / maxThumbTop) * maxScrollTop;
    syncGeometry();
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setIsDragging(false);
  };

  const handleRailPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = targetRef.current;
    const rail = railRef.current;
    if (!target || !rail || e.button !== 0 || e.target === thumbRef.current) {
      return;
    }

    e.preventDefault();
    syncGeometry();
    const { thumbHeight, maxThumbTop, maxScrollTop } = thumbMetricsRef.current;
    if (maxThumbTop <= 0) return;

    const railRect = rail.getBoundingClientRect();
    const clickOffset = e.clientY - railRect.top - insetY - thumbHeight / 2;
    const clamped = Math.min(Math.max(clickOffset, 0), maxThumbTop);
    target.scrollTop = (clamped / maxThumbTop) * maxScrollTop;
  };

  return (
    <div
      ref={railRef}
      className={`overlay-scrollbar${compact ? ' is-compact' : ''}${
        hasOverflow ? ' is-visible' : ''
      }${isDragging ? ' is-dragging' : ''}${className ? ` ${className}` : ''}`}
      onPointerDown={handleRailPointerDown}
      aria-hidden="true"
    >
      <div
        ref={thumbRef}
        className="overlay-scrollbar-thumb"
        onPointerDown={handleThumbPointerDown}
        onPointerMove={handleThumbPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      />
    </div>
  );
}
