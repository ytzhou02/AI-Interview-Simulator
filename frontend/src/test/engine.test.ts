import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  demoFinishSession,
  demoStartSession,
  demoSubmitAnswer,
} from '../api/demoEngine';
import {
  checkBackendHealth,
  finishInterview,
  normalizeBackendReport,
  startInterview,
  submitAnswer,
} from '../api/interviewApi';
import { estimateMinutes, ROLE_PRESETS } from '../data/presets';
import { computeOverallScore, isValidReport } from '../utils/report';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('演示引擎与接口契约单元测试', () => {
  it('双岗位配置与预计时长计算正确且内容存在实质差异', () => {
    const javaSample = ROLE_PRESETS.java_backend.samplesByDifficulty.intermediate[0].question;
    const webSample = ROLE_PRESETS.web_frontend.samplesByDifficulty.intermediate[0].question;

    expect(javaSample).toContain('订单');
    expect(webSample).toContain('白屏');
    expect(javaSample).not.toEqual(webSample);
    expect(estimateMinutes('intermediate', 4)).toBe(12);
    expect(estimateMinutes('challenge', 5)).toBe(20);
  });

  it('同一慢查询题，回答“加索引”与“加缓存”分别触发不同追问并引用真实原话', async () => {
    const s1 = await demoStartSession({
      role: 'java_backend',
      difficulty: 'intermediate',
      questionCount: 3,
    });
    expect(s1.mainQuestionIndex).toBe(1);

    const fuIndex = await demoSubmitAnswer(
      s1.sessionId,
      '我先查了慢查询日志，然后给订单表加了联合索引来减少全表扫描。',
    );
    expect(fuIndex.isFollowUp).toBe(true);
    expect(fuIndex.mainQuestionIndex).toBe(1);
    expect(fuIndex.reply).toContain('联合索引');
    expect(fuIndex.quotedExcerpt).toContain('联合索引');

    const s2 = await demoStartSession({
      role: 'java_backend',
      difficulty: 'intermediate',
      questionCount: 3,
    });
    const fuCache = await demoSubmitAnswer(
      s2.sessionId,
      '我会引入 Redis 缓存来抗住列表查询流量。',
    );
    expect(fuCache.isFollowUp).toBe(true);
    expect(fuCache.reply).toContain('缓存');
    expect(fuCache.quotedExcerpt).toContain('Redis');
  });

  it('追问完成后进入第 2 题，且演示报告符合五维 8 字段并标记 isDemoReport = true', async () => {
    const started = await demoStartSession({
      role: 'web_frontend',
      difficulty: 'intermediate',
      questionCount: 3,
    });
    const r1 = await demoSubmitAnswer(
      started.sessionId,
      '我会先打开 Chrome DevTools 的 Performance 和 Network 瀑布图排查。',
    );
    expect(r1.isFollowUp).toBe(true);
    expect(r1.mainQuestionIndex).toBe(1);

    const r2 = await demoSubmitAnswer(
      started.sessionId,
      '我会看 Main 线程长任务和脚本解析耗时。',
    );
    expect(r2.isFollowUp).toBe(false);
    expect(r2.mainQuestionIndex).toBe(2);

    const report = await demoFinishSession(
      started.sessionId,
      [
        {
          id: 'q1',
          sender: 'interviewer',
          text: started.question,
          mainQuestionIndex: 1,
          timestamp: Date.now(),
        },
        {
          id: 'a1',
          sender: 'candidate',
          text: '我会先打开 Chrome DevTools 的 Performance 和 Network 瀑布图排查。',
          mainQuestionIndex: 1,
          timestamp: Date.now(),
        },
      ],
      { role: 'web_frontend', difficulty: 'intermediate', questionCount: 3 },
    );

    expect(report.isDemoReport).toBe(true);
    expect(Object.keys(report.scores)).toEqual([
      'technical',
      'depth',
      'logic',
      'job_match',
      'communication',
    ]);
    expect(report.highlights.length).toBeGreaterThan(0);
    expect(report.weaknesses.length).toBeGreaterThan(0);
    expect(report.suggestions.length).toBeGreaterThan(0);
  });

  it('异常注入：超时发送与报告失败正确抛错而不吞错或伪造分数', async () => {
    await expect(
      submitAnswer(
        { sessionId: 'demo_x', answer: '测试回答' },
        {
          mode: 'demo',
          baseUrl: 'http://127.0.0.1:8000',
          faults: {
            timeoutNextAnswer: true,
            failNextReport: false,
            denyVoicePermission: false,
          },
        },
      ),
    ).rejects.toThrow(/超时/);

    await expect(
      finishInterview(
        {
          sessionId: 'demo_x',
          messages: [],
          config: {
            role: 'java_backend',
            difficulty: 'intermediate',
            questionCount: 4,
          },
        },
        {
          mode: 'demo',
          baseUrl: 'http://127.0.0.1:8000',
          faults: {
            timeoutNextAnswer: false,
            failNextReport: true,
            denyVoicePermission: false,
          },
        },
      ),
    ).rejects.toThrow(/未能生成/);
  });

  it('API 模式按 docs/接口约定.md 请求后端路径、传 message 并解包 {code, msg, data}', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            session_id: 'sid-101',
            role: 'java_backend',
            opening_question: '请介绍一下 HashMap 在并发场景下的问题。',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: 'ConcurrentHashMap 在 JDK 8 中是如何实现并发安全的？',
            turn_count: 1,
            should_finish: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: '感谢作答，本次模拟面试已结束。',
            turn_count: 3,
            should_finish: true,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            scores: {
              technical: 85,
              depth: 72,
              logic: 80,
              job_match: 78,
              communication: 82,
            },
            highlights: ['回答有项目支撑', '能主动讲到边界条件'],
            weaknesses: ['对并发安全的理解较浅', '缺少定量验证手段'],
            suggestions: [
              '复习 ConcurrentHashMap 分段锁原理',
              '准备 EXPLAIN 执行计划分析步骤',
            ],
          },
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const apiOptions = {
      mode: 'api' as const,
      baseUrl: 'http://127.0.0.1:8000/',
    };

    const started = await startInterview(
      { role: 'java_backend', difficulty: 'basic', questionCount: 3 },
      apiOptions,
    );
    expect(started.sessionId).toBe('sid-101');
    expect(started.question).toContain('HashMap');
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://127.0.0.1:8000/api/interviews',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          role: 'java_backend',
          difficulty: 'basic',
          questionCount: 3,
        }),
      }),
    );

    const turn1 = await submitAnswer(
      {
        sessionId: 'sid-101',
        answer: '并发写会丢数据，可用 ConcurrentHashMap。',
        totalQuestions: started.totalQuestions,
      },
      apiOptions,
    );
    expect(turn1.shouldFinish).toBe(false);
    expect(turn1.turnCount).toBe(1);
    expect(turn1.isFollowUp).toBe(true);
    expect(turn1.mainQuestionIndex).toBe(1);
    expect(turn1.totalQuestions).toBe(3);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://127.0.0.1:8000/api/interviews/sid-101/messages',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          message: '并发写会丢数据，可用 ConcurrentHashMap。',
        }),
      }),
    );

    const turnFinal = await submitAnswer(
      { sessionId: 'sid-101', answer: '使用 CAS 加 synchronized 锁住桶头节点。' },
      apiOptions,
    );
    expect(turnFinal.shouldFinish).toBe(true);
    expect(turnFinal.turnCount).toBe(3);
    expect(turnFinal.isFollowUp).toBe(false);
    expect(turnFinal.mainQuestionIndex).toBe(1);

    const report = await finishInterview(
      {
        sessionId: 'sid-101',
        messages: [],
        config: { role: 'java_backend', difficulty: 'basic', questionCount: 3 },
      },
      apiOptions,
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      'http://127.0.0.1:8000/api/interviews/sid-101/report',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({}),
      }),
    );
    expect(report.scores).toEqual({
      technical: 85,
      depth: 72,
      logic: 80,
      job_match: 78,
      communication: 82,
    });
    expect(report.overallScore).toBe(79);
    expect(report.highlights).toHaveLength(2);
    expect(report.weaknesses).toHaveLength(2);
    expect(report.suggestions).toHaveLength(2);
    expect(report.isDemoReport).toBe(false);
  });

  it('API 模式单题深挖映射：追问轮次 isFollowUp 为 true 且 mainQuestionIndex 固定为 1，结束或无有效轮次为 false', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: '能具体说说你为什么选择联合索引而不是单列索引吗？',
            turn_count: 1,
            should_finish: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: '如果查询条件包含范围查询，索引列顺序该如何权衡？',
            turn_count: 2,
            should_finish: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: '本次面试已完成，正在生成评估报告。',
            turn_count: 3,
            should_finish: true,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: '请先说明你的排查思路。',
            turn_count: 0,
            should_finish: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          msg: 'ok',
          data: {
            reply: '请补充你的验证指标。',
            should_finish: false,
          },
        }),
      });

    vi.stubGlobal('fetch', fetchMock);
    const apiOptions = {
      mode: 'api' as const,
      baseUrl: 'http://127.0.0.1:8000',
    };

    const followUp1 = await submitAnswer(
      { sessionId: 'sid-fu', answer: '先加联合索引', totalQuestions: 3 },
      apiOptions,
    );
    expect(followUp1.isFollowUp).toBe(true);
    expect(followUp1.mainQuestionIndex).toBe(1);
    expect(followUp1.questionId).toBe('q-2');

    const followUp2 = await submitAnswer(
      { sessionId: 'sid-fu', answer: '遵循最左前缀原则', totalQuestions: 3 },
      apiOptions,
    );
    expect(followUp2.isFollowUp).toBe(true);
    expect(followUp2.mainQuestionIndex).toBe(1);
    expect(followUp2.questionId).toBe('q-3');

    const finished = await submitAnswer(
      { sessionId: 'sid-fu', answer: '范围列放等值列后面', totalQuestions: 3 },
      apiOptions,
    );
    expect(finished.shouldFinish).toBe(true);
    expect(finished.isFollowUp).toBe(false);
    expect(finished.mainQuestionIndex).toBe(1);

    const turnZero = await submitAnswer(
      { sessionId: 'sid-fu', answer: '边界测试 turn_count=0', totalQuestions: 3 },
      apiOptions,
    );
    expect(turnZero.isFollowUp).toBe(false);
    expect(turnZero.mainQuestionIndex).toBe(1);

    const missingTurn = await submitAnswer(
      { sessionId: 'sid-fu', answer: '边界测试缺少 turn_count', totalQuestions: 3 },
      apiOptions,
    );
    expect(missingTurn.isFollowUp).toBe(false);
    expect(missingTurn.mainQuestionIndex).toBe(1);
  });

  it('业务码 code !== 0 与缺失五维评分均应明确报错', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        code: 400,
        msg: 'message 不能为空',
        data: null,
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      submitAnswer(
        { sessionId: 'sid-101', answer: '测试' },
        { mode: 'api', baseUrl: 'http://127.0.0.1:8000' },
      ),
    ).rejects.toThrow('message 不能为空');

    expect(() =>
      normalizeBackendReport('sid-101', {
        scores: { technical: 80, depth: 75 },
        highlights: [],
        weaknesses: [],
        suggestions: [],
      }),
    ).toThrow(/五维评分/);
  });

  it('checkBackendHealth 正确访问 GET /api/health 并解包状态', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        code: 0,
        msg: 'ok',
        data: { status: 'ok' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await checkBackendHealth('http://127.0.0.1:8000/');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/health',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(res).toEqual({
      ok: true,
      status: 'ok',
      url: 'http://127.0.0.1:8000/api/health',
    });
  });

  it('五维综合分计算与报告结构校验行为一致', () => {
    expect(
      computeOverallScore({
        technical: 85,
        depth: 72,
        logic: 80,
        job_match: 78,
        communication: 82,
      }),
    ).toBe(79);
    expect(isValidReport(null)).toBe(false);
    expect(
      isValidReport({
        sessionId: 's1',
        scores: {
          technical: 80,
          depth: 80,
          logic: 80,
          job_match: 80,
          communication: Number.NaN,
        },
        overallScore: 80,
        highlights: [],
        weaknesses: [],
        suggestions: [],
        isDemoReport: false,
        generatedAt: Date.now(),
      }),
    ).toBe(false);
  });
});
