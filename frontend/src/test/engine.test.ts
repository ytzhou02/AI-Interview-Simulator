import { describe, expect, it } from 'vitest';
import {
  demoFinishSession,
  demoStartSession,
  demoSubmitAnswer,
} from '../api/demoEngine';
import { finishInterview, submitAnswer } from '../api/interviewApi';
import { estimateMinutes, ROLE_PRESETS } from '../data/presets';

describe('演示引擎与接口契约单元测试', () => {
  it('双岗位配置与预计时长计算正确且内容存在实质差异', () => {
    const javaSample = ROLE_PRESETS.java_backend.sampleByDifficulty.intermediate.question;
    const webSample = ROLE_PRESETS.web_frontend.sampleByDifficulty.intermediate.question;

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

  it('追问完成后进入第 2 题，且演示报告明确标记 isDemoReport = true', async () => {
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
    expect(report.dimensions).toHaveLength(5);
    expect(report.headlineAdvice.length).toBeGreaterThan(4);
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
});
