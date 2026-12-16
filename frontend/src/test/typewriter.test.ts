import { describe, expect, it } from 'vitest';
import { DIFFICULTY_OPTIONS, ROLE_LIST } from '../data/presets';
import { computeTypingScale, getTypingDelay } from '../hooks/useTypewriter';

describe('示例问题打字机与题库轮换配置', () => {
  it('句末与句中标点有更自然的停顿，且提示语节奏快于主问题', () => {
    const qCjk = getTypingDelay('用', 1, false);
    const qComma = getTypingDelay('，', 2, false);
    const qPeriod = getTypingDelay('。', 3, false);
    const qAscii = getTypingDelay('3', 4, false);
    const qSpace = getTypingDelay(' ', 5, false);

    expect(qPeriod).toBeGreaterThan(qComma);
    expect(qComma).toBeGreaterThan(qCjk);
    expect(qCjk).toBeGreaterThan(qAscii);
    expect(qSpace).toBeLessThanOrEqual(qAscii);

    const hCjk = getTypingDelay('尽', 1, true);
    const hPeriod = getTypingDelay('。', 3, true);
    expect(hCjk).toBeLessThan(qCjk);
    expect(hPeriod).toBeLessThan(qPeriod);
  });

  it('常规题目保持原速，超长题目自适应压缩打字总时长', () => {
    const shortChars = Array.from('如果让你重做项目里的某个模块，你会怎么改？');
    expect(computeTypingScale(shortChars, 3200)).toBe(1);

    const longChars = Array.from(
      '你刚才提到了给订单表加联合索引并拆分 N+1 查询，那在高并发写入与分页深度翻页同时存在的场景下，联合索引维护成本、回表放大以及缓存一致性问题你会分别怎么权衡与验证？请结合具体监控指标说明你的排查路径与灰度发布方案。',
    );
    const scale = computeTypingScale(longChars, 3200);
    expect(scale).toBeGreaterThan(0);
    expect(scale).toBeLessThan(1);
  });

  it('每个岗位与难度均内置 3 道互不重复的示例问题', () => {
    for (const role of ROLE_LIST) {
      for (const diff of DIFFICULTY_OPTIONS) {
        const list = role.samplesByDifficulty[diff.value];
        expect(list).toHaveLength(3);
        const uniqueQuestions = new Set(list.map((item) => item.question));
        expect(uniqueQuestions.size).toBe(3);
      }
    }
  });
});
