import { useEffect, useState, type ReactNode } from 'react';
import { formatDuration } from '../data/presets';
import type { TopTab } from '../types/interview';
import { BrandMarkIcon } from './BrandAvatar';
import { HelpIcon } from './Icons';

export function SessionTimer({ startedAt }: { startedAt: number }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    startedAt > 0 ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0,
  );

  useEffect(() => {
    if (startedAt <= 0) return;
    const sync = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    };
    sync();
    const id = window.setInterval(sync, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const formatted = formatDuration(elapsedSeconds);
  return (
    <span className="timer-display tabular-nums" aria-label={`已用时 ${formatted}`}>
      {formatted}
    </span>
  );
}

interface TopNavProps {
  activeTab: TopTab;
  onSelectTab: (tab: TopTab) => void;
  onOpenHelp?: () => void;
  hideNavTabs?: boolean;
  actions?: ReactNode;
}

export function TopNav({
  activeTab,
  onSelectTab,
  onOpenHelp,
  hideNavTabs = false,
  actions,
}: TopNavProps) {
  const brandContent = (
    <>
      <span className="brand-mark" aria-hidden="true">
        <BrandMarkIcon size={20} />
      </span>
      <span className="brand-text">面试伴</span>
    </>
  );

  const hasRightContent = actions !== undefined || Boolean(onOpenHelp);

  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        {hideNavTabs ? (
          <div className="brand-link is-static" aria-label="面试伴">
            {brandContent}
          </div>
        ) : (
          <button
            type="button"
            className="brand-link"
            onClick={() => onSelectTab('interview')}
            aria-label="面试伴首页"
          >
            {brandContent}
          </button>
        )}

        {!hideNavTabs && (
          <nav className="nav-tabs" aria-label="主导航">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'interview' ? 'is-active' : ''}`}
              onClick={() => onSelectTab('interview')}
              aria-current={activeTab === 'interview' ? 'page' : undefined}
            >
              模拟面试
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'history' ? 'is-active' : ''}`}
              onClick={() => onSelectTab('history')}
              aria-current={activeTab === 'history' ? 'page' : undefined}
            >
              面试记录
            </button>
          </nav>
        )}

        {hasRightContent && (
          <div className="nav-actions">
            {actions ?? (
              <button
                type="button"
                className="nav-util-btn"
                onClick={onOpenHelp}
                aria-label="使用说明"
              >
                <HelpIcon size={16} strokeWidth={1.6} aria-hidden="true" />
                <span className="nav-help-label">说明</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
