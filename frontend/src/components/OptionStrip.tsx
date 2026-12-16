import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react';

export interface OptionStripItem<T extends string | number> {
  value: T;
  label: string;
}

interface OptionStripProps<T extends string | number> {
  options: readonly OptionStripItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  className?: string;
  itemClassName?: string;
}

export function OptionStrip<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabelledBy,
  ariaLabel,
  className,
  itemClassName,
}: OptionStripProps<T>) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const buttonRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const valueRef = useRef<T>(value);
  const prevValueRef = useRef<T>(value);
  const hasPlacedRef = useRef(false);
  const lastGeometryRef = useRef<{ left: number; width: number } | null>(null);

  valueRef.current = value;

  const measureGeometry = useCallback(() => {
    const strip = stripRef.current;
    const activeButton = buttonRefs.current.get(valueRef.current);
    if (!strip || !activeButton) return null;

    const stripRect = strip.getBoundingClientRect();
    const buttonRect = activeButton.getBoundingClientRect();
    // 扣除父容器左边框宽度，保证滑块在 padding box 内像素对齐
    const left = buttonRect.left - stripRect.left - strip.clientLeft;
    const width = buttonRect.width;
    return { left, width };
  }, []);

  const syncIndicator = useCallback(
    (animate: boolean) => {
      const indicator = indicatorRef.current;
      const geom = measureGeometry();
      if (!indicator || !geom) return;

      lastGeometryRef.current = geom;

      if (animate) {
        if (!indicator.classList.contains('is-animated')) {
          indicator.classList.add('is-animated');
          void indicator.offsetWidth;
        }
      } else {
        indicator.classList.remove('is-animated');
      }

      indicator.style.transform = `translate3d(${geom.left}px, 0, 0)`;
      indicator.style.width = `${geom.width}px`;
      indicator.style.opacity = '1';
    },
    [measureGeometry],
  );

  useLayoutEffect(() => {
    const shouldAnimate = hasPlacedRef.current && prevValueRef.current !== value;
    syncIndicator(shouldAnimate);
    hasPlacedRef.current = true;
    prevValueRef.current = value;
  }, [value, options, syncIndicator]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    const syncIfLayoutChanged = () => {
      const geom = measureGeometry();
      if (!geom) return;
      const prev = lastGeometryRef.current;
      if (
        !prev ||
        Math.abs(prev.left - geom.left) > 0.25 ||
        Math.abs(prev.width - geom.width) > 0.25
      ) {
        syncIndicator(false);
      }
    };

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncIfLayoutChanged);
      observer.observe(strip);
    }

    window.addEventListener('resize', syncIfLayoutChanged);

    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) syncIfLayoutChanged();
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', syncIfLayoutChanged);
    };
  }, [measureGeometry, syncIndicator]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % options.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = options.length - 1;
    }
    if (nextIndex === -1) return;

    e.preventDefault();
    const target = options[nextIndex];
    onChange(target.value);
    buttonRefs.current.get(target.value)?.focus();
  };

  const containerClasses = ['option-strip', className].filter(Boolean).join(' ');

  return (
    <div
      ref={stripRef}
      className={containerClasses}
      role="radiogroup"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
    >
      <span ref={indicatorRef} className="option-strip-indicator" aria-hidden="true" />
      {options.map((item, index) => {
        const selected = value === item.value;
        const classes = ['option-item', itemClassName, selected ? 'is-selected' : '']
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={String(item.value)}
            ref={(el) => {
              if (el) {
                buttonRefs.current.set(item.value, el);
              } else {
                buttonRefs.current.delete(item.value);
              }
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={classes}
            onClick={() => onChange(item.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
