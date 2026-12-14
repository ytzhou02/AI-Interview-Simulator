import { CheckIcon } from './Icons';
import {
  DIFFICULTY_OPTIONS,
  QUESTION_COUNT_OPTIONS,
  ROLE_LIST,
  ROLE_PRESETS,
  estimateMinutes,
  getDifficultyLabel,
} from '../data/presets';
import type { InterviewConfig } from '../types/interview';

interface PrepScreenProps {
  config: InterviewConfig;
  onChangeConfig: (next: InterviewConfig) => void;
  onStart: () => void;
  isStarting: boolean;
  startError: string | null;
}

export function PrepScreen({
  config,
  onChangeConfig,
  onStart,
  isStarting,
  startError,
}: PrepScreenProps) {
  const rolePreset = ROLE_PRESETS[config.role];
  const focus = rolePreset.focusByDifficulty[config.difficulty];
  const sample = rolePreset.sampleByDifficulty[config.difficulty];
  const diffLabel = getDifficultyLabel(config.difficulty);
  const mins = estimateMinutes(config.difficulty, config.questionCount);

  return (
    <>
      <div className="split-shell prep-shell">
        <aside className="left-rail" aria-label="面试设置">
          <div className="setting-group">
            <div className="setting-label" id="role-group-label">
              目标岗位
            </div>
            <div
              className="role-menu"
              role="radiogroup"
              aria-labelledby="role-group-label"
            >
              {ROLE_LIST.map((role) => {
                const selected = config.role === role.code;
                return (
                  <button
                    key={role.code}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`role-row ${selected ? 'is-selected' : ''}`}
                    onClick={() => onChangeConfig({ ...config, role: role.code })}
                  >
                    <span className="role-row-text">
                      <span className="role-row-name">{role.name}</span>
                      <span className="role-row-hint">{role.sidebarHint}</span>
                    </span>
                    <span className="role-check" aria-hidden="true">
                      <CheckIcon size={17} strokeWidth={2} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="setting-group">
            <div className="setting-label" id="difficulty-group-label">
              难度
            </div>
            <div
              className="option-strip"
              role="radiogroup"
              aria-labelledby="difficulty-group-label"
            >
              {DIFFICULTY_OPTIONS.map((item) => {
                const selected = config.difficulty === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`option-item ${selected ? 'is-selected' : ''}`}
                    onClick={() =>
                      onChangeConfig({ ...config, difficulty: item.value })
                    }
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="setting-group">
            <div className="setting-label" id="count-group-label">
              主问题数
            </div>
            <div
              className="option-strip"
              role="radiogroup"
              aria-labelledby="count-group-label"
            >
              {QUESTION_COUNT_OPTIONS.map((count) => {
                const selected = config.questionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`option-item tabular-nums ${selected ? 'is-selected' : ''}`}
                    onClick={() =>
                      onChangeConfig({ ...config, questionCount: count })
                    }
                  >
                    {count} 题
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="right-stage" aria-live="polite">
          <div
            key={`${config.role}-${config.difficulty}`}
            className="prep-preview animate-in"
          >
            <h1 className="prep-role-title">{rolePreset.name}</h1>
            <p className="prep-focus">本场侧重：{focus}</p>
            <p className="prep-meta tabular-nums">
              {diffLabel}难度 · {config.questionCount} 道主问题 · 约 {mins} 分钟
            </p>

            <div className="sample-block">
              <div className="sample-label">示例问题</div>
              <p className="sample-question">{sample.question}</p>
              <p className="sample-hint">{sample.hint}</p>
            </div>

            {startError && (
              <div className="prep-error" role="alert">
                {startError}
              </div>
            )}

            <div className="prep-cta-area is-desktop-only">
              <button
                type="button"
                className="btn-primary"
                onClick={onStart}
                disabled={isStarting}
              >
                {isStarting ? '正在准备首题…' : '开始面试'}
              </button>
              <p className="prep-cta-note">
                可以打字，也可以说话，作答过程中随时切换。
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 手机端底部确认栏：拇指舒适触达，适配底部安全区 */}
      <div className="mobile-prep-bar">
        <div className="mobile-prep-summary tabular-nums">
          <span>
            {rolePreset.shortName} · {diffLabel}
          </span>
          <span>
            {config.questionCount} 道主问题 · 约 {mins} 分钟
          </span>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={onStart}
          disabled={isStarting}
        >
          {isStarting ? '正在准备首题…' : '开始面试'}
        </button>
      </div>
    </>
  );
}
