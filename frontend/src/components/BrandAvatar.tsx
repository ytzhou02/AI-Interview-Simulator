import { useEffect, useState, type AnimationEvent } from 'react';

export type BrandAvatarState = 'running' | 'settled';

const BRAND_BUBBLE_PATH =
  'M4 5.5C4 4.67157 4.67157 4 5.5 4H14.5C15.3284 4 16 4.67157 16 5.5V12C16 12.8284 15.3284 13.5 14.5 13.5H8.6L5.3 16.2C4.78 16.62 4 16.25 4 15.58V5.5Z';
const BRAND_BAR_PATH = 'M7.5 8.75H12.5';

export function BrandMarkIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d={BRAND_BUBBLE_PATH}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d={BRAND_BAR_PATH}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface BrandAvatarProps {
  state?: BrandAvatarState;
  size?: number;
  className?: string;
}

/**
 * 赛博面试官虚拟形象（沿用「面试伴」气泡标识）：
 * - running：暖陶土色弹性跳动 + 气泡内三点波浪，用于敲字、思考、生成报告等活跃输出态
 * - settled：安静常驻态，鼠标悬停在图标上时保持原色轻轻上下浮动一次
 */
export function BrandAvatar({
  state = 'settled',
  size = 20,
  className = '',
}: BrandAvatarProps) {
  const [isPeeking, setIsPeeking] = useState(false);

  useEffect(() => {
    if (state === 'running') {
      setIsPeeking(false);
    }
  }, [state]);

  const handleMouseEnter = () => {
    if (state !== 'running' && !isPeeking) {
      setIsPeeking(true);
    }
  };

  const handleSvgAnimationEnd = (e: AnimationEvent<SVGSVGElement>) => {
    if (e.target === e.currentTarget && isPeeking) {
      setIsPeeking(false);
    }
  };

  const showPeek = state !== 'running' && isPeeking;

  return (
    <span
      className={`brand-avatar is-${state}${showPeek ? ' is-peeking' : ''}${
        className ? ` ${className}` : ''
      }`}
      data-avatar-state={state}
      style={{ width: size, height: size }}
      onMouseEnter={handleMouseEnter}
      aria-hidden="true"
    >
      <svg
        className="brand-avatar-svg"
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        onAnimationEnd={handleSvgAnimationEnd}
      >
        <path
          className="brand-avatar-bubble"
          d={BRAND_BUBBLE_PATH}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          className="brand-avatar-bar"
          d={BRAND_BAR_PATH}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <g className="brand-avatar-dots">
          <circle
            className="brand-avatar-dot dot-1"
            cx="7.3"
            cy="8.75"
            r="0.95"
            fill="currentColor"
          />
          <circle
            className="brand-avatar-dot dot-2"
            cx="10"
            cy="8.75"
            r="0.95"
            fill="currentColor"
          />
          <circle
            className="brand-avatar-dot dot-3"
            cx="12.7"
            cy="8.75"
            r="0.95"
            fill="currentColor"
          />
        </g>
      </svg>
    </span>
  );
}
