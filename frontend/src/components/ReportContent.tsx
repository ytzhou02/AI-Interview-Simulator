import {
  ROLE_PRESETS,
  formatDateTime,
  formatDuration,
  getDifficultyLabel,
} from '../data/presets';
import type { InterviewMessage, InterviewRecord } from '../types/interview';
import { isValidReport, SCORE_DIMENSIONS } from '../utils/report';
import { RetryIcon } from './Icons';
import { MessageItem } from './MessageItem';

interface ReportHeaderMetaProps {
  record: InterviewRecord;
  subtitle?: string;
}

export function ReportHeaderMeta({
  record,
  subtitle = '评估报告',
}: ReportHeaderMetaProps) {
  const role = ROLE_PRESETS[record.config.role];
  const diffLabel = getDifficultyLabel(record.config.difficulty);

  return (
    <header className="report-top-meta">
      <div className="report-role-heading">
        {role.name} · {subtitle}
      </div>
      <div className="report-meta-details tabular-nums">
        {diffLabel}难度 · 用时 {formatDuration(record.durationSeconds)} · 共回答{' '}
        {record.answerCount} 轮 · {formatDateTime(record.endedAt)}
      </div>
    </header>
  );
}

interface ReportEvaluationBodyProps {
  record: InterviewRecord;
  reportError?: string | null;
  isRetryingReport?: boolean;
  onRetryReport?: () => void;
}

export function ReportEvaluationBody({
  record,
  reportError = null,
  isRetryingReport = false,
  onRetryReport,
}: ReportEvaluationBodyProps) {
  const report = isValidReport(record.report) ? record.report : null;

  if (!report) {
    const errorDetail = reportError?.trim();
    return (
      <section className="report-error-panel" role="alert">
        <h1 className="report-error-title">暂时未能获取评估报告</h1>
        {errorDetail && <p className="report-error-desc">{errorDetail}</p>}
        {onRetryReport && (
          <div className="report-error-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={onRetryReport}
              disabled={isRetryingReport}
            >
              <RetryIcon size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{isRetryingReport ? '正在重新获取…' : '重新获取报告'}</span>
            </button>
          </div>
        )}
      </section>
    );
  }

  const highlights = Array.isArray(report.highlights) ? report.highlights : [];
  const weaknesses = Array.isArray(report.weaknesses) ? report.weaknesses : [];
  const suggestions = Array.isArray(report.suggestions) ? report.suggestions : [];

  const headlineTitle =
    suggestions[0] ||
    weaknesses[0] ||
    '本次评估已完成，请结合下方五维评分与问答回顾继续复盘。';
  const remainingSuggestions =
    suggestions.length > 0 ? suggestions.slice(1) : [];

  return (
    <>
      {report.isDemoReport && (
        <div className="demo-report-notice" role="note">
          示例报告，不代表实际表现（当前为演示模式输出）
        </div>
      )}

      {/* 第一层：综合评估 + 五维成绩单（桌面双列，窄容器自动叠放） */}
      <section className="report-hero-grid" aria-label="综合评估与维度评分">
        <div className="report-score-summary">
          <div className="section-eyebrow">综合评估</div>
          <div className="report-score-row">
            <span className="report-score-num tabular-nums">
              {report.overallScore}
            </span>
            <span className="report-score-max tabular-nums">/ 100</span>
          </div>
          <p className="report-score-caption">五维能力均分</p>
        </div>

        <div className="dimension-card">
          <h2 className="section-eyebrow">五维成绩单</h2>
          <div className="dimension-list">
            {SCORE_DIMENSIONS.map((dim) => {
              const score = report.scores[dim.key];
              const pct = Math.max(0, Math.min(100, Math.round(score)));
              return (
                <div key={dim.key} className="dimension-row">
                  <span className="dimension-name">{dim.label}</span>
                  <div className="dimension-track" aria-hidden="true">
                    <div
                      className="dimension-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="dimension-score tabular-nums">{score}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="report-section" aria-label="最值得优先改进">
        <h2 className="section-eyebrow">最值得优先改进</h2>
        <h1 className="report-headline-title">{headlineTitle}</h1>
      </section>

      {highlights.length > 0 && (
        <section className="report-section">
          <h2 className="section-eyebrow">亮点分析</h2>
          <ul className="strength-list">
            {highlights.map((item, idx) => (
              <li key={idx} className="strength-item">
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}

      {weaknesses.length > 0 && (
        <section className="report-section">
          <h2 className="section-eyebrow">不足分析</h2>
          <ul className="strength-list">
            {weaknesses.map((item, idx) => (
              <li key={idx} className="strength-item">
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}

      {remainingSuggestions.length > 0 && (
        <section className="report-section">
          <h2 className="section-eyebrow">其他改进建议</h2>
          <div className="improvement-list">
            {remainingSuggestions.map((item, idx) => (
              <div key={idx} className="improvement-item">
                <span className="improvement-ref">建议 {idx + 1}</span>
                <p className="improvement-text">{item}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

interface ReportTranscriptListProps {
  messages: InterviewMessage[];
  className?: string;
}

export function ReportTranscriptList({
  messages,
  className = 'transcript-list',
}: ReportTranscriptListProps) {
  if (messages.length === 0) {
    return <p className="transcript-empty">本场暂无可回看的问答记录。</p>;
  }

  return (
    <div className={className}>
      {messages.map((msg) => (
        <MessageItem key={msg.id} message={msg} showQuote={false} />
      ))}
    </div>
  );
}
