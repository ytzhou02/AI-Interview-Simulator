import {
  ChevronDownIcon,
  ChevronUpIcon,
  DownloadIcon,
  RetryIcon,
} from './Icons';
import { useState } from 'react';
import {
  ROLE_PRESETS,
  formatDateTime,
  formatDuration,
  getDifficultyLabel,
} from '../data/presets';
import type {
  InterviewRecord,
  InterviewReport,
  ReportScores,
} from '../types/interview';
import { RichText } from './RichText';

interface ReportScreenProps {
  record: InterviewRecord;
  reportError: string | null;
  isRetryingReport: boolean;
  fromHistory?: boolean;
  onRetryReport?: () => void;
  onPracticeAgain: () => void;
  onBackToHistory?: () => void;
}

const SCORE_DIMENSIONS: Array<{
  key: keyof ReportScores;
  label: string;
}> = [
  { key: 'technical', label: '技术正确性' },
  { key: 'depth', label: '知识深度' },
  { key: 'logic', label: '逻辑严谨性' },
  { key: 'job_match', label: '岗位匹配度' },
  { key: 'communication', label: '表达沟通能力' },
];

function isValidReport(
  report: InterviewReport | null | undefined,
): report is InterviewReport {
  return Boolean(
    report &&
      report.scores &&
      typeof report.scores.technical === 'number' &&
      typeof report.scores.depth === 'number' &&
      typeof report.scores.logic === 'number' &&
      typeof report.scores.job_match === 'number' &&
      typeof report.scores.communication === 'number',
  );
}

function buildMarkdownReport(record: InterviewRecord): string {
  const role = ROLE_PRESETS[record.config.role];
  const diff = getDifficultyLabel(record.config.difficulty);
  const lines: string[] = [
    `# ${role.name} · 模拟面试评估报告`,
    '',
    `- 时间：${formatDateTime(record.endedAt)}`,
    `- 难度：${diff}`,
    `- 用时：${formatDuration(record.durationSeconds)}`,
    `- 作答轮次：${record.answerCount} 轮`,
  ];

  if (isValidReport(record.report)) {
    const report = record.report;
    const highlights = Array.isArray(report.highlights) ? report.highlights : [];
    const weaknesses = Array.isArray(report.weaknesses) ? report.weaknesses : [];
    const suggestions = Array.isArray(report.suggestions) ? report.suggestions : [];

    if (report.isDemoReport) {
      lines.push('- 说明：示例报告（演示模式），不代表真实模型评估');
    }
    lines.push('', `## 综合评分：${report.overallScore} / 100`, '');

    lines.push('## 五维评分', '');
    for (const dim of SCORE_DIMENSIONS) {
      lines.push(`- ${dim.label}：${report.scores[dim.key]} / 100`);
    }
    lines.push('');

    if (highlights.length > 0) {
      lines.push('## 亮点分析', '');
      for (const item of highlights) {
        lines.push(`- ${item}`);
      }
      lines.push('');
    }

    if (weaknesses.length > 0) {
      lines.push('## 不足分析', '');
      for (const item of weaknesses) {
        lines.push(`- ${item}`);
      }
      lines.push('');
    }

    if (suggestions.length > 0) {
      lines.push('## 具体改进建议', '');
      for (const item of suggestions) {
        lines.push(`- ${item}`);
      }
      lines.push('');
    }
  }

  lines.push('## 本场问答回顾', '');
  for (const m of record.messages) {
    if (m.sender === 'interviewer') {
      const tag = m.isFollowUp
        ? `第 ${m.mainQuestionIndex} 题 · 追问`
        : `第 ${m.mainQuestionIndex} 题`;
      lines.push(`**面试官（${tag}）**：${m.text}`, '');
    } else {
      lines.push(`**你的回答**：${m.text}`, '');
    }
  }

  return lines.join('\n');
}

export function ReportScreen({
  record,
  reportError,
  isRetryingReport,
  fromHistory = false,
  onRetryReport,
  onPracticeAgain,
  onBackToHistory,
}: ReportScreenProps) {
  const report = isValidReport(record.report) ? record.report : null;
  const [showTranscript, setShowTranscript] = useState(!report);
  const role = ROLE_PRESETS[record.config.role];
  const diffLabel = getDifficultyLabel(record.config.difficulty);

  const highlights =
    report && Array.isArray(report.highlights) ? report.highlights : [];
  const weaknesses =
    report && Array.isArray(report.weaknesses) ? report.weaknesses : [];
  const suggestions =
    report && Array.isArray(report.suggestions) ? report.suggestions : [];

  const headlineTitle =
    suggestions[0] ||
    weaknesses[0] ||
    '本次评估已完成，请结合下方五维评分与问答回顾继续复盘。';
  const headlineBasis =
    weaknesses[0] && weaknesses[0] !== headlineTitle ? weaknesses[0] : '';

  const handleDownloadReport = () => {
    const content = buildMarkdownReport(record);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `面试伴-${role.shortName}-${formatDateTime(record.endedAt).replace(/[: ]/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <article className="report-shell animate-in">
      <header className="report-top-meta">
        <div className="report-role-heading">{role.name} · 评估报告</div>
        <div className="report-meta-details tabular-nums">
          {diffLabel}难度 · 用时 {formatDuration(record.durationSeconds)} · 共回答{' '}
          {record.answerCount} 轮 · {formatDateTime(record.endedAt)}
        </div>
      </header>

      {/* 报告缺失 / 获取失败：诚实提示并提供重试，绝不用示例分数补齐 */}
      {!report ? (
        <section className="report-error-panel" role="alert">
          <h1 className="report-error-title">暂时未能获取评估报告</h1>
          <p className="report-error-desc">
            {reportError || '后端未返回评估报告数据。为避免误导，此处不会填充示例分数。'}
          </p>
          <div className="report-error-actions">
            {onRetryReport && (
              <button
                type="button"
                className="btn-primary"
                onClick={onRetryReport}
                disabled={isRetryingReport}
              >
                <RetryIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{isRetryingReport ? '正在重新获取…' : '重新获取报告'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              onClick={onPracticeAgain}
            >
              再练一次
            </button>
          </div>
        </section>
      ) : (
        <>
          {report.isDemoReport && (
            <div className="demo-report-notice" role="note">
              示例报告，不代表实际表现（当前为演示模式输出）
            </div>
          )}

          {/* 第一层结论 + 第二层五维成绩单（桌面双列，手机先读建议再看维度） */}
          <section className="report-hero-grid" aria-label="核心结论与维度评分">
            <div>
              <div className="report-score-row">
                <span className="report-score-label">综合评估</span>
                <span className="report-score-num tabular-nums">
                  {report.overallScore}
                </span>
                <span className="report-score-max tabular-nums">/ 100</span>
              </div>

              <div className="report-headline-card">
                <div className="report-headline-eyebrow">最值得优先改进</div>
                <h1 className="report-headline-title">{headlineTitle}</h1>
                {headlineBasis && (
                  <p className="report-headline-body">{headlineBasis}</p>
                )}
              </div>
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
                      <span className="dimension-score tabular-nums">
                        {score}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 亮点分析 */}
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

          {/* 不足分析 */}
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

          {/* 具体改进建议 */}
          {suggestions.length > 0 && (
            <section className="report-section">
              <h2 className="section-eyebrow">具体改进建议</h2>
              <div className="improvement-list">
                {suggestions.map((item, idx) => (
                  <div key={idx} className="improvement-item">
                    <span className="improvement-ref">建议 {idx + 1}</span>
                    <p className="improvement-text">{item}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* 本场问答回顾 */}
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

        {showTranscript && (
          <div className="transcript-list">
            {record.messages.map((msg) =>
              msg.sender === 'interviewer' ? (
                <div key={msg.id} className="msg-interviewer-past">
                  <div className="msg-meta-row tabular-nums">
                    <span>第 {msg.mainQuestionIndex} 题</span>
                    {msg.isFollowUp && (
                      <span className="followup-badge-past">追问</span>
                    )}
                  </div>
                  <div className="msg-interviewer-past-text">
                    <RichText text={msg.text} />
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="msg-candidate">
                  <span className="msg-candidate-label">你的回答</span>
                  <div className="msg-candidate-body">
                    <RichText text={msg.text} />
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </section>

      {/* 底部行动区：唯一主按钮「再练一次」，其余为次要操作 */}
      <footer className="report-footer-actions">
        <button type="button" className="btn-primary" onClick={onPracticeAgain}>
          再练一次
        </button>

        <button
          type="button"
          className="btn-text"
          onClick={() => {
            setShowTranscript(true);
            document
              .getElementById('transcript-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          回看问答
        </button>

        <button
          type="button"
          className="btn-text"
          onClick={handleDownloadReport}
        >
          <DownloadIcon size={15} strokeWidth={1.7} aria-hidden="true" />
          <span>保存报告</span>
        </button>

        {fromHistory && onBackToHistory && (
          <button
            type="button"
            className="btn-text"
            onClick={onBackToHistory}
          >
            返回记录列表
          </button>
        )}
      </footer>
    </article>
  );
}
