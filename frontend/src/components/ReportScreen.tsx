import { useState } from 'react';
import type { InterviewRecord } from '../types/interview';
import { downloadMarkdownReport, isValidReport } from '../utils/report';
import { ChevronDownIcon, ChevronUpIcon, DownloadIcon } from './Icons';
import {
  ReportEvaluationBody,
  ReportHeaderMeta,
  ReportTranscriptList,
} from './ReportContent';

interface ReportScreenProps {
  record: InterviewRecord;
  reportError: string | null;
  isRetryingReport: boolean;
  onRetryReport?: () => void;
  onPracticeAgain: () => void;
}

/**
 * 刚结束面试后的评估报告结算页：
 * 保持居中沉浸阅读节奏，引导读完报告后在文末进行收尾操作。
 */
export function ReportScreen({
  record,
  reportError,
  isRetryingReport,
  onRetryReport,
  onPracticeAgain,
}: ReportScreenProps) {
  const hasValidReport = isValidReport(record.report);
  const [showTranscript, setShowTranscript] = useState(!hasValidReport);

  return (
    <article className="report-shell animate-in">
      <ReportHeaderMeta record={record} />

      <ReportEvaluationBody
        record={record}
        reportError={reportError}
        isRetryingReport={isRetryingReport}
        onRetryReport={onRetryReport}
      />

      <section className="report-section" id="transcript-section">
        <button
          type="button"
          className="transcript-toggle"
          onClick={() => setShowTranscript((v) => !v)}
          aria-expanded={showTranscript}
        >
          <span>本场问答回顾（{record.messages.length} 条记录）</span>
          {showTranscript ? (
            <ChevronUpIcon size={16} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <ChevronDownIcon size={16} strokeWidth={1.8} aria-hidden="true" />
          )}
        </button>

        {showTranscript && <ReportTranscriptList messages={record.messages} />}
      </section>

      <footer className="report-footer-actions">
        <button type="button" className="btn-primary" onClick={onPracticeAgain}>
          返回
        </button>

        <button
          type="button"
          className="btn-text"
          onClick={() => downloadMarkdownReport(record)}
        >
          <DownloadIcon size={15} strokeWidth={1.7} aria-hidden="true" />
          <span>保存报告</span>
        </button>
      </footer>
    </article>
  );
}
