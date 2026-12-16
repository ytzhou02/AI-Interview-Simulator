import type { SVGProps } from 'react';

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
}

function createIcon(paths: React.ReactNode) {
  return function Icon({
    size = 16,
    strokeWidth = 1.7,
    ...rest
  }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...rest}
      >
        {paths}
      </svg>
    );
  };
}

export const CheckIcon = createIcon(<polyline points="20 6 9 17 4 12" />);

export const HelpIcon = createIcon(
  <>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M9.4 9.3a2.7 2.7 0 0 1 5.1 1c0 1.8-2.5 2.4-2.5 3.7" />
    <circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none" />
  </>,
);

export const MicIcon = createIcon(
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <line x1="12" y1="18" x2="12" y2="21" />
    <line x1="8.5" y1="21" x2="15.5" y2="21" />
  </>,
);

export const StopSquareIcon = createIcon(
  <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
);

export const SendReturnIcon = createIcon(
  <>
    <polyline points="9 10 4 15 9 20" />
    <path d="M20 4v7a4 4 0 0 1-4 4H4" />
  </>,
);

export const ArrowDownIcon = createIcon(
  <>
    <line x1="12" y1="5" x2="12" y2="19" />
    <polyline points="19 12 12 19 5 12" />
  </>,
);

export const CloseIcon = createIcon(
  <>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </>,
);

export const ChevronDownIcon = createIcon(<polyline points="6 9 12 15 18 9" />);

export const ChevronUpIcon = createIcon(<polyline points="18 15 12 9 6 15" />);

export const ChevronLeftIcon = createIcon(<polyline points="15 18 9 12 15 6" />);

export const ChevronRightIcon = createIcon(<polyline points="9 18 15 12 9 6" />);

export const DownloadIcon = createIcon(
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </>,
);

export const RetryIcon = createIcon(
  <>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <polyline points="3 3 3 8 8 8" />
  </>,
);
