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

export const SCORE_DIMENSIONS: readonly {
  key: keyof ReportScores;
  label: string;
}[] = [
  { key: 'technical', label: '技术正确性' },
  { key: 'depth', label: '知识深度' },
  { key: 'logic', label: '逻辑严谨性' },
  { key: 'job_match', label: '岗位匹配度' },
  { key: 'communication', label: '表达沟通能力' },
];

export function computeOverallScore(scores: ReportScores): number {
  const sum = SCORE_DIMENSIONS.reduce((acc, dim) => acc + scores[dim.key], 0);
  return Math.round(sum / SCORE_DIMENSIONS.length);
}

export function isValidReport(
  report: InterviewReport | null | undefined,
): report is InterviewReport {
  if (!report?.scores) return false;
  return SCORE_DIMENSIONS.every(
    ({ key }) =>
      typeof report.scores[key] === 'number' &&
      Number.isFinite(report.scores[key]),
  );
}

export function buildMarkdownReport(record: InterviewRecord): string {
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

export function downloadMarkdownReport(record: InterviewRecord): void {
  const role = ROLE_PRESETS[record.config.role];
  const content = buildMarkdownReport(record);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `面试伴-${role.shortName}-${formatDateTime(record.endedAt).replace(/[: ]/g, '-')}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
