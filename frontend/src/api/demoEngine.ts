import type {
  AnswerResponse,
  Difficulty,
  DimensionScore,
  ImprovementItem,
  InterviewConfig,
  InterviewMessage,
  InterviewReport,
  RoleCode,
  StartSessionResponse,
} from '../types/interview';

interface DemoQuestionSpec {
  id: string;
  summary: string;
  question: string;
  followUpBranches: {
    keywords: RegExp;
    question: string;
    summary: string;
    adviceTitle: string;
    advicePractice: string;
  }[];
  defaultFollowUp: {
    question: string;
    summary: string;
    adviceTitle: string;
    advicePractice: string;
  };
}

const QUESTION_BANK: Record<RoleCode, Record<Difficulty, DemoQuestionSpec[]>> = {
  java_backend: {
    basic: [
      {
        id: 'jb-b-1',
        summary: 'HashMap 与并发安全',
        question: '在 Java 中，HashMap 在并发写入时可能遇到哪些问题？如果要支持并发访问，你会优先选哪种结构？',
        followUpBranches: [
          {
            keywords: /ConcurrentHashMap|分段锁|CAS|synchronized/i,
            summary: 'ConcurrentHashMap 锁粒度',
            question: '你提到了 ConcurrentHashMap。在 JDK 8 中它对单个桶节点加锁，这和直接给整张表加 synchronized 相比，在读操作上有什么区别？',
            adviceTitle: '补充并发容器读路径无锁的原因',
            advicePractice: '再答时可以顺带讲清 volatile 修饰节点值和数组引用如何保证读可见性。',
          },
        ],
        defaultFollowUp: {
          summary: '扩容与哈希冲突',
          question: '如果大量请求同时触发扩容，最容易暴露出哪类数据异常？线上排查时你会看什么现象？',
          adviceTitle: '将数据结构原理和线上故障现象对应起来',
          advicePractice: '复习 JDK 8 HashMap 的扩容迁移步骤，试着用两句话说明覆盖写入是如何发生的。',
        },
      },
      {
        id: 'jb-b-2',
        summary: 'Spring Bean 生命周期与循环依赖',
        question: 'Spring 中常见的依赖注入方式有哪些？如果两个单例 Bean 互相依赖，构造器注入为什么会报错？',
        followUpBranches: [
          {
            keywords: /三级缓存|提前暴露|ObjectFactory/i,
            summary: '三级缓存的作用边界',
            question: '既然提到了三级缓存，为什么两级缓存不够，第三级缓存实际解决的是哪一步的问题？',
            adviceTitle: '说明三级缓存与 AOP 代理对象的关系',
            advicePractice: '把实例化、属性填充、代理创建三个时机按顺序串成一句简短表述。',
          },
        ],
        defaultFollowUp: {
          summary: '推荐注入方式与设计解耦',
          question: '实际项目里遇到循环依赖，除了调整注入方式，从代码结构上还可以怎么拆解？',
          adviceTitle: '先从架构拆分角度回应循环依赖',
          advicePractice: '准备一个抽取公共下层服务或引入领域事件解除双向依赖的例子。',
        },
      },
      {
        id: 'jb-b-3',
        summary: 'MySQL 事务隔离级别',
        question: 'MySQL InnoDB 默认的事务隔离级别是什么？它解决了哪些并发读问题，又还存在什么边界？',
        followUpBranches: [
          {
            keywords: /MVCC|快照读|间隙锁|Next-Key|幻读/i,
            summary: '快照读与当前读差异',
            question: '你提到了 MVCC 或锁机制。那在可重复读下，普通的 SELECT 和 SELECT ... FOR UPDATE 看到的记录为什么会不一样？',
            adviceTitle: '区分快照读与当前读的可见性规则',
            advicePractice: '用一条普通查询和一条更新语句举例，说明 ReadView 何时生成、锁在何时介入。',
          },
        ],
        defaultFollowUp: {
          summary: '长事务的影响',
          question: '如果业务里有一个执行时间很长的事务一直不提交，对数据库本身会带来什么副作用？',
          adviceTitle: '补充长事务对 undo log 与锁等待的影响',
          advicePractice: '从回滚段膨胀和行锁持有时间两个角度，准备 30 秒内的口述总结。',
        },
      },
      {
        id: 'jb-b-4',
        summary: 'HTTP 状态码与接口幂等',
        question: '用户提交订单时连续点了两次按钮，后端怎样防止重复下单？',
        followUpBranches: [
          {
            keywords: /唯一索引|幂等|Token|分布式锁/i,
            summary: '并发重放与异常回滚',
            question: '如果第一次请求还在处理中，第二次请求已经到达，你的方案会给前端返回什么结果？',
            adviceTitle: '明确重复请求的处理中状态与返回约定',
            advicePractice: '区分“已完成重复提交”与“处理中并发请求”两种情况，说明各自的状态码与提示。',
          },
        ],
        defaultFollowUp: {
          summary: '数据库兜底约束',
          question: '如果只在接口层做拦截而不在数据库层加约束，可能会在什么情况下失效？',
          adviceTitle: '养成以数据库唯一约束作为最后兜底的习惯',
          advicePractice: '结合多实例部署或锁过期场景，解释为什么唯一索引不可或缺。',
        },
      },
      {
        id: 'jb-b-5',
        summary: 'JVM 内存区域与常见 OOM',
        question: '线上服务突然报 OutOfMemoryError，最常见的两种触发区域是什么？你会先保留什么现场再重启？',
        followUpBranches: [
          {
            keywords: /dump|jmap|HeapDump|MAT|GC/i,
            summary: '堆转储分析步骤',
            question: '拿到堆转储文件之后，面对几百兆对象，你会先看哪两个视图来快速缩小范围？',
            adviceTitle: '把 Dump 分析聚焦到支配树和 GC Roots',
            advicePractice: '练习用一句话描述从 Histogram 定位大对象，再通过 GC Roots 找引用链的顺序。',
          },
        ],
        defaultFollowUp: {
          summary: '内存泄漏与内存溢出区分',
          question: '你怎么区分这一次是业务流量突增导致的内存不足，还是代码里的内存泄漏？',
          adviceTitle: '结合 Full GC 后的老年代趋势判断泄漏',
          advicePractice: '说明观察连续多次 Full GC 后内存回收基线是否持续抬升的方法。',
        },
      },
    ],
    intermediate: [
      {
        id: 'jb-i-1',
        summary: '慢查询定位与优化验证',
        question: '一个原本 200 毫秒的订单查询接口最近涨到了 3 秒。你会先查哪一段？确定是 SQL 慢之后打算怎么改？',
        followUpBranches: [
          {
            keywords: /联合索引|索引|覆盖索引|B\+树/i,
            summary: '验证联合索引是否生效',
            question: '你怎么判断这条查询真的用上了联合索引？如果线上数据分布发生变化，哪些写法会让索引失效？',
            adviceTitle: '下次先说明你如何验证优化有效。',
            advicePractice: '先说明会怎样用 EXPLAIN 查看执行计划中的 key、rows 和 Extra，再说明如何在相同数据量下对比查询耗时。',
          },
          {
            keywords: /缓存|Redis|旁路缓存/i,
            summary: '缓存一致性与更新策略',
            question: '引入缓存之后，订单状态变更时你打算怎样保证缓存与数据库的一致性？如果缓存突然失效又并发很高怎么办？',
            adviceTitle: '引入缓存时同步交代更新策略与击穿兜底。',
            advicePractice: '按“先更新数据库再删缓存”的顺序讲清并发时序，再补一句热点 key 的互斥重建或逻辑过期策略。',
          },
          {
            keywords: /分页|limit|offset|游标/i,
            summary: '深分页优化边界',
            question: '如果业务要求用户仍然可以跳转到任意页码，而不能只做“下一页”游标翻页，你会怎么折中优化？',
            adviceTitle: '优化深分页时先对齐产品交互边界。',
            advicePractice: '准备延迟关联（子查询先走覆盖索引取主键再回表）的写法，并说明它减少回表次数的原理。',
          },
        ],
        defaultFollowUp: {
          summary: '分段定位与验证手段',
          question: '假设你已经把耗时缩小到了数据库查询，具体会看哪几个指标或执行计划字段来确认优化真的生效？',
          adviceTitle: '下次先说明你如何验证优化有效。',
          advicePractice: '再答时可以补两步：先说明如何查看 EXPLAIN 执行计划，再说明怎样在相同条件下比较优化前后的 P95 耗时。',
        },
      },
      {
        id: 'jb-i-2',
        summary: '线程池参数与拒绝策略',
        question: '一个调用下游第三方支付查询的接口使用了自定义线程池。如果下游响应变慢，线程池里最先出现什么连锁反应？',
        followUpBranches: [
          {
            keywords: /队列|阻塞队列|LinkedBlockingQueue|OOM|拒绝策略/i,
            summary: '队列长度与超时协同',
            question: '如果把无界队列改成有界队列，队列容量和下游超时时间之间应该怎么配合估算？',
            adviceTitle: '把队列长度与调用方 SLA 超时关联起来计算。',
            advicePractice: '说明“队列等待时间 + 单次执行时间”不能超过上游超时，否则任务出队时已经失去意义。',
          },
        ],
        defaultFollowUp: {
          summary: '线程隔离与熔断保护',
          question: '为了防止这个慢接口拖垮同一台机器上的其他核心接口，你会做哪些隔离措施？',
          adviceTitle: '从线程池隔离与超时快速失败两个层面收口。',
          advicePractice: '举例说明独立线程池 + 合理连接/读取超时，如何在下游异常时守住主业务可用性。',
        },
      },
      {
        id: 'jb-i-3',
        summary: 'Spring 事务失效排查',
        question: '你在服务类里给方法加了 @Transactional，但线上发现异常抛出后数据库并没有回滚。最可能踩了哪几种坑？',
        followUpBranches: [
          {
            keywords: /自调用|同类|代理|受检异常|catch|rollbackFor/i,
            summary: '代理失效与异常吞并',
            question: '针对同类中内部方法自调用导致代理不生效的情况，除了拆到另一个 Service，还有什么更稳妥的写法？',
            adviceTitle: '说明事务边界应显式声明并避免隐式自调用。',
            advicePractice: '对比拆分独立 Service 与编程式事务 TransactionTemplate 的适用场景，重点讲清事务粒度控制。',
          },
        ],
        defaultFollowUp: {
          summary: '事务粒度与外部 IO',
          question: '如果事务方法里还包含了一次远程 HTTP 调用，这会带来什么隐患？你会怎么改写？',
          adviceTitle: '把远程 IO 移出数据库事务边界。',
          advicePractice: '说明长事务占用数据库连接池的风险，以及改用编程式事务缩小事务范围的做法。',
        },
      },
      {
        id: 'jb-i-4',
        summary: 'Redis 热点与雪崩防护',
        question: '商品详情页高度依赖 Redis 缓存。如果某批商品在同一分钟集中过期，后端系统会发生什么？你按什么优先级来防？',
        followUpBranches: [
          {
            keywords: /随机|过期时间|互斥锁|逻辑过期|布隆/i,
            summary: '重建期间的并发控制',
            question: '如果一个刚过期的热门商品瞬间涌入上千个并发请求，只靠随机过期时间能解决吗？你会怎么处理单个热 key 的重建？',
            adviceTitle: '区分大面积雪崩与单个热点 key 击穿的解法。',
            advicePractice: '针对单 key 击穿，讲清楚互斥锁等待与逻辑过期异步刷新各自的取舍。',
          },
        ],
        defaultFollowUp: {
          summary: '降级与兜底策略',
          question: '如果 Redis 集群本身出现短暂不可用，为了保住数据库不被打垮，应用层还可以加哪一层保护？',
          adviceTitle: '补充本地缓存与限流降级的最后一道防线。',
          advicePractice: '梳理“本地短缓存 -> 分布式缓存 -> 限流保护数据库”的分层防护顺序。',
        },
      },
      {
        id: 'jb-i-5',
        summary: '消息队列可靠投递与消费幂等',
        question: '订单支付成功后需要发消息通知积分和物流系统。你怎么保证“订单状态已更新”和“消息一定发出去”不出现一半成功？',
        followUpBranches: [
          {
            keywords: /本地消息表|事务消息|RocketMQ|重试|幂等/i,
            summary: '消费端重复投递处理',
            question: '发出去的消息在网络抖动时可能被投递两次。积分服务在消费这条消息时，如何保证不会重复加积分？',
            adviceTitle: '把发送端可靠性与消费端幂等放进同一闭环。',
            advicePractice: '以订单号或事件 ID 建唯一消费记录表，并与积分入账放在同一个本地事务内。',
          },
        ],
        defaultFollowUp: {
          summary: '死信与对账补偿',
          question: '如果某个下游消费一直失败并进入死信队列，你希望系统怎样及时发现并补齐数据？',
          adviceTitle: '为异步链路补齐死信告警和离线对账思路。',
          advicePractice: '简述死信监控告警 + 定时核对关键业务单据状态的兜底机制。',
        },
      },
    ],
    challenge: [
      {
        id: 'jb-c-1',
        summary: '高并发库存扣减改造',
        question: '秒杀场景下热点 SKU 的库存扣减出现大量行锁等待，TPS 上不去。你会如何分阶段演进这套扣减方案？',
        followUpBranches: [
          {
            keywords: /Redis|Lua|分段|异步|MQ/i,
            summary: '预扣库存与最终一致性',
            question: '把扣减前置到 Redis Lua 脚本后，如果 Redis 扣减成功但后续异步落库或创建订单失败，库存少扣或多扣怎么对平？',
            adviceTitle: '在高并发预扣方案中明确回滚与对账边界。',
            advicePractice: '设计预扣流水号、超时未支付回补机制以及准实时库存核对任务。',
          },
        ],
        defaultFollowUp: {
          summary: '数据库行锁热点拆解',
          question: '在不立刻引入复杂异步架构的前提下，仅靠数据库层面有哪些缓解热点行锁争用的手段？',
          adviceTitle: '先讲清同层优化手段，再升级到架构演进。',
          advicePractice: '比较分桶库存（拆行）与请求合并批扣的适用条件和回滚成本。',
        },
      },
      {
        id: 'jb-c-2',
        summary: '分库分表后的跨维度查询',
        question: '订单表按 user_id 做了分库分表，现在商家后台需要按 merchant_id 和下单时间分页查询订单。你会怎么设计？',
        followUpBranches: [
          {
            keywords: /异构|ES|Elasticsearch|Canal|binlog|双写/i,
            summary: '异构索引同步延迟处理',
            question: '通过 binlog 同步到异构查询库通常有百毫秒级延迟。如果商家刚操作完发货刷新列表没看到最新状态，你怎么处理？',
            adviceTitle: '面对读写分离与异构索引，主动交代延迟体验方案。',
            advicePractice: '说明“写后短时回源主库”或“前端本地状态乐观合并”的具体适用范围。',
          },
        ],
        defaultFollowUp: {
          summary: '分片键与扩容成本',
          question: '如果一开始没做异构存储而直接做全分片聚合查询，随着分表数量增长，最先崩溃的是哪一环？',
          adviceTitle: '量化全分片归并的内存与连接池放大效应。',
          advicePractice: '以 64 张分表深分页为例，估算单次请求占用的连接数与归并排序开销。',
        },
      },
      {
        id: 'jb-c-3',
        summary: '线上 Full GC 抖动排障',
        question: '某核心交易节点每隔半小时出现一次 2 秒以上的停顿，接口大面积超时。你从监控到代码会按什么顺序排查？',
        followUpBranches: [
          {
            keywords: /GC|G1|大对象|Humongous|晋升|晋升失败|老年代/i,
            summary: 'G1 大对象与参数验证',
            question: '假设你在 GC 日志里看到大量 Humongous Allocation 触发了并发标记提前启动，业务代码里通常是哪类写法引起的？',
            adviceTitle: '把 GC 日志现象反向映射到业务对象分配模式。',
            advicePractice: '总结一次查询拉取超大集合、未流式导出报表或大数组缓存等典型大对象来源。',
          },
        ],
        defaultFollowUp: {
          summary: '止血与根因分离',
          question: '在确认根因之前，线上正在影响交易，你会先执行哪些低风险止血动作？',
          adviceTitle: '排障回答遵循“先止血、保现场、再定位”的节奏。',
          advicePractice: '说明摘流前先保留线程栈与 GC 日志，避免直接重启导致现场丢失。',
        },
      },
      {
        id: 'jb-c-4',
        summary: '分布式锁续期与脑裂边界',
        question: '使用 Redis 实现分布式锁保护一项 5 秒左右的批处理任务。如果发生 GC 停顿导致锁过期，两个节点同时进入临界区怎么办？',
        followUpBranches: [
          {
            keywords: /看门狗|Watchdog|fencing|版本号|乐观锁/i,
            summary: 'Fencing Token 落地方式',
            question: '除了看门狗自动续期，如果真的出现主从切换丢锁，下游存储层怎样用递增版本号挡住旧持有者的延迟写入？',
            adviceTitle: '区分“提效锁”与“强正确性锁”的防线设计。',
            advicePractice: '用一条带 version 条件判断的 UPDATE 语句说明 Fencing Token 的最终保护作用。',
          },
        ],
        defaultFollowUp: {
          summary: '续期失败与业务幂等',
          question: '为什么不能只依赖锁的自动续期就认为绝对安全？你还会配合什么机制兜底？',
          adviceTitle: '分布式锁之外始终保留业务状态机幂等校验。',
          advicePractice: '说明状态机单向流转（如 CAS 更新状态列）如何抵御偶发并发重入。',
        },
      },
      {
        id: 'jb-c-5',
        summary: '多级超时与重试风暴治理',
        question: '微服务调用链 A -> B -> C 中，C 出现慢响应，结果整个集群 CPU 飙升最终雪崩。为什么简单的“失败重试 3 次”往往会加速崩溃？',
        followUpBranches: [
          {
            keywords: /放大|雪崩|熔断|退避|预算|Retry Budget/i,
            summary: '重试预算与超时传递',
            question: '如果要保留少量重试来对抗偶发网络抖动，同时防止重试风暴，你在客户端会增加哪两个硬约束？',
            adviceTitle: '将重试预算与截止时间传递写入链路规范。',
            advicePractice: '重点讲清“只在最外层或明确幂等接口重试”以及“按失败比例熔断重试”。',
          },
        ],
        defaultFollowUp: {
          summary: '超时阶梯设置',
          question: '在 A -> B -> C 三层调用中，各层的超时时间应该如何安排才不会浪费下游算力？',
          adviceTitle: '确保上游超时大于下游超时并透传剩余截止时间。',
          advicePractice: '举一组具体毫秒数例子，说明超时倒挂如何导致上游已放弃、下游仍在空跑。',
        },
      },
    ],
  },
  web_frontend: {
    basic: [
      {
        id: 'wf-b-1',
        summary: '事件冒泡与事件委托',
        question: '一个动态增删的列表里，为什么通常推荐使用事件委托而不是给每个按钮单独绑定事件？实现时要注意什么？',
        followUpBranches: [
          {
            keywords: /closest|target|currentTarget|冒泡/i,
            summary: 'target 与 currentTarget 区分',
            question: '如果按钮里面还包着一个图标和文字，直接读 e.target 为什么经常拿不到按钮上的 data 属性？你会怎么写？',
            adviceTitle: '在事件委托中显式使用 closest 向上收敛目标元素。',
            advicePractice: '口述 e.target、e.currentTarget 和 e.target.closest(selector) 三者的区别。',
          },
        ],
        defaultFollowUp: {
          summary: '不冒泡事件的边界',
          question: '所有 DOM 事件都适合用事件委托吗？比如 focus 或 scroll 这类事件有什么特点？',
          adviceTitle: '留意不冒泡事件以及捕获阶段的处理方式。',
          advicePractice: '记住 focusin/focusout 与捕获监听（capture: true）两种替代方案。',
        },
      },
      {
        id: 'wf-b-2',
        summary: '浏览器事件循环与微任务',
        question: '在浏览器里，Promise.then 回调和 setTimeout(..., 0) 谁会先执行？为什么页面有时会因为微任务太多而卡住？',
        followUpBranches: [
          {
            keywords: /微任务|宏任务|渲染|清空|队列/i,
            summary: '微任务与页面渲染时机',
            question: '既然每次清空微任务队列都在下一帧渲染之前，如果要把一个耗时的列表计算拆开避免掉帧，你会选微任务还是宏任务 / requestAnimationFrame？',
            adviceTitle: '把微任务机制和浏览器绘制时机联系起来看。',
            advicePractice: '说明“微任务会在当前宏任务结束时全部清空，可能饿死渲染帧”的结论。',
          },
        ],
        defaultFollowUp: {
          summary: '异步排错直觉',
          question: '你在实际写代码时，遇到过因为异步执行顺序和预期不一致导致的 bug 吗？当时是怎么排查的？',
          adviceTitle: '用真实调试案例体现对异步时序的掌控。',
          advicePractice: '准备一个状态更新前读取旧值或竞态请求覆盖新结果的实际例子。',
        },
      },
      {
        id: 'wf-b-3',
        summary: 'React 状态更新与闭包陷阱',
        question: '在 React 函数组件里，为什么在 setTimeout 或定时器中直接读取某个 state，拿到的往往是旧值？你会怎么修？',
        followUpBranches: [
          {
            keywords: /函数式更新|useRef|依赖|闭包/i,
            summary: '函数式更新与 useRef 取舍',
            question: '函数式更新 setState(prev => ...) 和用 useRef 保存最新值，分别更适合解决哪类场景？',
            adviceTitle: '清晰区分纯状态递增和读取外部最新引用两种场景。',
            advicePractice: '对比“基于上一值计算下一值”与“事件回调读取最新值但不触发重渲染”的写法差异。',
          },
        ],
        defaultFollowUp: {
          summary: 'useEffect 清理函数',
          question: '如果组件在定时器触发之前被卸载了，没有写清理函数会带来什么问题？',
          adviceTitle: '副作用与清理函数应当成对出现。',
          advicePractice: '养成在 useEffect 中同步返回 clearTimeout / abortController.abort 的编码习惯。',
        },
      },
      {
        id: 'wf-b-4',
        summary: 'HTTP 强缓存与协商缓存',
        question: '静态资源打包后的 JS 文件和入口 index.html，通常应该分别配置什么样的 HTTP 缓存策略？',
        followUpBranches: [
          {
            keywords: /hash|ETag|no-cache|max-age|immutable/i,
            summary: 'no-cache 与 no-store 区别',
            question: '很多同学会把 index.html 设成 Cache-Control: no-cache。它和 no-store 的差别是什么？',
            adviceTitle: '准确区分 no-cache（协商校验）与 no-store（完全不存）。',
            advicePractice: '用一句话说明带内容哈希的静态资源用长强缓存、入口 HTML 用协商缓存的配合方式。',
          },
        ],
        defaultFollowUp: {
          summary: '发版更新不生效排查',
          question: '如果前端发了新版本，部分用户反馈页面还是旧逻辑，你会先在 DevTools 的 Network 面板检查哪几项？',
          adviceTitle: '把缓存理论落到 Network 面板的具体响应头上。',
          advicePractice: '记住先看请求状态码（200 from disk cache / 304）以及 Cache-Control、ETag 头。',
        },
      },
      {
        id: 'wf-b-5',
        summary: 'Flex 布局溢出与文本截断',
        question: '在一个 Flex 横向布局的卡片里，右侧放了固定宽度的操作按钮，左侧长文本却把按钮挤出容器了。常见原因是什么？',
        followUpBranches: [
          {
            keywords: /min-width:\s*0|min-width|flex-shrink|overflow/i,
            summary: 'Flex 子项最小宽度默认值',
            question: '为什么给左侧元素加 min-width: 0 就能让省略号或换行重新生效？',
            adviceTitle: '记住 Flex 子项默认 min-width: auto 的行为。',
            advicePractice: '补充说明右侧按钮配合 flex-shrink: 0 防止被压缩的双保险写法。',
          },
        ],
        defaultFollowUp: {
          summary: '窄屏响应处理',
          question: '在 320px 这样的窄屏手机上，除了文字省略号，你还会怎样保证关键按钮不被遮挡或挤丢？',
          adviceTitle: '窄屏适配优先保护核心操作完整可见。',
          advicePractice: '结合 flex-wrap 或上下堆叠布局说明小屏降级策略。',
        },
      },
    ],
    intermediate: [
      {
        id: 'wf-i-1',
        summary: '商品页首屏白屏 3 秒排查',
        question: '用户打开商品页后白屏 3 秒。你会用什么证据判断时间花在哪里，又会先改哪一项？',
        followUpBranches: [
          {
            keywords: /Performance|Network|瀑布|TTFB|FCP|LCP|Lighthouse/i,
            summary: '区分网络等待与主线程阻塞',
            question: '如果 Network 面板里主文档 TTFB 只有 120 毫秒，但 FCP 却到了 2.8 秒，你会在 Performance 火焰图里重点找什么？',
            adviceTitle: '下次先说明你如何用实测指标验证白屏缩短。',
            advicePractice: '按“TTFB -> 资源下载 -> 主线程解析执行 -> FCP/LCP”四段拆解证据，并说明优化前后在同限速条件下的对比方法。',
          },
          {
            keywords: /分包|懒加载|Code Splitting|SSR|骨架屏|CDN|缓存/i,
            summary: '验证首屏优化是否真正生效',
            question: '做了这项优化之后，你怎么确认用户感知到的白屏真的缩短了，而不是把耗时转移到了别的地方？',
            adviceTitle: '下次先说明你如何验证优化有效。',
            advicePractice: '说明在弱网模拟下对比优化前后的 FCP、LCP 与主包体积，同时关注首屏可交互时间避免“假快”。',
          },
        ],
        defaultFollowUp: {
          summary: '定位白屏核心瓶颈',
          question: '在改代码之前，如果只能先看 Chrome DevTools 里的两个指标或面板，你会看哪两个来区分是网络慢还是 JS 执行慢？',
          adviceTitle: '下次先说明你的观测证据，再给出优化动作。',
          advicePractice: '先从 Network 瀑布图看 TTFB 与阻塞资源，再从 Performance 面板确认主线程长任务（Long Task），建立先证后改的顺序。',
        },
      },
      {
        id: 'wf-i-2',
        summary: '接口竞态与搜索输入防抖',
        question: '搜索框每输入一个字符就发请求。用户快速输入后，先发的请求比后发的请求晚返回，结果列表闪烁成了旧关键词的数据。你会怎么解决？',
        followUpBranches: [
          {
            keywords: /AbortController|取消|序号|id|竞态|防抖/i,
            summary: '防抖不能替代竞态控制',
            question: '如果已经加了 300 毫秒防抖，为什么仍然需要 AbortController 或请求序号校验？',
            adviceTitle: '明确区分“减少请求频次”和“解决响应乱序”。',
            advicePractice: '举一个用户停顿超过 300ms 再次修改关键词的例子，说明防抖无法阻止网络乱序覆盖。',
          },
        ],
        defaultFollowUp: {
          summary: '中文输入法组合事件处理',
          question: '如果用户正在用中文拼音输入法选词，怎样避免还没确认汉字就频繁触发搜索或直接提交？',
          adviceTitle: '在表单与搜索交互中默认考虑中文 IME 组合态。',
          advicePractice: '说明 compositionstart / compositionend 与原生事件 isComposing 标志的配合方式。',
        },
      },
      {
        id: 'wf-i-3',
        summary: 'React 不必要重渲染排查',
        question: '页面里一个输入框每次敲字都有明显卡顿，你怀疑是无关组件跟着重渲染了。你会怎样先定位，再决定要不要用 memo？',
        followUpBranches: [
          {
            keywords: /Profiler|React DevTools|状态提升|状态下沉|children/i,
            summary: '结构调整优先于盲目 memo',
            question: '为什么很多时候把输入状态局部下沉，或者利用 children 组合，比到处套 React.memo 和 useCallback 更有效？',
            adviceTitle: '先通过状态归属收窄渲染边界，再按测量结果做 memo。',
            advicePractice: '准备一个“输入状态独立成子组件”避免父组件整棵树重渲染的简短示例。',
          },
        ],
        defaultFollowUp: {
          summary: 'memo 失效的常见原因',
          question: '如果加了 React.memo 后发现子组件依然每次都重渲染，最常见的两类 prop 写法问题是什么？',
          adviceTitle: '检查每次渲染新建的对象字面量与内联回调引用。',
          advicePractice: '说明结合 React DevTools Profiler 的 “Why did this render” 快速确认变更的 prop。',
        },
      },
      {
        id: 'wf-i-4',
        summary: '大体积静态资源与图片加载优化',
        question: '商品详情页有十几张高清大图，移动端首屏滚动时流量消耗大且经常出现布局抖动（CLS）。你会怎么处理？',
        followUpBranches: [
          {
            keywords: /aspect-ratio|宽高|loading="lazy"|WebP|AVIF|preload|fetchpriority/i,
            summary: '首屏主图与非首屏图区分对待',
            question: '如果把页面上所有图片统一加上 loading="lazy"，对首屏 LCP 图片会有什么反作用？',
            adviceTitle: '区分首屏关键图像（优先加载）与屏外图像（懒加载）。',
            advicePractice: '说明首屏 LCP 图避免懒加载并可设 fetchpriority="high"，同时给所有图片预留宽高比消除 CLS。',
          },
        ],
        defaultFollowUp: {
          summary: '消除布局偏移 CLS',
          question: '具体到 CSS 层面，怎样在图片还没下载完成时就稳定占位，避免下方按钮突然跳下去？',
          adviceTitle: '通过显式 width/height 或 aspect-ratio 锁定占位尺寸。',
          advicePractice: '结合图文卡片举例，说明预留固定比例容器对阅读稳定性的直接作用。',
        },
      },
      {
        id: 'wf-i-5',
        summary: '前端异常处理与白屏兜底',
        question: '线上某个非核心卡片因为后端偶发少返回一个字段，导致整个 React 应用白屏崩溃。你会从哪几层拦截这类问题？',
        followUpBranches: [
          {
            keywords: /ErrorBoundary|错误边界|可选链|校验|兜底/i,
            summary: 'ErrorBoundary 的覆盖边界',
            question: 'ErrorBoundary 能捕获事件处理函数或异步接口回调里抛出的异常吗？那类异常你会怎么兜底和上报？',
            adviceTitle: '理清渲染期异常与异步/事件异常的不同拦截机制。',
            advicePractice: '梳理“接口数据适配层防守 + 局部 ErrorBoundary + 全局 unhandledrejection 上报”三层结构。',
          },
        ],
        defaultFollowUp: {
          summary: '用户可恢复的错误提示',
          question: '当某个区块接口失败时，除了避免整页崩溃，界面上应该给用户哪些信息才算真正友好？',
          adviceTitle: '错误提示要同时说明“发生了什么”和“下一步怎么办”。',
          advicePractice: '坚持保留已有用户输入、给出具体原因和原位重试入口的设计原则。',
        },
      },
    ],
    challenge: [
      {
        id: 'wf-c-1',
        summary: '千行可编辑表格掉帧重构',
        question: '一个几千行、支持即时编辑和公式联动的数据表格在快速滚动时严重掉帧。你会怎么拆解渲染和状态路径？',
        followUpBranches: [
          {
            keywords: /虚拟列表|虚拟滚动|Canvas|细粒度|订阅|Worker/i,
            summary: '虚拟滚动中的输入焦点与高度变化',
            question: '引入虚拟滚动后，如果用户正在编辑某一行然后快速滚出视口，怎样保住未提交的编辑状态和键盘焦点？',
            adviceTitle: '在虚拟化方案中提前处理编辑态与滚动回收的冲突。',
            advicePractice: '说明将编辑草稿托管到行外状态存储，并在节点复原时恢复选中与焦点的方法。',
          },
        ],
        defaultFollowUp: {
          summary: '量化掉帧归因',
          question: '动刀重构前，你怎么判断掉帧主要来自 DOM 数量过多、布局重排（Reflow）还是公式重算占满了主线程？',
          adviceTitle: '先按 Scripting / Layout / Paint 拆解单帧预算。',
          advicePractice: '说明在 Performance 录制 60fps 帧耗时（16.6ms）并识别强制同步布局（Forced Reflow）的步骤。',
        },
      },
      {
        id: 'wf-c-2',
        summary: '微前端与依赖共享隔离',
        question: '多个团队协作开发一个大型后台系统，有人提议拆成微前端。在决定拆分前，你会先评估哪些风险？如果确实要拆，样式和全局变量怎么隔离？',
        followUpBranches: [
          {
            keywords: /Shadow DOM|Proxy|沙箱|CSS|iframe|Module Federation/i,
            summary: 'Shadow DOM 弹窗与样式穿透',
            question: '如果使用 Shadow DOM 做样式隔离，子应用里挂在 document.body 下的弹窗或下拉菜单丢了样式怎么办？',
            adviceTitle: '评估隔离方案时同步检查弹层挂载点与第三方组件兼容性。',
            advicePractice: '对比 CSS 前缀/作用域方案与 Shadow DOM 在弹层容器配置上的工程成本。',
          },
        ],
        defaultFollowUp: {
          summary: '微前端的投入产出边界',
          question: '如果团队其实共享同一套技术栈和发布节奏，相比微前端，有哪些成本更低的解耦方式？',
          adviceTitle: '技术选型先问组织与发布痛点，不为了拆分而拆分。',
          advicePractice: '对比 Monorepo 分包与微前端在独立部署、首屏体积和排障成本上的取舍。',
        },
      },
      {
        id: 'wf-c-3',
        summary: '弱网与离线容错设计',
        question: '用户在地铁弱网环境下填写一份很长的表单并频繁切换页面，怎样尽量保证数据不丢且提交结果可信？',
        followUpBranches: [
          {
            keywords: /localStorage|IndexedDB|草稿|幂等|重试|Service Worker/i,
            summary: '提交超时后的幂等与状态对齐',
            question: '如果提交请求其实到达了服务端，只是响应在弱网里丢了，前端触发重试时怎么防止重复创建两条记录？',
            adviceTitle: '前端重试必须与客户端生成的幂等键配合使用。',
            advicePractice: '说明每次新建草稿生成稳定 clientRequestId，重试沿用同一 ID 由后端去重的协作模式。',
          },
        ],
        defaultFollowUp: {
          summary: '草稿恢复与冲突提示',
          question: '如果用户同时打开了两个标签页编辑同一份草稿，本地缓存互相覆盖怎么办？',
          adviceTitle: '考虑多标签页并发写入本地存储的边界。',
          advicePractice: '简述借助 storage 事件或时间戳版本号提醒用户合并的轻量方案。',
        },
      },
      {
        id: 'wf-c-4',
        summary: '构建提速与产物体积治理',
        question: '前端项目随着业务增长，打包产物体积超过 4MB，CI 构建要 8 分钟。你会如何制定一套可度量的治理流程？',
        followUpBranches: [
          {
            keywords: /Tree Shaking|sideEffects|bundle|analyzer|动态导入|sourcemap/i,
            summary: '防止产物体积回潮',
            question: '单次瘦身很容易过两个月又涨回去，你在工程流程里会放什么自动化门禁来防止回潮？',
            adviceTitle: '把一次性优化沉淀为 CI 体积预算门禁。',
            advicePractice: '说明在 PR 阶段对比首屏 chunk 增量并设置阈值告警的做法。',
          },
        ],
        defaultFollowUp: {
          summary: 'Tree Shaking 失效排查',
          question: '明明只引用了一个工具库里的一个函数，分析报告里却把整个库打进去了，常见原因有哪些？',
          adviceTitle: '核查模块格式（CJS vs ESM）与 package.json sideEffects 声明。',
          advicePractice: '列举 CommonJS 产物无法静态分析以及 barrel file 过度 re-export 两类典型诱因。',
        },
      },
      {
        id: 'wf-c-5',
        summary: '无障碍与键盘全链路交互',
        question: '如果要让你负责一个核心工作台的无障碍与键盘可用性改造，你会优先检查哪些高频交互组件？',
        followUpBranches: [
          {
            keywords: /focus|焦点|Escape|ARIA|aria-live|对比度|Tab/i,
            summary: '弹窗焦点陷阱与归还',
            question: '打开一个确认弹窗再按 Esc 关闭后，键盘焦点应该回到哪里？异步错误提示怎么让读屏软件及时播报？',
            adviceTitle: '关注弹窗焦点闭环与动态状态播报（aria-live）。',
            advicePractice: '在自定义弹窗中实现打开聚焦、关闭还原触发源焦点，并在状态提示区标注 role="status" 或 role="alert"。',
          },
        ],
        defaultFollowUp: {
          summary: '对比度与视觉独立辨识',
          question: '除了键盘可达，如果只看界面本身，怎样验证状态变化不只依赖颜色区分？',
          adviceTitle: '状态传达需要字重、图形标记与文字语义共同支撑。',
          advicePractice: '用灰度截图自检选中项、错误提示与追问标记是否依然一目了然。',
        },
      },
    ],
  },
};

interface DemoSessionState {
  sessionId: string;
  config: InterviewConfig;
  questions: DemoQuestionSpec[];
  currentMainIndex: number; // 0-based
  hasFollowedUpCurrent: boolean;
  triggeredAdvices: {
    title: string;
    practice: string;
    quote?: string;
    questionRef: string;
  }[];
  answers: {
    questionIndex: number;
    questionText: string;
    answerText: string;
    isFollowUp: boolean;
  }[];
}

const sessions = new Map<string, DemoSessionState>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 从用户的真实回答中提取包含匹配关键词的简短原句片段，绝不凭空编造。
 */
function extractVerifiableQuote(answer: string, regex: RegExp): string | undefined {
  const cleaned = answer.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;

  // 优先按句号和逗号切分自然分句，避免在英文单词或短语中间生硬截断
  const clauses = cleaned
    .split(/[。！？；，\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const matched = clauses.find((seg) => regex.test(seg));
  if (!matched) return undefined;

  if (matched.length <= 44) return matched;

  // 若单分句仍然较长，尽量在空格边界截断
  const clipped = matched.slice(0, 42);
  const lastSpace = clipped.lastIndexOf(' ');
  const safeEnd = lastSpace > 24 ? lastSpace : clipped.length;
  return `${clipped.slice(0, safeEnd).trim()}…`;
}

export async function demoStartSession(
  config: InterviewConfig,
): Promise<StartSessionResponse> {
  await sleep(320);

  const bank = QUESTION_BANK[config.role][config.difficulty];
  const selected = bank.slice(0, config.questionCount);
  const sessionId = `demo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  sessions.set(sessionId, {
    sessionId,
    config,
    questions: selected,
    currentMainIndex: 0,
    hasFollowedUpCurrent: false,
    triggeredAdvices: [],
    answers: [],
  });

  const first = selected[0];
  return {
    sessionId,
    questionId: first.id,
    question: first.question,
    mainQuestionIndex: 1,
    totalQuestions: selected.length,
    summary: first.summary,
  };
}

export async function demoSubmitAnswer(
  sessionId: string,
  answer: string,
): Promise<AnswerResponse> {
  await sleep(520);

  const state = sessions.get(sessionId);
  if (!state) {
    throw new Error('当前演示会话已失效，请重新开始一场面试。');
  }

  const currentSpec = state.questions[state.currentMainIndex];
  state.answers.push({
    questionIndex: state.currentMainIndex + 1,
    questionText: currentSpec.question,
    answerText: answer,
    isFollowUp: state.hasFollowedUpCurrent,
  });

  // 尚未对当前主问题追问：结合学生实际回答触发针对性追问
  if (!state.hasFollowedUpCurrent) {
    state.hasFollowedUpCurrent = true;
    const matchedBranch = currentSpec.followUpBranches.find((b) =>
      b.keywords.test(answer),
    );

    if (matchedBranch) {
      const quote = extractVerifiableQuote(answer, matchedBranch.keywords);
      state.triggeredAdvices.push({
        title: matchedBranch.adviceTitle,
        practice: matchedBranch.advicePractice,
        quote,
        questionRef: `第 ${state.currentMainIndex + 1} 题 · ${currentSpec.summary}`,
      });

      return {
        questionId: `${currentSpec.id}-fu`,
        reply: matchedBranch.question,
        isFollowUp: true,
        mainQuestionIndex: state.currentMainIndex + 1,
        totalQuestions: state.questions.length,
        quotedExcerpt: quote,
        summary: matchedBranch.summary,
        shouldFinish: false,
      };
    }

    state.triggeredAdvices.push({
      title: currentSpec.defaultFollowUp.adviceTitle,
      practice: currentSpec.defaultFollowUp.advicePractice,
      questionRef: `第 ${state.currentMainIndex + 1} 题 · ${currentSpec.summary}`,
    });

    return {
      questionId: `${currentSpec.id}-fu`,
      reply: currentSpec.defaultFollowUp.question,
      isFollowUp: true,
      mainQuestionIndex: state.currentMainIndex + 1,
      totalQuestions: state.questions.length,
      summary: currentSpec.defaultFollowUp.summary,
      shouldFinish: false,
    };
  }

  // 已完成追问，进入下一道主问题或结束
  const nextIndex = state.currentMainIndex + 1;
  if (nextIndex >= state.questions.length) {
    return {
      isFollowUp: false,
      mainQuestionIndex: state.questions.length,
      totalQuestions: state.questions.length,
      shouldFinish: true,
    };
  }

  state.currentMainIndex = nextIndex;
  state.hasFollowedUpCurrent = false;
  const nextSpec = state.questions[nextIndex];

  return {
    questionId: nextSpec.id,
    reply: nextSpec.question,
    isFollowUp: false,
    mainQuestionIndex: nextIndex + 1,
    totalQuestions: state.questions.length,
    summary: nextSpec.summary,
    shouldFinish: false,
  };
}

export async function demoFinishSession(
  sessionId: string,
  messages: InterviewMessage[],
  config: InterviewConfig,
): Promise<InterviewReport> {
  await sleep(650);

  const state = sessions.get(sessionId);
  const candidateAnswers = messages.filter((m) => m.sender === 'candidate');
  const totalChars = candidateAnswers.reduce((acc, m) => acc + m.text.trim().length, 0);
  const avgChars = candidateAnswers.length > 0 ? totalChars / candidateAnswers.length : 0;

  // 演示模式下根据作答完成度生成清晰可对照的示例评分，界面会明确标注为演示示例
  const completionRatio = Math.min(
    1,
    candidateAnswers.length / Math.max(1, config.questionCount * 1.6),
  );
  const depthBonus = avgChars >= 90 ? 8 : avgChars >= 40 ? 4 : 0;
  const base = Math.round(64 + completionRatio * 14 + depthBonus);

  const clamp = (n: number) => Math.max(48, Math.min(92, n));
  const dimensions: DimensionScore[] = [
    { key: 'technical_accuracy', label: '技术正确性', score: clamp(base + 3), maxScore: 100 },
    { key: 'knowledge_depth', label: '知识深度', score: clamp(base - 4), maxScore: 100 },
    { key: 'logic', label: '逻辑性', score: clamp(base + 1), maxScore: 100 },
    { key: 'communication', label: '沟通表达', score: clamp(base + 2), maxScore: 100 },
    { key: 'role_fit', label: '岗位匹配度', score: clamp(base - 1), maxScore: 100 },
  ];

  const overallScore = Math.round(
    dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length,
  );

  const firstAdvice = state?.triggeredAdvices[0];
  const headlineAdvice =
    firstAdvice?.title ??
    (config.role === 'java_backend'
      ? '下次先说明你如何验证优化有效。'
      : '下次先交代定位指标，再展开优化手段。');

  const headlineBasis = firstAdvice?.quote
    ? `你在回答中提到「${firstAdvice.quote}」。这说明你能给出具体方向，但还缺少判断方案是否奏效的验证证据。`
    : candidateAnswers.length > 0
      ? `本场共完成 ${candidateAnswers.length} 轮作答，能围绕题目给出思路；但在边界条件和可验证的指标依据上还可以再补全一层。`
      : '本场尚未提交有效作答，建议至少完整回答 2 道主问题及其追问，再查看维度拆解。';

  const headlineNextStep =
    firstAdvice?.practice ??
    (config.role === 'java_backend'
      ? '再答时可以补两步：先说明如何查看执行计划，再说明怎样在相同条件下比较查询耗时。'
      : '再答时可以补两步：先说明如何用 Network 与 Performance 锁定耗时段，再说明优化前后对比哪些核心指标。');

  const strengths: string[] = [];
  if (candidateAnswers.length >= 2) {
    strengths.push('在追问环节能够顺着上一轮语境继续补充，而不是重新背诵概念。');
  }
  if (avgChars >= 55) {
    strengths.push('回答具备一定的分点意识，能把核心做法说清楚。');
  }
  if (strengths.length === 0) {
    strengths.push('已熟悉完整作答与追问流程，下次可以尝试拉长单个问题的展开深度。');
  }

  const improvements: ImprovementItem[] =
    state && state.triggeredAdvices.length > 0
      ? state.triggeredAdvices.slice(0, 3).map((item, idx) => ({
          id: `imp-${idx + 1}`,
          title: item.title,
          quote: item.quote,
          questionRef: item.questionRef,
          evidence: item.quote
            ? `回答中提到了「${item.quote}」，可进一步补充验证步骤与异常边界。`
            : '该题已给出基础判断，缺少定量观测手段或边界条件说明。',
          practice: item.practice,
        }))
      : [
          {
            id: 'imp-default-1',
            title: headlineAdvice,
            evidence: headlineBasis,
            practice: headlineNextStep,
          },
        ];

  return {
    sessionId,
    overallScore,
    headlineAdvice,
    headlineBasis,
    headlineNextStep,
    dimensions,
    strengths,
    improvements,
    isDemoReport: true,
    generatedAt: Date.now(),
  };
}
