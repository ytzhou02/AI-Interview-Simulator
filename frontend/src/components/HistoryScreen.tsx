import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ROLE_PRESETS,
  formatDateTime,
} from '../data/presets';
import type { InterviewRecord } from '../types/interview';
import {
  HistoryReportPane,
  type HistoryReviewSection,
} from './HistoryReportPane';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';
import { OverlayScrollbar } from './OverlayScrollbar';

const MOBILE_QUERY = '(max-width: 860px)';

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(MOBILE_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

/** 桌面左栏紧凑日期格式：MM-DD HH:mm */
function formatCompactDate(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface HistoryScreenProps {
  records: InterviewRecord[];
  onGoPractice: () => void;
  resetSignal: number;
}

/**
 * 面试记录页：
 * - 桌面端采用「左记录目录 + 右报告查阅区」双栏档案视图，切场次无需反复进退；
 * - 手机端采用列表 → 吸顶返回栏详情页，随时顶部秒退并恢复原列表滚动位置。
 */
export function HistoryScreen({
  records,
  onGoPractice,
  resetSignal,
}: HistoryScreenProps) {
  const isMobile = useIsMobile();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeSection, setActiveSection] =
    useState<HistoryReviewSection>('evaluation');

  const sidebarScrollRef = useRef<HTMLDivElement | null>(null);
  const sidebarContentRef = useRef<HTMLDivElement | null>(null);
  const mobileListScrollRef = useRef<HTMLDivElement | null>(null);
  const savedMobileScrollTopRef = useRef(0);

  const prevResetSignalRef = useRef(resetSignal);
  useEffect(() => {
    if (prevResetSignalRef.current === resetSignal) return;
    prevResetSignalRef.current = resetSignal;
    setSelectedId(null);
    setActiveSection('evaluation');
  }, [resetSignal]);

  const explicitRecord = selectedId
    ? records.find((r) => r.id === selectedId) ?? null
    : null;
  const activeRecord =
    records.length === 0
      ? null
      : isMobile
        ? explicitRecord
        : explicitRecord ?? records[0];

  // 手机端从详情返回列表时恢复原滚动位置
  useLayoutEffect(() => {
    if (isMobile && !activeRecord && mobileListScrollRef.current) {
      mobileListScrollRef.current.scrollTop = savedMobileScrollTopRef.current;
    }
  }, [isMobile, activeRecord]);

  // 手机端详情态支持 Esc 快捷返回记录列表
  useEffect(() => {
    if (!isMobile || !activeRecord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobile, activeRecord]);

  if (records.length === 0) {
    return (
      <section className="history-shell animate-in">
        <header className="history-header">
          <h1 className="history-title">面试记录</h1>
          <p className="history-storage-note">
            记录保存在当前浏览器的本地存储（localStorage）中，刷新页面不会消失；清除浏览器站点数据或更换设备后不会同步。
          </p>
        </header>

        <div className="history-empty">
          <p className="history-empty-text">
            还没有完成的面试记录。完成一场模拟面试后，评估报告与完整问答会按时间顺序保存在这里。
          </p>
          <button type="button" className="btn-primary" onClick={onGoPractice}>
            去练习
          </button>
        </div>
      </section>
    );
  }

  const handleOpenMobileRecord = (id: string) => {
    if (mobileListScrollRef.current) {
      savedMobileScrollTopRef.current = mobileListScrollRef.current.scrollTop;
    }
    setActiveSection('evaluation');
    setSelectedId(id);
  };

  if (isMobile) {
    if (activeRecord) {
      return (
        <section className="history-mobile-detail-shell">
          <HistoryReportPane
            record={activeRecord}
            activeSection={activeSection}
            onChangeSection={setActiveSection}
            leading={
              <button
                type="button"
                className="history-bar-btn is-back"
                onClick={() => setSelectedId(null)}
              >
                <ChevronLeftIcon size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>返回记录</span>
              </button>
            }
          />
        </section>
      );
    }

    return (
      <div ref={mobileListScrollRef} className="history-mobile-list-scroll">
        <section className="history-shell animate-in">
          <header className="history-header">
            <h1 className="history-title">面试记录</h1>
            <p className="history-storage-note">
              记录保存在当前浏览器的本地存储（localStorage）中，刷新页面不会消失；清除浏览器站点数据或更换设备后不会同步。
            </p>
          </header>

          <div className="history-list" role="list">
            {records.map((rec) => {
              const role = ROLE_PRESETS[rec.config.role];
              return (
                <button
                  key={rec.id}
                  type="button"
                  role="listitem"
                  className="history-row"
                  onClick={() => handleOpenMobileRecord(rec.id)}
                >
                  <span className="history-row-main">
                    <span className="history-row-title">{role.name}</span>
                    <span className="history-row-meta tabular-nums">
                      {formatDateTime(rec.endedAt)}
                    </span>
                  </span>

                  <span className="history-row-right">
                    {rec.report ? (
                      <span className="history-score tabular-nums">
                        {rec.report.overallScore}
                      </span>
                    ) : (
                      <span className="history-score-missing">未获取报告</span>
                    )}
                    <ChevronRightIcon
                      size={16}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="split-shell history-split-shell">
      <aside
        className="left-rail history-split-left"
        aria-label="历史面试记录目录"
      >
        <div className="history-sidebar-header">
          <div className="history-sidebar-header-inner">
            <div className="history-sidebar-title-row">
              <h1 className="history-sidebar-title">面试记录</h1>
              <span className="history-sidebar-count tabular-nums">
                {records.length} 场
              </span>
            </div>
          </div>
        </div>

        <div className="history-sidebar-list-wrap">
          <div ref={sidebarScrollRef} className="history-sidebar-scroll">
            <div
              ref={sidebarContentRef}
              className="history-sidebar-list"
              role="list"
            >
              {records.map((rec) => {
                const role = ROLE_PRESETS[rec.config.role];
                const isSelected = activeRecord?.id === rec.id;

                return (
                  <button
                    key={rec.id}
                    type="button"
                    role="listitem"
                    className={`history-row is-sidebar-row${
                      isSelected ? ' is-selected' : ''
                    }`}
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => setSelectedId(rec.id)}
                  >
                    <span className="history-sidebar-row-top">
                      <span className="history-sidebar-row-role">
                        {role.name}
                      </span>
                      {rec.report ? (
                        <span className="history-sidebar-row-score tabular-nums">
                          {rec.report.overallScore}
                        </span>
                      ) : (
                        <span className="history-sidebar-row-missing">
                          未获取
                        </span>
                      )}
                    </span>

                    <span className="history-sidebar-row-meta tabular-nums">
                      {formatCompactDate(rec.endedAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <OverlayScrollbar
            targetRef={sidebarScrollRef}
            contentRef={sidebarContentRef}
            syncKey={records.length}
            compact
          />
        </div>
      </aside>

      <section className="history-split-right" aria-label="面试报告详情">
        {activeRecord && (
          <HistoryReportPane
            record={activeRecord}
            activeSection={activeSection}
            onChangeSection={setActiveSection}
          />
        )}
      </section>
    </div>
  );
}
