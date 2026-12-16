import { BrandAvatar } from './BrandAvatar';
import { CheckIcon } from './Icons';
import { OptionStrip } from './OptionStrip';
import { TypewriterText } from './TypewriterText';
import {
  DIFFICULTY_OPTIONS,
  QUESTION_COUNT_OPTIONS,
  ROLE_LIST,
  ROLE_PRESETS,
  estimateMinutes,
  getDifficultyLabel,
} from '../data/presets';
import { useSampleTypewriter } from '../hooks/useTypewriter';
import type { InterviewConfig } from '../types/interview';

const QUESTION_COUNT_ITEMS = QUESTION_COUNT_OPTIONS.map((count) => ({
  value: count,
  label: `${count} 题`,
}));

interface SamplePreviewProps {
  roleShortName: string;
  diffLabel: string;
  question: string;
  hint: string;
  isStarting: boolean;
  shouldAnimate: boolean;
}

function SamplePreview({
  roleShortName,
  diffLabel,
  question,
  hint,
  isStarting,
  shouldAnimate,
}: SamplePreviewProps) {
  const {
    typedQuestion,
    untypedQuestion,
    typedHint,
    untypedHint,
    phase,
    isTyping,
    cursorLine,
  } = useSampleTypewriter(question, hint, shouldAnimate);

  const isQuestionCursorBlinking =
    phase === 'idle_start' || phase === 'pause_between';
  const isCursorFinishing = phase === 'done';

  return (
    <div className="prep-reference-inner animate-in">
      <div className="prep-reference-head">
        <span className="sample-label">
          <BrandAvatar
            state={isTyping || isStarting ? 'running' : 'settled'}
            size={18}
          />
          <span>
            示例问题 · {roleShortName}（{diffLabel}）
          </span>
        </span>
      </div>
      <div className={`sample-block ${isTyping ? 'is-typing' : ''}`}>
        <p className="sample-question">
          <TypewriterText
            typed={typedQuestion}
            untyped={untypedQuestion}
            showCursor={cursorLine === 'question'}
            variant="question"
            isBlinking={isQuestionCursorBlinking}
            isFinishing={isCursorFinishing}
          />
        </p>
        <p className="sample-hint">
          <TypewriterText
            typed={typedHint}
            untyped={untypedHint}
            showCursor={cursorLine === 'hint'}
            variant="hint"
            isFinishing={isCursorFinishing}
          />
        </p>
      </div>
    </div>
  );
}

interface PrepScreenProps {
  config: InterviewConfig;
  onChangeConfig: (next: InterviewConfig) => void;
  onStart: () => void;
  isStarting: boolean;
  startError: string | null;
  shouldAnimateSample: boolean;
  sampleIndex: number;
}

export function PrepScreen({
  config,
  onChangeConfig,
  onStart,
  isStarting,
  startError,
  shouldAnimateSample,
  sampleIndex,
}: PrepScreenProps) {
  const rolePreset = ROLE_PRESETS[config.role];
  const samples = rolePreset.samplesByDifficulty[config.difficulty];
  const normalizedSampleIndex =
    samples.length > 0 ? sampleIndex % samples.length : 0;
  const sample = samples[normalizedSampleIndex] ?? samples[0];
  const diffLabel = getDifficultyLabel(config.difficulty);
  const mins = estimateMinutes(config.difficulty, config.questionCount);

  return (
    <>
      <section className="prep-shell" aria-label="面试准备与配置">
        <header className="prep-header">
          <h1 className="prep-title">准备一场模拟面试</h1>
        </header>

        {/* 主路径第一步：选择目标岗位 */}
        <div className="prep-section">
          <div className="setting-label" id="role-group-label">
            目标岗位
          </div>
          <div
            className="role-grid"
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
                  className={`role-card ${selected ? 'is-selected' : ''}`}
                  onClick={() => onChangeConfig({ ...config, role: role.code })}
                >
                  <span className="role-card-name">{role.name}</span>
                  <span className="role-check" aria-hidden="true">
                    <CheckIcon size={16} strokeWidth={2.2} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 次级微调：分段控件 + 题数旁就地时长反馈 */}
        <div className="prep-controls-row">
          <div className="prep-control-group">
            <div className="prep-control-head">
              <span className="setting-label" id="difficulty-group-label">
                难度
              </span>
            </div>
            <OptionStrip
              ariaLabelledBy="difficulty-group-label"
              options={DIFFICULTY_OPTIONS}
              value={config.difficulty}
              onChange={(difficulty) => onChangeConfig({ ...config, difficulty })}
            />
          </div>

          <div className="prep-control-group">
            <div className="prep-control-head">
              <span className="setting-label" id="count-group-label">
                主问题数
              </span>
              <span
                key={`${config.difficulty}-${config.questionCount}`}
                className="prep-duration-feedback tabular-nums"
                aria-live="polite"
              >
                约 {mins} 分钟
              </span>
            </div>
            <OptionStrip
              ariaLabelledBy="count-group-label"
              options={QUESTION_COUNT_ITEMS}
              value={config.questionCount}
              onChange={(questionCount) =>
                onChangeConfig({ ...config, questionCount })
              }
              itemClassName="tabular-nums"
            />
          </div>
        </div>

        {/* 固定位置的本场配置确认与开始主操作栏（桌面端） */}
        <div className="prep-launch-panel is-desktop-only">
          <div className="prep-confirm-meta">
            <span className="prep-confirm-eyebrow">本场配置</span>
            <strong className="prep-confirm-summary tabular-nums">
              {diffLabel}难度 · {config.questionCount} 道主问题 · 约 {mins} 分钟
            </strong>
          </div>
          <button
            type="button"
            className="btn-primary prep-start-btn"
            onClick={onStart}
            disabled={isStarting}
          >
            {isStarting ? '正在准备首题…' : '开始面试'}
          </button>
        </div>

        {startError && (
          <div className="prep-error" role="alert">
            {startError}
          </div>
        )}

        {/* 动态题型预览置于主按钮下方，换岗或调难度不会造成按钮跳动 */}
        <section
          className="prep-reference-section"
          aria-label="示例问题"
        >
          <span className="sr-only" aria-live="polite">
            示例问题 · {rolePreset.shortName}（{diffLabel}）：{sample.question}
          </span>
          <SamplePreview
            key={`${config.role}-${config.difficulty}-${normalizedSampleIndex}`}
            roleShortName={rolePreset.shortName}
            diffLabel={diffLabel}
            question={sample.question}
            hint={sample.hint}
            isStarting={isStarting}
            shouldAnimate={shouldAnimateSample}
          />
        </section>
      </section>

      {/* 手机端底部确认栏：拇指舒适触达，适配底部安全区 */}
      <div className="mobile-prep-bar">
        <div className="mobile-prep-summary tabular-nums">
          <strong className="mobile-prep-params">
            {diffLabel} · {config.questionCount} 题 · 约 {mins} 分钟
          </strong>
          <span>{rolePreset.shortName}</span>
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
