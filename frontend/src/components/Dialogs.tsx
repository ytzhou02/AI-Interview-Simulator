import { useEffect, useState } from 'react';
import { checkBackendHealth } from '../api/interviewApi';
import type { AppMode, FaultSimulation } from '../types/interview';
import { DEFAULT_API_BASE_URL } from '../utils/storage';
import { ChevronRightIcon } from './Icons';
import { Modal } from './Modal';
import { OptionStrip, type OptionStripItem } from './OptionStrip';

const MODE_OPTIONS: readonly OptionStripItem<AppMode>[] = [
  { value: 'demo', label: '演示模式（本地）' },
  { value: 'api', label: '后端模式（联调）' },
];

interface HelpDialogProps {
  open: boolean;
  mode: AppMode;
  onOpenModeSettings: () => void;
  onClose: () => void;
}

export function HelpDialog({
  open,
  mode,
  onOpenModeSettings,
  onClose,
}: HelpDialogProps) {
  return (
    <Modal
      open={open}
      title="使用说明"
      titleId="help-modal-title"
      closeLabel="关闭说明"
      onClose={onClose}
      actions={
        <button type="button" className="btn-primary" onClick={onClose}>
          知道了
        </button>
      }
    >
      <p>
        <strong>1. 选择岗位与配置</strong>：支持 Java 后端开发与 Web 前端开发，可调整难度与问答轮数。
      </p>
      <p>
        <strong>2. 文字与语音交替作答</strong>：按 Enter 发送，Shift + Enter 换行，中文输入法选词不会误提交。点击「语音输入」后，识别文字会先填入输入框，修改专业术语后由你确认发送。
      </p>
      <p>
        <strong>3. 追问与评估报告</strong>：面试官会围绕开场题针对你的回答连续追问，追问计入本场问答轮数。结束后可查看五维评估、具体改进建议并导出 Markdown 报告。
      </p>
      <p>
        <strong>4. 记录保存与导出</strong>：面试结束后，评估报告与完整问答会自动保存在本机浏览器的「面试记录」中，可随时回看或导出 Markdown 报告。
      </p>

      <div className="help-dev-entry">
        <div className="help-dev-meta">
          <span className="help-dev-label">开发与联调设置</span>
          <span className="help-dev-status">
            当前：{mode === 'demo' ? '本地演示模式' : '后端服务'}
          </span>
        </div>
        <button
          type="button"
          className="help-dev-trigger"
          onClick={() => {
            onClose();
            onOpenModeSettings();
          }}
        >
          <span>配置与自检</span>
          <ChevronRightIcon size={14} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
    </Modal>
  );
}

interface ModeDialogProps {
  open: boolean;
  mode: AppMode;
  apiBaseUrl: string;
  faults: FaultSimulation;
  onSave: (nextMode: AppMode, nextBaseUrl: string, nextFaults: FaultSimulation) => void;
  onClose: () => void;
}

export function ModeDialog({
  open,
  mode,
  apiBaseUrl,
  faults,
  onSave,
  onClose,
}: ModeDialogProps) {
  const [draftMode, setDraftMode] = useState<AppMode>(mode);
  const [draftUrl, setDraftUrl] = useState(apiBaseUrl);
  const [draftFaults, setDraftFaults] = useState<FaultSimulation>(faults);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [healthFeedback, setHealthFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setDraftMode(mode);
      setDraftUrl(apiBaseUrl);
      setDraftFaults(faults);
      setHealthFeedback(null);
      setIsCheckingHealth(false);
    }
  }, [open, mode, apiBaseUrl, faults]);

  const handleCheckHealth = async () => {
    if (isCheckingHealth) return;
    const targetUrl = draftUrl.trim() || DEFAULT_API_BASE_URL;
    setIsCheckingHealth(true);
    setHealthFeedback(null);
    try {
      const result = await checkBackendHealth(targetUrl);
      setHealthFeedback({
        ok: result.ok,
        text: result.ok
          ? `连接正常：${result.url} 返回 status = ${result.status}`
          : `接口已响应，但状态异常：status = ${result.status}`,
      });
    } catch (err) {
      setHealthFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '后端健康检查失败。',
      });
    } finally {
      setIsCheckingHealth(false);
    }
  };

  return (
    <Modal
      open={open}
      title="运行模式与联调设置"
      titleId="mode-modal-title"
      closeLabel="关闭设置"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onSave(draftMode, draftUrl.trim() || DEFAULT_API_BASE_URL, draftFaults);
              onClose();
            }}
          >
            保存设置
          </button>
        </>
      }
    >
      <div className="field-group">
        <span className="field-label">数据源模式</span>
        <OptionStrip
          ariaLabel="数据源模式"
          options={MODE_OPTIONS}
          value={draftMode}
          onChange={setDraftMode}
        />
      </div>

      <p className="mode-dialog-desc">
        {draftMode === 'demo'
          ? '使用本地演示引擎驱动多轮追问与示例报告，不依赖外部模型，报告页会明确标出「示例报告」。'
          : '直连后端 /api/interviews、/messages、/report（统一解包 {code, msg, data}，单次超时 60 秒），完整展示真实提问、追问与五维评估。'}
      </p>

      {draftMode === 'api' && (
        <div className="field-group">
          <label htmlFor="api-base-url" className="field-label">
            后端服务地址
          </label>
          <div className="api-url-row">
            <input
              id="api-base-url"
              type="url"
              className="field-input api-url-input"
              value={draftUrl}
              onChange={(e) => {
                setDraftUrl(e.target.value);
                setHealthFeedback(null);
              }}
              placeholder={DEFAULT_API_BASE_URL}
            />
            <button
              type="button"
              className="btn-secondary api-health-btn"
              onClick={handleCheckHealth}
              disabled={isCheckingHealth}
            >
              {isCheckingHealth ? '检测中…' : '检测连通'}
            </button>
          </div>
          {healthFeedback && (
            <p
              role="status"
              className={`health-feedback${healthFeedback.ok ? '' : ' is-error'}`}
            >
              {healthFeedback.ok ? '✓ ' : '✕ '}
              {healthFeedback.text}
            </p>
          )}
        </div>
      )}

      <details className="qa-details">
        <summary>异常状态自检开关（测试用）</summary>
        <div className="qa-details-body">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={draftFaults.timeoutNextAnswer}
              onChange={(e) =>
                setDraftFaults((f) => ({
                  ...f,
                  timeoutNextAnswer: e.target.checked,
                }))
              }
            />
            <span>模拟下一次发送超时（验证原回答保留与重试）</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={draftFaults.failNextReport}
              onChange={(e) =>
                setDraftFaults((f) => ({
                  ...f,
                  failNextReport: e.target.checked,
                }))
              }
            />
            <span>模拟下一次报告获取失败（验证不补齐示例分数）</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={draftFaults.denyVoicePermission}
              onChange={(e) =>
                setDraftFaults((f) => ({
                  ...f,
                  denyVoicePermission: e.target.checked,
                }))
              }
            />
            <span>模拟麦克风授权被拒（验证降级回打字）</span>
          </label>
        </div>
      </details>
    </Modal>
  );
}
