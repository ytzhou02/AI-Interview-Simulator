import { CloseIcon } from './Icons';
import { useEffect, useState } from 'react';
import { checkBackendHealth } from '../api/interviewApi';
import type { AppMode, FaultSimulation } from '../types/interview';

interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
}

export function HelpDialog({ open, onClose }: HelpDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel animate-in" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="help-modal-title" className="modal-title">
            使用说明
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="关闭说明"
            onClick={onClose}
          >
            <CloseIcon size={18} strokeWidth={1.7} />
          </button>
        </div>

        <div className="modal-body">
          <p>
            <strong>1. 选择岗位与配置</strong>：支持 Java 后端开发与 Web 前端开发，可调整难度与主问题数。
          </p>
          <p>
            <strong>2. 文字与语音交替作答</strong>：按 Enter 发送，Shift + Enter 换行，中文输入法选词不会误提交。点击「语音输入」后，识别文字会先填入输入框，修改专业术语后由你确认发送。
          </p>
          <p>
            <strong>3. 追问与评估报告</strong>：面试官会针对你的回答发起追问，追问不占用主问题题量。结束后可查看五维评估、具体改进建议并导出 Markdown 报告。
          </p>
          <p>
            <strong>4. 数据与模式</strong>：顶部右侧可查看当前是本地「演示模式」还是已连接团队后端。演示模式下的评分与示例建议仅用于流程体验。
          </p>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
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
    const targetUrl = draftUrl.trim() || 'http://127.0.0.1:8000';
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mode-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel animate-in" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="mode-modal-title" className="modal-title">
            运行模式与联调设置
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="关闭设置"
            onClick={onClose}
          >
            <CloseIcon size={18} strokeWidth={1.7} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field-group">
            <span className="field-label">数据源模式</span>
            <div className="option-strip" role="radiogroup" aria-label="数据源模式">
              <button
                type="button"
                role="radio"
                aria-checked={draftMode === 'demo'}
                className={`option-item ${draftMode === 'demo' ? 'is-selected' : ''}`}
                onClick={() => setDraftMode('demo')}
              >
                演示模式（本地）
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={draftMode === 'api'}
                className={`option-item ${draftMode === 'api' ? 'is-selected' : ''}`}
                onClick={() => setDraftMode('api')}
              >
                后端模式（联调）
              </button>
            </div>
          </div>

          <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            {draftMode === 'demo'
              ? '使用本地演示引擎驱动多轮追问与示例报告，不依赖外部模型，报告页会明确标出「示例报告」。'
              : '直连后端 /api/interviews、/messages、/report（统一解包 {code, msg, data}，单次超时 60 秒），完整展示真实提问、追问与五维评估。'}
          </p>

          {draftMode === 'api' && (
            <div className="field-group">
              <label htmlFor="api-base-url" className="field-label">
                后端服务地址
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  id="api-base-url"
                  type="url"
                  className="field-input"
                  style={{ flex: 1 }}
                  value={draftUrl}
                  onChange={(e) => {
                    setDraftUrl(e.target.value);
                    setHealthFeedback(null);
                  }}
                  placeholder="http://127.0.0.1:8000"
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCheckHealth}
                  disabled={isCheckingHealth}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {isCheckingHealth ? '检测中…' : '检测连通'}
                </button>
              </div>
              {healthFeedback && (
                <p
                  role="status"
                  style={{
                    marginTop: 6,
                    fontSize: 13,
                    color: healthFeedback.ok
                      ? 'var(--ink-primary)'
                      : 'var(--accent-terracotta)',
                  }}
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
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onSave(draftMode, draftUrl.trim() || 'http://127.0.0.1:8000', draftFaults);
              onClose();
            }}
          >
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
}
