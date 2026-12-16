import { useEffect, useRef, type ReactNode } from 'react';
import type { InterviewRecord } from '../types/interview';
import { downloadMarkdownReport } from '../utils/report';
import { DownloadIcon } from './Icons';
import { OptionStrip, type OptionStripItem } from './OptionStrip';
import { OverlayScrollbar } from './OverlayScrollbar';
import {
  ReportEvaluationBody,
  ReportHeaderMeta,
  ReportTranscriptList,
} from './ReportContent';

export type HistoryReviewSection = 'evaluation' | 'transcript';

const REVIEW_SECTION_OPTIONS: readonly OptionStripItem<HistoryReviewSection>[] =
  [
    { value: 'evaluation', label: '评估报告' },
    { value: 'transcript', label: '问答回顾' },
  ];

interface HistoryReportPaneProps {
  record: InterviewRecord;
  activeSection: HistoryReviewSection;
  onChangeSection: (section: HistoryReviewSection) => void;
  leading?: ReactNode;
}

/**
 * 历史记录专用的报告查阅工作区：
 * - 顶部固定工具栏：评估报告与问答回顾一键切换、保存报告与场次导航；
 * - 底部不放置「再练一次」等收尾行动区，不强迫滑到底部操作。
 */
export function HistoryReportPane({
  record,
  activeSection,
  onChangeSection,
  leading,
}: HistoryReportPaneProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [record.id, activeSection]);

  return (
    <div className="history-review-pane">
      <div className="history-review-bar">
        <div className="history-review-bar-left">{leading}</div>

        <div className="history-review-bar-center">
          <OptionStrip
            options={REVIEW_SECTION_OPTIONS}
            value={activeSection}
            onChange={onChangeSection}
            ariaLabel="回看内容切换"
            className="history-segment-strip"
            itemClassName="history-segment-item"
          />
        </div>

        <div className="history-review-bar-right">
          <button
            type="button"
            className="history-bar-btn"
            onClick={() => downloadMarkdownReport(record)}
            aria-label="保存报告"
          >
            <DownloadIcon size={15} strokeWidth={1.7} aria-hidden="true" />
            <span className="history-bar-btn-label">保存报告</span>
          </button>
        </div>
      </div>

      <div className="history-review-stage">
        <div ref={scrollRef} className="history-review-scroll">
          <article
            ref={contentRef}
            key={`${record.id}:${activeSection}`}
            className="history-review-body animate-in"
          >
            <ReportHeaderMeta
              record={record}
              subtitle={activeSection === 'transcript' ? '问答回顾' : '评估报告'}
            />

            {activeSection === 'evaluation' ? (
              <ReportEvaluationBody
                record={record}
                reportError={null}
                isRetryingReport={false}
              />
            ) : (
              <section
                className="history-transcript-section"
                aria-label="本场问答回顾"
              >
                <div className="history-transcript-meta tabular-nums">
                  共 {record.messages.length} 条记录 · {record.answerCount} 轮回答
                </div>
                <ReportTranscriptList
                  messages={record.messages}
                  className="transcript-list is-standalone"
                />
              </section>
            )}
          </article>
        </div>

        <OverlayScrollbar
          targetRef={scrollRef}
          contentRef={contentRef}
          syncKey={`${record.id}:${activeSection}`}
        />
      </div>
    </div>
  );
}
