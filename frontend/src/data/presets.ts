import type { Difficulty, QuestionCount, RoleCode, RolePreset } from '../types/interview';

export const ROLE_PRESETS: Record<RoleCode, RolePreset> = {
  java_backend: {
    code: 'java_backend',
    name: 'Java 后端开发',
    shortName: 'Java 后端',
    sidebarHint: '接口排查 · 数据库 · 并发与缓存',
    focusByDifficulty: {
      basic: 'Java 基础语义、常用集合与数据库基本查询',
      intermediate: '接口排查、数据库查询与性能验证',
      challenge: '高并发链路治理、分布式一致性与故障复盘',
    },
    sampleByDifficulty: {
      basic: {
        question: 'HashMap 在多线程环境下直接读写会出现什么问题？日常开发通常怎么替代？',
        hint: '先说明具体风险，再结合业务场景讲清替代方案与原因。',
      },
      intermediate: {
        question: '订单列表从 200 毫秒变成 3 秒。你会先查哪一段？为什么？',
        hint: '建议按排查顺序说明：先定位耗时段落，再给出验证方案是否生效的方法。',
      },
      challenge: {
        question: '大促期间库存扣减接口出现偶发超卖和超时抖动，你会如何定位并改造这条写入链路？',
        hint: '可从锁粒度、数据库瓶颈、幂等与降级边界展开。',
      },
    },
  },
  web_frontend: {
    code: 'web_frontend',
    name: 'Web 前端开发',
    shortName: 'Web 前端',
    sidebarHint: '首屏渲染 · 资源加载 · 状态与交互',
    focusByDifficulty: {
      basic: 'DOM 与事件机制、异步调度及常见布局排错',
      intermediate: '首屏渲染、资源加载与性能验证',
      challenge: '复杂状态架构、渲染性能瓶颈与工程化治理',
    },
    sampleByDifficulty: {
      basic: {
        question: '点击一个列表项时，为什么经常用事件委托而不是给每一行绑定监听？有哪些边界需要注意？',
        hint: '结合内存开销与动态节点更新说明，再补充冒泡或目标判断的注意点。',
      },
      intermediate: {
        question: '用户打开商品页后白屏 3 秒。你会用什么证据判断时间花在哪里？',
        hint: '尽量区分网络请求、资源解析与脚本执行三段耗时，并说明你依赖的观测指标。',
      },
      challenge: {
        question: '一个包含数千行可编辑单元格的数据表格在快速滚动和输入时明显掉帧，你会如何拆解并重构渲染路径？',
        hint: '可从帧耗时分析、DOM 规模控制、状态更新粒度与输入响应隔离来说明。',
      },
    },
  },
};

export const ROLE_LIST: RolePreset[] = [
  ROLE_PRESETS.java_backend,
  ROLE_PRESETS.web_frontend,
];

export const DIFFICULTY_OPTIONS: { value: Difficulty; label: string; minutesPerQuestion: number }[] = [
  { value: 'basic', label: '基础', minutesPerQuestion: 2.5 },
  { value: 'intermediate', label: '进阶', minutesPerQuestion: 3 },
  { value: 'challenge', label: '挑战', minutesPerQuestion: 4 },
];

export const QUESTION_COUNT_OPTIONS: QuestionCount[] = [3, 4, 5];

export function getDifficultyLabel(difficulty: Difficulty): string {
  return DIFFICULTY_OPTIONS.find((item) => item.value === difficulty)?.label ?? '进阶';
}

export function estimateMinutes(difficulty: Difficulty, count: QuestionCount): number {
  const perQ = DIFFICULTY_OPTIONS.find((item) => item.value === difficulty)?.minutesPerQuestion ?? 3;
  return Math.round(perQ * count);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}
