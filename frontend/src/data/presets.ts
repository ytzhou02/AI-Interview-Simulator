import type {
  Difficulty,
  QuestionCount,
  RoleCode,
  RolePreset,
  SampleQuestion,
} from '../types/interview';

const JAVA_SAMPLES: Record<Difficulty, SampleQuestion[]> = {
  basic: [
    {
      question: 'HashMap 在多线程环境下直接读写会出现什么问题？日常开发通常怎么替代？',
      hint: '先说明具体风险，再结合业务场景讲清替代方案与原因。',
    },
    {
      question: 'Spring 中构造器注入与字段注入有什么区别？为什么现在更推荐前者？',
      hint: '可从不可变性、单元测试便利性与循环依赖暴露时机展开说明。',
    },
    {
      question: 'MySQL InnoDB 默认的事务隔离级别是什么？它能解决哪些并发读问题？',
      hint: '建议区分脏读、不可重复读与幻读，并简要说明背后的实现思路。',
    },
  ],
  intermediate: [
    {
      question: '订单列表从 200 毫秒变成 3 秒。你会先查哪一段？为什么？',
      hint: '建议按排查顺序说明：先定位耗时段落，再给出验证方案是否生效的方法。',
    },
    {
      question: '调用下游支付接口用了自定义线程池，如果下游突然变慢，线程池里最先出现什么连锁反应？',
      hint: '结合核心线程、等待队列与拒绝策略分析，再说明如何隔离故障。',
    },
    {
      question: '接口引入 Redis 缓存后，订单状态更新时如何避免缓存与数据库长时间不一致？',
      hint: '可从更新策略取舍、并发读写时序与失败兜底三个层面说明。',
    },
  ],
  challenge: [
    {
      question: '大促期间库存扣减接口出现偶发超卖和超时抖动，你会如何定位并改造这条写入链路？',
      hint: '可从锁粒度、数据库瓶颈、幂等与降级边界展开。',
    },
    {
      question: '一次版本发布后服务 Full GC 频发、接口 P99 飙升，你会如何保留现场并定位根因？',
      hint: '建议讲清止损优先级、监控与堆转储排查路径，以及如何验证根因。',
    },
    {
      question: '跨服务下单链路里，扣款成功但创建订单偶发超时失败，你会怎样设计最终一致性与补偿机制？',
      hint: '可围绕幂等键、状态机流转、异步补偿与人工对账边界展开。',
    },
  ],
};

const WEB_SAMPLES: Record<Difficulty, SampleQuestion[]> = {
  basic: [
    {
      question: '点击一个列表项时，为什么经常用事件委托而不是给每一行绑定监听？有哪些边界需要注意？',
      hint: '结合内存开销与动态节点更新说明，再补充冒泡或目标判断的注意点。',
    },
    {
      question: '浏览器事件循环里，Promise.then 和 setTimeout 的执行先后有什么区别？日常开发会踩什么坑？',
      hint: '可从微任务与宏任务的调度顺序说明，再结合视图渲染时机举例。',
    },
    {
      question: '在 CSS 布局中，为什么同样设置高度或定位，有时会出现元素溢出或遮挡层级失效？',
      hint: '建议结合盒模型、Flex 收缩行为或层叠上下文的形成条件来解释。',
    },
  ],
  intermediate: [
    {
      question: '用户打开商品页后白屏 3 秒。你会用什么证据判断时间花在哪里？',
      hint: '尽量区分网络请求、资源解析与脚本执行三段耗时，并说明你依赖的观测指标。',
    },
    {
      question: '列表筛选页在快速连续输入关键词时，偶发旧请求结果覆盖新结果，你会怎么排查并修复？',
      hint: '可从请求竞态原因切入，对比取消请求、序号校验与防抖节流的适用边界。',
    },
    {
      question: '商品详情页有多张高清大图，移动端滚动时流量消耗大且画面频繁跳动，你会怎么优化？',
      hint: '结合首屏优先加载、懒加载边界与尺寸占位策略，说明如何降低 CLS。',
    },
  ],
  challenge: [
    {
      question: '一个包含数千行可编辑单元格的数据表格在快速滚动和输入时明显掉帧，你会如何拆解并重构渲染路径？',
      hint: '可从帧耗时分析、DOM 规模控制、状态更新粒度与输入响应隔离来说明。',
    },
    {
      question: '用户在弱网环境下填写长表单并频繁切换页面，怎样兼顾草稿不丢、防重复提交与多标签页冲突？',
      hint: '可从本地持久化时机、请求幂等设计、离线状态提示与标签页同步展开。',
    },
    {
      question: '前端项目产物体积涨到 4MB、构建耗时超过 8 分钟，你会如何制定可度量的治理与防回潮方案？',
      hint: '建议讲清依赖分析、拆包与 Tree Shaking 定位思路，以及 CI 自动化门禁。',
    },
  ],
};

export const ROLE_PRESETS: Record<RoleCode, RolePreset> = {
  java_backend: {
    code: 'java_backend',
    name: 'Java 后端开发',
    shortName: 'Java 后端',
    samplesByDifficulty: JAVA_SAMPLES,
  },
  web_frontend: {
    code: 'web_frontend',
    name: 'Web 前端开发',
    shortName: 'Web 前端',
    samplesByDifficulty: WEB_SAMPLES,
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
