import type {
  AnswerResponse,
  AppMode,
  FaultSimulation,
  InterviewConfig,
  InterviewMessage,
  InterviewReport,
  ReportScores,
  StartSessionResponse,
} from '../types/interview';
import {
  demoFinishSession,
  demoStartSession,
  demoSubmitAnswer,
} from './demoEngine';

export interface ApiClientOptions {
  mode: AppMode;
  baseUrl: string;
  faults?: FaultSimulation;
}

const REQUEST_TIMEOUT_MS = 60000;
const HEALTH_TIMEOUT_MS = 10000;

const sessionTotalQuestions = new Map<string, number>();

function unwrapEnvelope<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'code' in payload) {
    const envelope = payload as { code: unknown; msg?: unknown; data?: T };
    if (envelope.code !== 0) {
      const errMsg =
        typeof envelope.msg === 'string' && envelope.msg.trim()
          ? envelope.msg.trim()
          : `接口返回错误（code=${String(envelope.code)}）`;
      throw new Error(errMsg);
    }
    if ('data' in envelope) {
      return envelope.data as T;
    }
  }
  return payload as T;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail = `服务返回异常状态（HTTP ${res.status}）`;
      try {
        const errJson = (await res.json()) as {
          msg?: unknown;
          message?: unknown;
          detail?: unknown;
        };
        if (typeof errJson.msg === 'string' && errJson.msg.trim()) {
          detail = errJson.msg.trim();
        } else if (typeof errJson.message === 'string' && errJson.message.trim()) {
          detail = errJson.message.trim();
        } else if (typeof errJson.detail === 'string' && errJson.detail.trim()) {
          detail = errJson.detail.trim();
        } else if (Array.isArray(errJson.detail) && errJson.detail.length > 0) {
          const first = errJson.detail[0] as { msg?: unknown };
          if (typeof first?.msg === 'string' && first.msg.trim()) {
            detail = first.msg.trim();
          }
        }
      } catch {
        // 忽略非 JSON 错误体
      }
      throw new Error(detail);
    }

    const payload = (await res.json()) as unknown;
    return unwrapEnvelope<T>(payload);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('请求超时，服务器暂未在规定时间内响应。');
    }
    if (err instanceof TypeError) {
      throw new Error('无法连接到后端服务，请检查服务地址或网络连接。');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function cleanBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export interface HealthCheckResult {
  ok: boolean;
  status: string;
  url: string;
}

export async function checkBackendHealth(
  baseUrl: string,
): Promise<HealthCheckResult> {
  const base = cleanBaseUrl(baseUrl);
  const url = `${base}/api/health`;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(
    () => controller.abort(),
    HEALTH_TIMEOUT_MS,
  );

  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(
        `HTTP ${res.status}（请确认后端路由已改为 GET /api/health）`,
      );
    }

    const payload = (await res.json()) as unknown;
    const data = unwrapEnvelope<Record<string, unknown>>(payload);
    const status =
      data && typeof data === 'object' && typeof data.status === 'string'
        ? data.status
        : 'ok';

    return { ok: status === 'ok', status, url };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('健康检查超时（10 秒未响应）。');
    }
    if (err instanceof TypeError) {
      throw new Error(
        '无法连接到后端服务，请检查服务是否启动，以及后端 CORS 是否允许当前前端地址。',
      );
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function readValidScore(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * 严格按 docs/接口约定.md 固定 8 字段解析后端评估报告；
 * 评分字段缺失时报错提示，绝不用示例分数补齐。
 */
export function normalizeBackendReport(
  sessionId: string,
  raw: Record<string, unknown>,
): InterviewReport {
  const rawScores = raw.scores;
  if (!rawScores || typeof rawScores !== 'object' || Array.isArray(rawScores)) {
    throw new Error('后端返回的报告缺少五维评分数据，无法展示完整评估。');
  }

  const scoreMap = rawScores as Record<string, unknown>;
  const technical = readValidScore(scoreMap.technical);
  const depth = readValidScore(scoreMap.depth);
  const logic = readValidScore(scoreMap.logic);
  const job_match = readValidScore(scoreMap.job_match);
  const communication = readValidScore(scoreMap.communication);

  if (
    technical === null ||
    depth === null ||
    logic === null ||
    job_match === null ||
    communication === null
  ) {
    throw new Error('后端返回的报告五维评分不完整，无法展示完整评估。');
  }

  const scores: ReportScores = {
    technical,
    depth,
    logic,
    job_match,
    communication,
  };

  const overallScore = Math.round(
    (technical + depth + logic + job_match + communication) / 5,
  );

  return {
    sessionId,
    scores,
    overallScore,
    highlights: readStringList(raw.highlights),
    weaknesses: readStringList(raw.weaknesses),
    suggestions: readStringList(raw.suggestions),
    isDemoReport: false,
    generatedAt: Date.now(),
  };
}

export async function startInterview(
  config: InterviewConfig,
  options: ApiClientOptions,
): Promise<StartSessionResponse> {
  if (options.mode === 'demo') {
    return demoStartSession(config);
  }

  const base = cleanBaseUrl(options.baseUrl);
  const raw = await postJson<Record<string, unknown>>(`${base}/api/interviews`, {
    role: config.role,
    difficulty: config.difficulty,
    questionCount: config.questionCount,
  });

  const sessionId =
    typeof raw?.session_id === 'string' ? raw.session_id.trim() : '';
  const question =
    typeof raw?.opening_question === 'string' ? raw.opening_question.trim() : '';

  if (!sessionId || !question) {
    throw new Error(
      '后端未返回有效的会话编号或开场题目，请检查 /api/interviews 接口返回格式。',
    );
  }

  sessionTotalQuestions.set(sessionId, config.questionCount);

  return {
    sessionId,
    questionId: 'q-1',
    question,
    mainQuestionIndex: 1,
    totalQuestions: config.questionCount,
  };
}

export async function submitAnswer(
  params: {
    sessionId: string;
    questionId?: string;
    answer: string;
  },
  options: ApiClientOptions,
): Promise<AnswerResponse> {
  if (options.faults?.timeoutNextAnswer) {
    await new Promise((r) => setTimeout(r, 420));
    throw new Error('网络请求超时，你的回答已保留，请重试发送。');
  }

  if (options.mode === 'demo') {
    return demoSubmitAnswer(params.sessionId, params.answer);
  }

  const message = params.answer.trim();
  if (!message) {
    throw new Error('回答内容不能为空，请输入后再发送。');
  }

  const base = cleanBaseUrl(options.baseUrl);
  const raw = await postJson<Record<string, unknown>>(
    `${base}/api/interviews/${encodeURIComponent(params.sessionId)}/messages`,
    {
      message,
    },
  );

  const shouldFinish = Boolean(raw?.should_finish ?? false);
  const reply = typeof raw?.reply === 'string' ? raw.reply.trim() : '';
  const turnCount =
    typeof raw?.turn_count === 'number' && Number.isFinite(raw.turn_count)
      ? raw.turn_count
      : undefined;

  if (!shouldFinish && !reply) {
    throw new Error('后端未返回下一轮提问内容，请稍后重试。');
  }

  const totalQuestions = sessionTotalQuestions.get(params.sessionId) ?? 5;
  const mainQuestionIndex =
    turnCount !== undefined
      ? Math.min(totalQuestions, Math.max(1, turnCount + 1))
      : 1;

  return {
    questionId: turnCount !== undefined ? `q-${turnCount + 1}` : undefined,
    reply: reply || undefined,
    isFollowUp: false,
    mainQuestionIndex,
    totalQuestions,
    turnCount,
    shouldFinish,
  };
}

export async function finishInterview(
  params: {
    sessionId: string;
    messages: InterviewMessage[];
    config: InterviewConfig;
  },
  options: ApiClientOptions,
): Promise<InterviewReport> {
  if (options.faults?.failNextReport) {
    await new Promise((r) => setTimeout(r, 450));
    throw new Error(
      '评估报告暂时未能生成，服务器返回为空。请重新获取报告，本场问答已完整保留。',
    );
  }

  if (options.mode === 'demo') {
    return demoFinishSession(params.sessionId, params.messages, params.config);
  }

  const base = cleanBaseUrl(options.baseUrl);
  const raw = await postJson<Record<string, unknown>>(
    `${base}/api/interviews/${encodeURIComponent(params.sessionId)}/report`,
    {},
  );

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('后端返回的评估报告格式异常，请稍后重试。');
  }

  return normalizeBackendReport(params.sessionId, raw);
}
