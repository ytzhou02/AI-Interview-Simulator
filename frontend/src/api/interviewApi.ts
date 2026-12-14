import type {
  AnswerResponse,
  AppMode,
  DimensionScore,
  FaultSimulation,
  ImprovementItem,
  InterviewConfig,
  InterviewMessage,
  InterviewReport,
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

const REQUEST_TIMEOUT_MS = 20000;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
        const errJson = (await res.json()) as { message?: string; detail?: string };
        if (errJson.message || errJson.detail) {
          detail = errJson.message || errJson.detail || detail;
        }
      } catch {
        // 忽略非 JSON 错误体
      }
      throw new Error(detail);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('请求超时，服务器暂未在规定时间内响应。');
    }
    if (err instanceof TypeError) {
      throw new Error('无法连接到后端服务，请检查服务地址或网络连接。');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

function cleanBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

/**
 * 忠实解析后端报告字段；缺失字段绝不用示例分数补齐。
 */
function normalizeBackendReport(
  sessionId: string,
  raw: Record<string, unknown>,
): InterviewReport {
  const overall =
    typeof raw.overallScore === 'number'
      ? raw.overallScore
      : typeof raw.overall_score === 'number'
        ? raw.overall_score
        : typeof raw.score === 'number'
          ? raw.score
          : null;

  const rawDims = Array.isArray(raw.dimensions)
    ? raw.dimensions
    : Array.isArray(raw.scores)
      ? raw.scores
      : [];

  const dimensions: DimensionScore[] = rawDims
    .map((item, idx): DimensionScore | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const label =
        typeof obj.label === 'string'
          ? obj.label
          : typeof obj.name === 'string'
            ? obj.name
            : null;
      const score = typeof obj.score === 'number' ? obj.score : null;
      if (!label || score === null) return null;
      return {
        key: typeof obj.key === 'string' ? obj.key : `dim-${idx}`,
        label,
        score,
        maxScore: typeof obj.maxScore === 'number' ? obj.maxScore : 100,
        note: typeof obj.note === 'string' ? obj.note : undefined,
      };
    })
    .filter((d): d is DimensionScore => d !== null);

  if (overall === null && dimensions.length === 0) {
    throw new Error('后端返回的报告缺少评分数据，无法展示完整评估。');
  }

  const computedOverall =
    overall !== null
      ? overall
      : Math.round(
          dimensions.reduce((s, d) => s + d.score, 0) / Math.max(1, dimensions.length),
        );

  const rawStrengths = Array.isArray(raw.strengths)
    ? raw.strengths.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : [];

  const rawImps = Array.isArray(raw.improvements)
    ? raw.improvements
    : Array.isArray(raw.suggestions)
      ? raw.suggestions
      : [];

  const improvements: ImprovementItem[] = rawImps
    .map((item, idx): ImprovementItem | null => {
      if (typeof item === 'string' && item.trim()) {
        return {
          id: `b-imp-${idx}`,
          title: item.trim(),
          practice: '',
        };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const title =
          typeof obj.title === 'string'
            ? obj.title
            : typeof obj.suggestion === 'string'
              ? obj.suggestion
              : '';
        const practice =
          typeof obj.practice === 'string'
            ? obj.practice
            : typeof obj.action === 'string'
              ? obj.action
              : '';
        if (!title && !practice) return null;
        return {
          id: `b-imp-${idx}`,
          title: title || practice,
          evidence: typeof obj.evidence === 'string' ? obj.evidence : undefined,
          quote: typeof obj.quote === 'string' ? obj.quote : undefined,
          questionRef:
            typeof obj.questionRef === 'string'
              ? obj.questionRef
              : typeof obj.question_ref === 'string'
                ? obj.question_ref
                : undefined,
          practice,
        };
      }
      return null;
    })
    .filter((x): x is ImprovementItem => x !== null);

  const summaryText =
    typeof raw.summary === 'string'
      ? raw.summary
      : typeof raw.comment === 'string'
        ? raw.comment
        : '';

  const headlineAdvice =
    typeof raw.headlineAdvice === 'string'
      ? raw.headlineAdvice
      : typeof raw.headline_advice === 'string'
        ? raw.headline_advice
        : improvements[0]?.title || summaryText || '后端暂未返回具体改进结论，请结合下方问答回顾复盘。';

  const headlineBasis =
    typeof raw.headlineBasis === 'string'
      ? raw.headlineBasis
      : typeof raw.headline_basis === 'string'
        ? raw.headline_basis
        : improvements[0]?.evidence || summaryText || '';

  const headlineNextStep =
    typeof raw.headlineNextStep === 'string'
      ? raw.headlineNextStep
      : typeof raw.headline_next_step === 'string'
        ? raw.headline_next_step
        : improvements[0]?.practice || '';

  return {
    sessionId,
    overallScore: computedOverall,
    headlineAdvice,
    headlineBasis,
    headlineNextStep,
    dimensions,
    strengths: rawStrengths,
    improvements,
    rawSummary: summaryText || undefined,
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
  const raw = await postJson<Record<string, unknown>>(`${base}/start`, {
    role: config.role,
    difficulty: config.difficulty,
    questionCount: config.questionCount,
    question_count: config.questionCount,
  });

  const sessionId = String(raw.sessionId ?? raw.session_id ?? `api_${Date.now()}`);
  const question = String(raw.question ?? raw.reply ?? raw.message ?? '').trim();
  if (!question) {
    throw new Error('后端未返回开场题目，请检查 /start 接口返回格式。');
  }

  return {
    sessionId,
    questionId: String(raw.questionId ?? raw.question_id ?? 'q-1'),
    question,
    mainQuestionIndex: Number(raw.mainQuestionIndex ?? raw.main_question_index ?? 1),
    totalQuestions: Number(raw.totalQuestions ?? raw.total_questions ?? config.questionCount),
    summary: typeof raw.summary === 'string' ? raw.summary : undefined,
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

  const base = cleanBaseUrl(options.baseUrl);
  const raw = await postJson<Record<string, unknown>>(`${base}/answer`, {
    sessionId: params.sessionId,
    session_id: params.sessionId,
    questionId: params.questionId,
    question_id: params.questionId,
    answer: params.answer,
  });

  const shouldFinish = Boolean(raw.shouldFinish ?? raw.should_finish ?? raw.finished ?? false);
  const reply = String(raw.reply ?? raw.question ?? raw.message ?? '').trim();

  if (!shouldFinish && !reply) {
    throw new Error('后端未返回下一轮提问内容，请稍后重试。');
  }

  return {
    questionId:
      typeof raw.questionId === 'string'
        ? raw.questionId
        : typeof raw.question_id === 'string'
          ? raw.question_id
          : undefined,
    reply: reply || undefined,
    isFollowUp: Boolean(raw.isFollowUp ?? raw.is_follow_up ?? false),
    mainQuestionIndex: Number(raw.mainQuestionIndex ?? raw.main_question_index ?? 1),
    totalQuestions: Number(raw.totalQuestions ?? raw.total_questions ?? 4),
    quotedExcerpt:
      typeof raw.quotedExcerpt === 'string'
        ? raw.quotedExcerpt
        : typeof raw.quoted_excerpt === 'string'
          ? raw.quoted_excerpt
          : undefined,
    summary: typeof raw.summary === 'string' ? raw.summary : undefined,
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
    throw new Error('评估报告暂时未能生成，服务器返回为空。请重新获取报告，本场问答已完整保留。');
  }

  if (options.mode === 'demo') {
    return demoFinishSession(params.sessionId, params.messages, params.config);
  }

  const base = cleanBaseUrl(options.baseUrl);
  const raw = await postJson<Record<string, unknown>>(`${base}/finish`, {
    sessionId: params.sessionId,
    session_id: params.sessionId,
  });

  const payload =
    raw.report && typeof raw.report === 'object'
      ? (raw.report as Record<string, unknown>)
      : raw;

  return normalizeBackendReport(params.sessionId, payload);
}
