import { HelpIcon } from './Icons';
import type { AppMode, TopTab } from '../types/interview';

interface TopNavProps {
  activeTab: TopTab;
  onSelectTab: (tab: TopTab) => void;
  mode: AppMode;
  onOpenHelp: () => void;
  onOpenModeSettings: () => void;
}

export function TopNav({
  activeTab,
  onSelectTab,
  mode,
  onOpenHelp,
  onOpenModeSettings,
}: TopNavProps) {
  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <button
          type="button"
          className="brand-link"
          onClick={() => onSelectTab('interview')}
          aria-label="面试伴首页"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M4 5.5C4 4.67157 4.67157 4 5.5 4H14.5C15.3284 4 16 4.67157 16 5.5V12C16 12.8284 15.3284 13.5 14.5 13.5H8.6L5.3 16.2C4.78 16.62 4 16.25 4 15.58V5.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M7.5 8.75H12.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="brand-text">面试伴</span>
        </button>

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

        <div className="nav-actions">
          <button
            type="button"
            className="nav-util-btn"
            onClick={onOpenHelp}
            aria-label="使用说明"
          >
            <HelpIcon size={16} strokeWidth={1.6} aria-hidden="true" />
            <span className="nav-help-label">说明</span>
          </button>

          <button
            type="button"
            className="mode-indicator"
            onClick={onOpenModeSettings}
            aria-label={`当前运行模式：${mode === 'demo' ? '演示模式' : '后端联调'}，点击设置`}
          >
            <span
              className={`mode-dot ${mode === 'api' ? 'is-api' : ''}`}
              aria-hidden="true"
            />
            <span>{mode === 'demo' ? '演示模式' : '后端模式'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
