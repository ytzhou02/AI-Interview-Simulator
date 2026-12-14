import { ChevronRightIcon } from './Icons';
import {
  ROLE_PRESETS,
  formatDateTime,
  formatDuration,
  getDifficultyLabel,
} from '../data/presets';
import type { InterviewRecord } from '../types/interview';

interface HistoryScreenProps {
  records: InterviewRecord[];
  onSelectRecord: (record: InterviewRecord) => void;
  onGoPractice: () => void;
}

export function HistoryScreen({
  records,
  onSelectRecord,
  onGoPractice,
}: HistoryScreenProps) {
  return (
    <section className="history-shell animate-in">
      <header className="history-header">
        <h1 className="history-title">面试记录</h1>
        <p className="history-storage-note">
          记录保存在当前浏览器的本地存储（localStorage）中，刷新页面不会消失；清除浏览器站点数据或更换设备后不会同步。
        </p>
      </header>

      {records.length === 0 ? (
        <div className="history-empty">
          <p className="history-empty-text">
            还没有完成的面试记录。完成一场模拟面试后，评估报告与完整问答会按时间顺序保存在这里。
          </p>
          <button type="button" className="btn-primary" onClick={onGoPractice}>
            去练习
          </button>
        </div>
      ) : (
        <div className="history-list" role="list">
          {records.map((rec) => {
            const role = ROLE_PRESETS[rec.config.role];
            const diff = getDifficultyLabel(rec.config.difficulty);
            return (
              <button
                key={rec.id}
                type="button"
                role="listitem"
                className="history-row"
                onClick={() => onSelectRecord(rec)}
              >
                <span className="history-row-main">
                  <span className="history-row-title">
                    <span>{role.name}</span>
                    {rec.report?.isDemoReport && (
                      <span className="history-demo-tag">示例报告</span>
                    )}
                  </span>
                  <span className="history-row-meta tabular-nums">
                    {diff}难度 · {formatDateTime(rec.endedAt)} · 用时{' '}
                    {formatDuration(rec.durationSeconds)} · {rec.answerCount} 轮回答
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
                  <ChevronRightIcon size={16} strokeWidth={1.7} aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
