---
kb_id: KB-WEB-FE
version: 2.0
post: Web 前端开发工程师
post_code: web_frontend
question_count: 20
updated: 2026-12-14
owner: 郑天琪
depends_on: 00_岗位能力模型与评分规范.md
change_note: 相对 v1 的两处替换——原 Q3「水平垂直居中」降级为 Q02 的追问（区分度接近 0），名额给 TypeScript；原 Q12「Vue vs React」区分度低，替换为工程化「Vite vs Webpack」。
---

# Web 前端题库 v2（结构化 · 含优秀回答范例）

## 使用说明（给后端同学）

1. 每题是一个独立 RAG 块，块首 YAML 为元数据；检索按 `type` / `module` / `competency` / `tags` 过滤，按 `question` + `variants` 做语义匹配。
2. 拼进提示词时**只拼命中题目的整块**，不要整篇塞入。
3. `must_hit` 是评分底线，`bonus_hit` 是加分点，`wrong_traps` 是必须纠偏的错误说法，`trick_question` 是反套路变形题（考生答得像背稿或与范例高度相似时抛出）。
4. 严禁把 `must_hit` / `bonus_hit` / `score_anchor` 原文念给考生。

---

## Q01 | HTML | 技术知识 | 难度 2

```yaml
id: WEB-FE-001
type: 技术知识
module: HTML
difficulty: 2
competency: F1
tags: [语义化, 无障碍, SEO, aria, 标签语义]
question: 什么是 HTML 语义化？为什么要语义化？
variants:
  - 全用 div 加 class 也能写页面，为什么还要语义标签？
  - 语义化和无障碍有什么关系？
must_hit:
  P1: 能说出至少 4 个标签及其使用场景（header 页头、nav 导航、main 唯一主内容、article 独立可分发内容、aside 附属信息、footer 页脚）
  P2: 三大收益分别说清：SEO 是让爬虫更好解析页面结构、无障碍是屏幕阅读器可跳转与键盘可达、可维护性是结构可读便于协作
  P3: 知道不能 div 堆砌，section 需要有标题，main 一个页面只应有一个
bonus_hit:
  P4: 语义标签表达不了时补 aria-label / role，且明确「原生语义优先于 aria」
  P5: 能举反例：用 div + onclick 替代 button 会丢失键盘可访问性与焦点管理
wrong_traps:
  - "语义化能直接提升搜索排名"
  - "语义化只是为了 SEO"
trick_question: 一个卡片列表该用 ul/li 还是 div？页面里出现多个 article 会不会和 main 冲突？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 语义化就是用「表达含义」的标签去写结构，而不是全用 div。比如页面头部用 header、导航用 nav、主体内容用 main、一篇可独立分发的文章用 article、侧边附属信息用 aside、底部用 footer。好处我一般说三个：一是 SEO，爬虫能更准地解析页面结构，知道哪块是正文、哪块是导航，但要注意它不是直接提升排名；二是无障碍，屏幕阅读器可以按 landmark 跳转，键盘用户也能快速定位；三是可维护性，别人看标签就知道结构，不用数 div 嵌套。另外 main 一个页面只应该有一个，section 最好带标题，否则语义就虚了。语义标签确实表达不了的时候才补 aria-label，能用原生标签就别用 aria 硬凑。

**评分锚点**

- 9-10：4 个以上标签带场景 + 三大收益都说到关键处 + 提到 main 唯一 / section 需标题 + 有 aria 或反例
- 7-8：标签与收益基本说对，能提到无障碍
- 5-6：只说「用有意义的标签，利于 SEO」，没有细节
- ≤4：答不出具体标签，或认为语义化只是换个名字

**追问链**

- T1（命中 P4）→ 「什么时候必须用 aria-label？举个例子。」
- T2（只答「用有意义的标签」）→ 「main 和 section 的区别是什么？页面能有几个 main？」
- T3（踩陷阱「提升排名」）→ 「语义化能直接让百度排名上升吗？如果不能，准确的说法是什么？」

**常见失分**：只会背三大好处，说不出具体标签和场景；把 SEO 说成「提升排名」。
**ASR 容错**：`语义化｜羽义化 / 语意化`；`aria｜阿瑞亚 / A R I A`；`section｜塞克身`

---

## Q02 | CSS | 技术知识 | 难度 2

```yaml
id: WEB-FE-002
type: 技术知识
module: CSS
difficulty: 2
competency: F1
tags: [盒模型, box-sizing, content-box, border-box, offsetWidth, 居中]
question: CSS 盒模型是什么？标准盒模型和怪异盒模型有什么区别？
variants:
  - box-sizing 两个值的区别？你项目里怎么设的？
  - 为什么设了 width:100% 加 padding 就出现横向滚动条？
must_hit:
  P1: 四层由内到外是 content / padding / border / margin
  P2: content-box 下 width 只等于内容宽，实际占位 = width + padding×2 + border×2；能给出算式（100 + 20×2 + 1×2 = 142px）
  P3: border-box 下 width = content + padding + border（不含 margin），用 box-sizing 切换，浏览器默认是 content-box
bonus_hit:
  P4: 工程上全局设置 * { box-sizing: border-box } 的意义：宽度就是最终占位宽，布局可预测
  P5: offsetWidth（含 border 与滚动条）/ clientWidth（含 padding、不含 border）/ scrollWidth（内容实际宽）的区别
wrong_traps:
  - "border-box 的 width 包含 margin"
  - "盒模型只影响宽度不影响高度"
trick_question: width:100% 的元素再加 padding，会不会出现横向滚动条？为什么？怎么改最省事？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 盒模型由内到外是 content、padding、border、margin 四层。区别在于 width 到底指哪一层。content-box 是浏览器默认值，width 只等于内容宽度，你再加 padding 和 border 会把盒子撑大：比如 width 100、padding 20、border 1，实际占位是 100 + 40 + 2 = 142px，所以经常出现「设了 100% 宽度还溢出」的问题。border-box 下 width 已经把 padding 和 border 算进去了，等于最终占位宽，但不包含 margin。所以工程上一般全局 `* { box-sizing: border-box }`，布局就变成所见即所得，不用到处减 padding。顺带一提，offsetWidth 包含 border 和滚动条，clientWidth 不含 border，取内容可视宽时别用错。

**评分锚点**

- 9-10：四层 + 两个模型 width 的含义 + 能给算式 + 说出工程实践 + 一个进阶 API
- 7-8：区别说清，能给出场景（100% 溢出）
- 5-6：知道一个含 padding 一个不含，讲不出 width 具体含义
- ≤4：分不清 width 指哪一层，或认为 border-box 含 margin

**追问链**

- T1（命中 P5）→ 「offsetWidth 和 clientWidth 差在哪？什么时候会不一样？」
- T2（只答定义）→ 「父元素宽 200px，子元素 width:100% 加 padding:10px，子元素实际占多宽？」
- T3（踩陷阱「含 margin」）→ 「border-box 的 width 包含 margin 吗？margin 在布局里怎么算？」

**常见失分**：分不清 width 指哪一层；不知道默认值是 content-box；说不出「100% + padding 溢出」的原因。
**ASR 容错**：`盒模型｜和模型 / 盒摸型`；`box-sizing｜box sizing`；`offsetWidth｜offset width`

---

## Q03 | TypeScript | 技术知识 | 难度 3

```yaml
id: WEB-FE-003
type: 技术知识
module: TypeScript
difficulty: 3
competency: F2
tags: [any, unknown, never, 泛型约束, 类型收窄, 类型守卫]
question: TypeScript 里 any、unknown、never 有什么区别？泛型约束怎么用？
variants:
  - any 和 unknown 到底选哪个？
  - 泛型为什么要加 extends 约束？
must_hit:
  P1: any 关闭类型检查，既能赋给任何类型，也能接收任何类型
  P2: unknown 是类型安全的 any，使用前必须先收窄（typeof / instanceof / 类型守卫 / 断言）
  P3: never 表示不可能有值（抛异常、死循环），是所有类型的子类型，常用于穷尽检查
bonus_hit:
  P4: 泛型约束 <T extends { id: number }> 的意义是保证调用时属性一定存在；能顺带说出 keyof 或泛型默认值
  P5: 用类型守卫（param is X）收窄联合类型，替代到处写 as 断言
wrong_traps:
  - "any 和 unknown 差不多"
  - "never 和 void 是一样的"
trick_question: 接口返回的 JSON 该用 any 还是 unknown？如果坚持 unknown，怎么安全地取到 data.list[0].name？
```

**优秀回答范例（参考 8-9 分，口语化）**

> any 是「关掉类型检查」，它既能赋值给任何类型，也能接收任何类型，用了它 TS 就不管你了。unknown 是类型安全的 any，什么值都能赋给它，但你不能直接用它，必须先收窄——比如 typeof 判断成 string、instanceof 判断成数组，或者用类型守卫函数，不然直接访问属性会编译报错。never 表示「不可能有值」，典型是函数抛异常或者死循环，它是所有类型的子类型，所以可以赋给任何类型；常用来做穷尽检查，switch 里所有分支都写了之后，default 里把变量赋给 never 就会提示你漏了分支。泛型约束我用 extends，比如 <T extends { id: number }>，保证传进来的类型一定有 id，不然函数体里访问 T.id 就编译不过。

**评分锚点**

- 9-10：三个类型定义准确 + unknown 的收窄方式 + never 的穷尽检查用途 + 泛型约束举例正确
- 7-8：any 与 unknown 区别说清，never 能说对一半
- 5-6：知道 any 是「随便写」，unknown 与 never 说不清
- ≤4：认为三者没区别，或 never 等于 void

**追问链**

- T1（命中 P2）→ 「unknown 具体怎么收窄？写一段你实际用过的代码。」
- T2（命中 P4）→ 「泛型约束和泛型默认值有什么区别？什么时候两个一起用？」
- T3（踩陷阱「any 和 unknown 差不多」）→ 「如果 unknown 和 any 一样，那 TS 为什么还要造一个 unknown？」

**常见失分**：只说「any 是任意类型」；说不出 unknown 必须收窄；never 与 void 混淆。
**ASR 容错**：`unknown｜安 no / unknown`；`never｜never`；`泛型｜饭型 / 范型`；`extends｜extends`

---

## Q04 | JavaScript | 技术知识 | 难度 3

```yaml
id: WEB-FE-004
type: 技术知识
module: JavaScript
difficulty: 3
competency: F2
tags: [闭包, 词法作用域, 防抖节流, 内存泄漏, 循环闭包]
question: 什么是闭包？有什么用处？有什么坑？
variants:
  - 闭包是怎么形成的？变量存在哪？
  - 为什么闭包会导致内存泄漏？
must_hit:
  P1: 函数能访问它定义时词法作用域里的变量，即使外层函数已经执行完
  P2: 用途：数据私有化、柯里化、防抖节流里保存 timer、模块模式
  P3: 坑：var 声明时循环里所有回调共享同一个变量（用 let 或 IIFE 每次创建新绑定解决）
bonus_hit:
  P4: 闭包变量保存在堆上的词法环境里，被引用就不会被 GC 回收
  P5: 真正泄漏的条件：闭包持有大对象、事件监听未解绑、定时器未清除
wrong_traps:
  - "闭包一定会导致内存泄漏"
  - "闭包就是函数里返回一个函数"
trick_question: 用闭包写一个「只初始化一次」的缓存函数，然后问：怎么让这个缓存能被主动释放？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 闭包本质是函数加上它定义时的词法环境：内层函数引用了外层函数的变量，即使外层函数已经 return 了，这些变量也不会被销毁，因为还被人引用着。用处挺多：做私有变量，外部只能通过我暴露的方法改；做柯里化；防抖节流里把 timer 存在闭包里，不会污染全局；还有以前的模块模式。坑主要是两个：一是 var 时代的循环闭包，所有回调共享同一个 i，最后都输出最后的值，用 let 或者 IIFE 每次创建新绑定就能解决；二是内存问题，但要说清楚——不是闭包一定泄漏，而是闭包延长了变量生命周期，如果它抱着一个大对象、或者注册了事件监听没解绑、定时器没清，那才会真泄漏。

**评分锚点**

- 9-10：形成机制 + 3 个用途 + var 循环闭包的成因与解法 + 泄漏条件说得准确
- 7-8：机制与用途说清，坑能举一个
- 5-6：能背定义，说不出变量为什么不被销毁
- ≤4：只会说「函数里返回函数」

**追问链**

- T1（命中 P2）→ 「防抖是怎么用闭包保存 timer 的？写一下核心几行。」
- T2（命中 P3）→ 「为什么 let 能解决循环闭包？它每次循环创建了什么？」
- T3（踩陷阱「一定泄漏」）→ 「那你写个闭包，它会泄漏吗？什么条件下才泄漏？」

**常见失分**：只背定义；把「闭包等于内存泄漏」当结论；说不出 let 为什么能解决。
**ASR 容错**：`闭包｜必包 / 闭包`；`柯里化｜颗粒化 / 柯里话`；`词法作用域｜词法作用玉`

---

## Q05 | JavaScript | 技术知识 | 难度 3

```yaml
id: WEB-FE-005
type: 技术知识
module: JavaScript
difficulty: 3
competency: F2
tags: [原型, 原型链, prototype, __proto__, instanceof, class]
question: 讲一讲原型和原型链。
variants:
  - prototype 和 __proto__ 有什么区别？
  - instanceof 是怎么判断的？
must_hit:
  P1: 构造函数有 prototype，实例内部的 [[Prototype]] 指向它（用 Object.getPrototypeOf 取，__proto__ 是历史访问器）
  P2: 属性查找沿原型链向上，一直到 Object.prototype，再往上为 null 才停止
  P3: 原型链是 JS 继承的基础，class 只是语法糖，底层仍是原型
bonus_hit:
  P4: instanceof 沿原型链判断；Function.__proto__ === Function.prototype（函数也是对象）
  P5: 原型上的 constructor 指回构造函数；多个实例共享同一个 prototype 对象，所以方法挂在 prototype 上可以复用
wrong_traps:
  - "__proto__ 就是 prototype"
  - "class 没有原型链"
trick_question: Object.create(null) 创建的对象能调 toString 吗？为什么？怎么判断它没有原型？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 每个构造函数身上有个 prototype 属性，它是个对象；实例创建时内部会有一个 [[Prototype]] 指向这个对象，平时用 Object.getPrototypeOf 取，__proto__ 只是历史遗留的访问器。访问属性时，先看自己身上有没有，没有就顺着 [[Prototype]] 往上找，一直找到 Object.prototype，再往上就是 null，这就是原型链。它其实就是 JS 的继承机制：把公共方法挂在 prototype 上，所有实例共享一份，不用每个实例都复制。instanceof 就是沿这条链判断构造函数的 prototype 在不在链上。class 是语法糖，编译后还是这套东西，只不过不能直接改。也正因为如此，Object.create(null) 创建的对象没有原型链，调 toString 会直接报错。

**评分锚点**

- 9-10：prototype / [[Prototype]] / constructor 三者关系准确 + 查找终止条件 + instanceof 原理 + 加减分点任一项
- 7-8：能说清链式查找与继承用途，术语基本正确
- 5-6：知道「找不到就往上一层找」，但 __proto__ 与 prototype 混用
- ≤4：说不清两者区别，或认为 class 与原型无关

**追问链**

- T1（命中 P4）→ 「手写一个 instanceof，核心思路是什么？」
- T2（只答「往上一层找」）→ 「为什么方法要挂在 prototype 上，而不是写在构造函数里？」
- T3（踩陷阱「__proto__ 就是 prototype」）→ 「实例的 __proto__ 和构造函数的 prototype 是同一个东西吗？谁指向谁？」

**常见失分**：__proto__ 与 prototype 混为一谈；不知道查找终点是 null；说不出挂 prototype 的收益。
**ASR 容错**：`原型链｜圆形链 / 原型莲`；`prototype｜prototype / 原型`；`instanceof｜instance of`

---

## Q06 | JavaScript | 技术知识 | 难度 4

```yaml
id: WEB-FE-006
type: 技术知识
module: JavaScript
difficulty: 4
competency: F2
tags: [事件循环, 宏任务, 微任务, Promise, await, 渲染]
question: 什么是事件循环？宏任务和微任务的执行顺序是什么？
variants:
  - Promise 和 setTimeout 哪个先执行？为什么？
  - async/await 是怎么被调度的？
must_hit:
  P1: JS 单线程，靠事件循环调度异步任务
  P2: 顺序是：同步代码（属于当前宏任务）执行完 → 清空所有微任务 → 浏览器可能渲染 → 取下一个宏任务
  P3: Promise.then / queueMicrotask 是微任务；setTimeout / setInterval / 事件回调是宏任务
bonus_hit:
  P4: await 后面的代码等价于 then 的回调，进入微任务队列
  P5: Node 与浏览器有差异：process.nextTick 优先于 Promise，setImmediate 在 check 阶段执行
wrong_traps:
  - "微任务永远先于宏任务"
  - "setTimeout(fn, 0) 会立刻执行"
trick_question: 给一段 async/await + setTimeout + Promise 混合的代码，说出输出顺序并逐行解释。
```

**优秀回答范例（参考 8-9 分，口语化）**

> JS 是单线程，靠事件循环把异步任务排队执行。准确顺序是：先执行同步代码，它本身属于当前这个宏任务；同步执行完，把微任务队列清空；然后浏览器可能渲染；再取下一个宏任务。所以不是「微任务永远先于宏任务」，而是「当前宏任务结束后一定先清微任务」。Promise.then、queueMicrotask 是微任务，setTimeout、setInterval、点击事件是宏任务。async/await 的话，await 后面的代码相当于 then 的回调，也进微任务。所以 `Promise.resolve().then()` 一定比 `setTimeout(..., 0)` 先打印，哪怕 setTimeout 写在前。Node 里还有一点不一样，process.nextTick 比 Promise 更优先，setImmediate 在 check 阶段跑。

**评分锚点**

- 9-10：顺序表述准确（宏任务→清微任务→渲染）+ 分类正确 + await 或 Node 差异加分
- 7-8：知道先微后宏，能举 Promise vs setTimeout
- 5-6：只背「先微任务后宏任务」，说不清渲染时机
- ≤4：顺序说反，或认为 setTimeout 0 会立即执行

**追问链**

- T1（命中 P5）→ 「Node 里 process.nextTick 和 Promise.then 谁先？为什么这么设计？」
- T2（只背结论）→ 「微任务为什么必须在渲染之前清空？如果微任务里再产生微任务会怎样？」
- T3（踩陷阱「setTimeout 先」）→ 「setTimeout 写在前面，为什么输出反而在后面？」

**常见失分**：顺序背成「同步→宏→微」；说不出渲染发生的时机；不知道 await 的调度位置。
**ASR 容错**：`事件循环｜事件寻环 / 事件循环`；`微任务｜微任物`；`setTimeout｜set time out`

---

## Q07 | JavaScript | 技术知识 | 难度 3

```yaml
id: WEB-FE-007
type: 技术知识
module: JavaScript
difficulty: 3
competency: F2
tags: [this, 箭头函数, call, apply, bind, 严格模式]
question: this 的指向有哪几种情况？怎么改变？
variants:
  - 箭头函数和普通函数的 this 有什么区别？
  - call、apply、bind 有什么不同？
must_hit:
  P1: 五种情况：默认调用（非严格指向 window、严格指向 undefined）、对象方法（指向调用者）、显式绑定（call/apply/bind）、new（指向新对象）、箭头函数（取外层词法 this）
  P2: 箭头函数没有自己的 this，call/apply/bind 都改不了
  P3: call/apply 立即执行、区别在参数传递形式；bind 返回新函数，还能预置参数
bonus_hit:
  P4: bind 之后的 this 不可再改，但用 new 调用时以 new 为准
  P5: 经典丢 this 场景：把对象方法当回调传给 setTimeout 或事件监听
wrong_traps:
  - "箭头函数的 this 可以用 call 改"
  - "new 一定不会影响 bind 过的 this"
trick_question: 把 obj.method 传给 setTimeout 后 this 为什么丢了？说出三种修法及各自代价。
```

**优秀回答范例（参考 8-9 分，口语化）**

> this 的指向看调用方式，不看定义位置。普通调用时，非严格模式指向 window，严格模式是 undefined；作为对象方法调用，指向点前面的那个对象；用 call、apply、bind 显式指定；用 new 则指向新创建的对象；箭头函数比较特殊，它没有自己的 this，取的是定义时外层作用域的 this，而且用 call、apply 都改不了。call 和 apply 都是立即执行，区别只是参数一个是逐个传、一个是数组；bind 不执行，返回一个新函数，还能预置参数。实际最容易踩的是丢 this：把 obj.method 直接传给 setTimeout，调用时变成了普通调用，this 就没了，解决办法是 bind、箭头函数包一层，或者用闭包保存 self。

**评分锚点**

- 9-10：五种情况齐全 + 严格模式差异 + 箭头函数不可改 + 丢 this 场景与解法
- 7-8：能说清普通/对象/new/箭头四类，call 与 bind 区别正确
- 5-6：只知道「谁调用指向谁」，箭头函数说不清
- ≤4：认为箭头函数的 this 能被 call 改

**追问链**

- T1（命中 P1）→ 「严格模式下 this 为什么是 undefined？这是好事还是坑？」
- T2（只答「谁调用指向谁」）→ 「new 的优先级比 bind 高还是低？怎么验证？」
- T3（踩陷阱「箭头能改」）→ 「`const f = () => this`，`f.call({a:1})` 里的 this 是什么？」

**常见失分**：漏 strict 模式；说不出箭头函数 this 的来源；只会说「call/apply 差不多」。
**ASR 容错**：`this｜this / 贼斯`；`箭头函数｜箭头含数`；`bind｜bind / 绑定`

---

## Q08 | 浏览器 | 技术知识 | 难度 3

```yaml
id: WEB-FE-008
type: 技术知识
module: 浏览器
difficulty: 3
competency: F4
tags: [跨域, 同源策略, CORS, 预检, 反向代理, JSONP]
question: 什么是跨域？有哪些解决方式？
variants:
  - 为什么本地开发要用 proxy？
  - CORS 报错到底是谁拦下来的？
must_hit:
  P1: 同源策略：协议、域名、端口任一不同即跨域，由浏览器执行；服务端之间的调用不受限制
  P2: CORS 是主流方案：服务端返回 Access-Control-Allow-Origin 等响应头
  P3: 其他方案：开发期 devServer proxy、生产环境 Nginx 反向代理、JSONP（仅支持 GET）
bonus_hit:
  P4: 非简单请求会先发 OPTIONS 预检（自定义 header、PUT/DELETE、Content-Type 不属于三种安全值）
  P5: 要带 cookie 时 Allow-Origin 不能写 *，必须是具体源且 Allow-Credentials: true
wrong_traps:
  - "JSONP 支持 POST"
  - "跨域是服务器拒绝了请求"
trick_question: 前端调自家 BFF 不跨域，BFF 去调第三方接口却报跨域，这个跨域是谁拦的？怎么解决？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 跨域是浏览器同源策略导致的：协议、域名、端口只要有一个不同就算跨域，注意是浏览器在拦，服务端之间的 HTTP 调用没有跨域这回事。主流解法是 CORS，服务端返回 Access-Control-Allow-Origin，复杂请求之前浏览器还会先发一个 OPTIONS 预检，看服务端允不允许这些方法和头部；开发环境我一般用 devServer 的 proxy，生产用 Nginx 反向代理，让请求变成同源；JSONP 是老方案，靠 script 标签，只能 GET，现在基本不用了。另外要带 cookie 时，Allow-Origin 不能写 *，必须写具体域名并且允许凭证，否则浏览器会拒收。

**评分锚点**

- 9-10：同源判定 + 浏览器执行这一关键认知 + CORS 与代理 + 预检或凭证细节
- 7-8：三要素说对，能给出 CORS 和代理两种方案
- 5-6：只会说 JSONP 或「加个 Access-Control-Allow-Origin」
- ≤4：认为跨域是服务端限制，或 JSONP 支持 POST

**追问链**

- T1（命中 P4）→ 「什么情况下会触发预检？预检结果能缓存吗？」
- T2（只答 CORS）→ 「生产环境不改服务端代码，还有什么办法？代价是什么？」
- T3（踩陷阱「服务器拒绝」）→ 「那为什么用 Postman 调同一个接口就不报跨域？」

**常见失分**：认为跨域是服务端拦的；只会 JSONP；不知道预检与凭证限制。
**ASR 容错**：`跨域｜跨玉`；`CORS｜C O R S / 靠斯`；`预检｜预减 / 预检请求`

---

## Q09 | 浏览器 | 技术知识 | 难度 3

```yaml
id: WEB-FE-009
type: 技术知识
module: 浏览器
difficulty: 3
competency: F4
tags: [渲染流程, DOM, CSSOM, 重排重绘, defer, async]
question: 从输入 URL 到页面显示，中间发生了什么？
variants:
  - 页面渲染的完整流程讲一下
  - 为什么 JS 会阻塞页面渲染？
must_hit:
  P1: 网络阶段：DNS 解析 → TCP 连接 → TLS（HTTPS）→ 发 HTTP 请求 → 接收响应
  P2: 解析阶段：HTML 解析成 DOM，CSS 解析成 CSSOM，两者并行构建
  P3: 渲染阶段：DOM + CSSOM → 渲染树 → 布局（算位置尺寸）→ 绘制 → 合成
bonus_hit:
  P4: JS 阻塞 HTML 解析（defer 延后执行、async 下载完立即执行）；CSS 阻塞渲染但不阻塞解析
  P5: 重排改几何属性、重绘只改外观；transform / opacity 可走合成层，跳过前两步
wrong_traps:
  - "DOM 和 CSSOM 是串行构建的"
  - "重排和重绘是同一件事"
trick_question: 首屏白屏该怎么省时间？至少说出两个可量化的改动。
```

**优秀回答范例（参考 8-9 分，口语化）**

> 分三段。网络段：先 DNS 解析拿 IP，再 TCP 三次握手，HTTPS 还要 TLS 握手，然后发 HTTP 请求、拿响应。解析段：HTML 一边下载一边解析成 DOM，CSS 同时解析成 CSSOM，这两个是并行的。渲染段：DOM 和 CSSOM 合成渲染树，然后布局算位置和大小，再绘制，最后合成上屏。这里有两个关键点：JS 会阻塞 HTML 解析，所以脚本一般放底部或者用 defer、async；CSS 会阻塞渲染但不阻塞解析，所以关键 CSS 最好内联。另外重排是几何变化、重绘只是外观变化，用 transform 和 opacity 能走合成层，跳过重排重绘。

**评分锚点**

- 9-10：三阶段完整 + 并行构建 + 阻塞关系 + 重排重绘区别
- 7-8：流程说得全，能提到 JS 阻塞解析
- 5-6：只说「请求服务器然后渲染」，缺阶段划分
- ≤4：答不出渲染树/布局/绘制

**追问链**

- T1（命中 P4）→ 「defer 和 async 的执行时机差在哪？什么时候必须用 defer？」
- T2（命中 P5）→ 「哪些操作一定会触发重排？怎么批量修改样式减少重排？」
- T3（只答「请求服务器」）→ 「响应回来之后，浏览器第一步做什么？」

**常见失分**：只有网络段没有渲染段；把 DOM 与 CSSOM 说成串行；重排重绘混为一谈。
**ASR 容错**：`渲染树｜渲染术 / 渲染树`；`重排｜重拍`；`defer｜defer / 延迟`

---

## Q10 | 浏览器 | 技术知识 | 难度 3

```yaml
id: WEB-FE-010
type: 技术知识
module: 浏览器
difficulty: 3
competency: F4
tags: [强缓存, 协商缓存, Cache-Control, ETag, 304, no-cache]
question: 强缓存和协商缓存有什么区别？
variants:
  - Cache-Control 和 ETag 分别管什么？
  - 304 是什么？能不能不返回内容？
must_hit:
  P1: 强缓存看 Cache-Control / Expires，命中后不发请求，直接用本地副本
  P2: 协商缓存看 ETag / Last-Modified，会发请求校验，未变化返回 304 用本地副本
  P3: Cache-Control 优先级高于 Expires；ETag 比 Last-Modified 更精确（内容级而非时间级）
bonus_hit:
  P4: no-cache 是每次都要去校验、no-store 才是完全不存；能顺带说出 must-revalidate / s-maxage
  P5: Network 面板的 from disk cache / from memory cache；工程实践是静态资源带 hash + 长 max-age，index.html 不缓存
wrong_traps:
  - "no-cache 是不缓存"
  - "协商缓存不发起请求"
trick_question: 新版本发布后用户还看到旧页面，你会怎么设计缓存策略？index.html 该不该缓存？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 强缓存是不发请求的：响应头 Cache-Control 或 Expires 没过期，浏览器直接用本地副本，速度最快。协商缓存要发请求：带 If-None-Match 或 If-Modified-Since 去问服务器，没变就返回 304，浏览器继续用本地的那份，省的是响应体不是请求。区别就在这：强缓存连请求都不发，协商缓存一定发。优先级上 Cache-Control 高于 Expires，ETag 比 Last-Modified 精确，因为它是内容指纹，而 Last-Modified 只到秒级、还可能是文件复制导致时间变了内容没变。这里有个高频误区：no-cache 不是不缓存，是每次都要校验；完全不存是 no-store。工程上我一般静态资源文件名带 hash 配一年 max-age，index.html 设 no-cache，这样发版能立刻生效。

**评分锚点**

- 9-10：是否发请求说清 + 四个头的作用 + 优先级 + no-cache/no-store 或工程实践
- 7-8：两类缓存区别正确，能说出 304
- 5-6：知道强缓存快，说不清哪个发请求
- ≤4：把 no-cache 说成不缓存，或认为协商缓存不发请求

**追问链**

- T1（命中 P4）→ 「no-cache 和 no-store 哪个更狠？什么场景必须用 no-store？」
- T2（命中 P3）→ 「既然 ETag 更准，为什么很多服务只给 Last-Modified？集群下 ETag 有什么坑？」
- T3（踩陷阱「协商不发请求」）→ 「协商缓存如果连请求都不发，服务器怎么知道内容变没变？」

**常见失分**：分不清是否发请求；no-cache 解释错；不知道 ETag 的集群不一致问题。
**ASR 容错**：`协商缓存｜鞋商缓存 / 协商缓存`；`ETag｜E tag / 伊tag`；`no-store｜no store`

---

## Q11 | 框架 | 技术知识 | 难度 4

```yaml
id: WEB-FE-011
type: 技术知识
module: 框架
difficulty: 4
competency: F3
tags: [Vue响应式, Proxy, defineProperty, 依赖收集, React更新机制, ref, reactive]
question: Vue 的响应式原理是什么？它和 React 的更新机制有什么本质区别？
variants:
  - Vue2 和 Vue3 响应式实现有什么区别？
  - 为什么 Vue 不需要 shouldComponentUpdate？
must_hit:
  P1: Vue2 用 Object.defineProperty 劫持 getter/setter，getter 里收集依赖（Dep），setter 里通知 Watcher 更新
  P2: Vue2 的缺陷：新增/删除属性、数组下标赋值不触发更新（靠 $set 和重写 7 个数组方法补）
  P3: Vue3 改用 Proxy 拦截整个对象，天然支持新增/删除、数组索引、Map/Set
bonus_hit:
  P4: 本质区别：Vue 是组件级依赖收集（改哪个数据知道谁在用）；React 是 setState 后自顶向下 re-render，靠 memo/useMemo 手动优化
  P5: ref 用 .value 且基本类型也能响应；reactive 只对对象有效，解构会丢响应性（需 toRefs）
wrong_traps:
  - "Proxy 比 defineProperty 快所以 Vue3 更快"
  - "reactive 解构后仍然响应"
trick_question: reactive 对象解构之后为什么失去响应？怎么保持？Vue2 里 this.list[0] = x 为什么不会更新？
```

**优秀回答范例（参考 8-9 分，口语化）**

> Vue2 是用 Object.defineProperty 把 data 里每个属性改写成 getter/setter，getter 里做依赖收集，谁读了我就记下来，setter 里通知 Watcher 去更新。它的短板很明显：新增属性、删除属性、直接改数组下标都不会触发，所以 Vue2 提供了 $set，还重写了 7 个数组方法。Vue3 换成 Proxy 代理整个对象，新增、删除、数组索引、Map/Set 都能拦到，所以这些坑基本没了。和 React 的本质区别是更新粒度：Vue 是组件级依赖收集，改了哪个数据能精确知道哪个组件用了它；React 是 setState 之后从该组件开始自顶向下 re-render，需要 memo、useMemo 手动挡掉不必要的渲染。所以 Vue 一般不写 shouldComponentUpdate，React 里这个优化是必要的。

**评分锚点**

- 9-10：两代实现 + 依赖收集时机 + Vue2 三个缺陷 + 与 React 的更新粒度差异
- 7-8：说清 defineProperty 与 Proxy 的区别，能说出 Vue2 至少一个缺陷
- 5-6：只会说「数据变了视图更新」「Vue3 用 Proxy」
- ≤4：实现机制讲错，或认为 Proxy 只是性能优化

**追问链**

- T1（命中 P4）→ 「Vue 的依赖收集发生在什么时机？为什么说它是组件级的？」
- T2（命中 P5）→ 「reactive 解构为什么丢响应？toRefs 做了什么？」
- T3（踩陷阱「Proxy 更快」）→ 「Proxy 到底比 defineProperty 强在哪？是性能还是能力？」

**常见失分**：只说「数据劫持」不说依赖收集；把 Proxy 当性能优化；不知道数组方法被重写。
**ASR 容错**：`响应式｜响映式`；`Proxy｜proxy / 普若克西`；`reactive｜reactive / 瑞爱克提夫`；`defineProperty｜define property`

---

## Q12 | 工程化 | 技术知识 | 难度 3

```yaml
id: WEB-FE-012
type: 技术知识
module: 工程化
difficulty: 3
competency: F5
tags: [Vite, Webpack, ESM, 构建工具, 依赖预构建, 热更新, TreeShaking]
question: Vite 为什么比 Webpack 启动快？两者在生产构建上有什么差别？
variants:
  - Vite 的原理是什么？它真的不用打包吗？
  - 老项目迁移 Vite 会踩什么坑？
must_hit:
  P1: Webpack 启动时要先做完整依赖分析并打包出 bundle，项目越大启动越慢
  P2: Vite 开发环境用浏览器原生 ESM 按需编译，请求到哪个模块才编译哪个，启动接近瞬时
  P3: Vite 生产构建仍然用 Rollup 打包，开发和生产是两套机制
bonus_hit:
  P4: 依赖预构建（esbuild）把 CommonJS 转成 ESM 并合并请求，解决大量小文件请求
  P5: 热更新：Vite 基于 ESM 精确失效单个模块；Webpack HMR 需沿依赖链重建；能顺带说出 Tree Shaking 依赖 ESM 的静态分析
wrong_traps:
  - "Vite 生产环境也是按需编译"
  - "Vite 的打包产物一定比 Webpack 小"
trick_question: 老项目迁 Vite 会踩什么坑？请说出至少两个具体问题和一个解决办法。
```

**优秀回答范例（参考 8-9 分，口语化）**

> 差别在开发阶段的思路。Webpack 启动时先把整个依赖图分析完、打包成 bundle 再起 dev server，项目一大，光启动就要几十秒。Vite 反过来：开发环境利用浏览器原生支持 ESM，浏览器请求哪个模块才编译哪个，所以启动几乎是秒开；它还会做依赖预构建，用 esbuild 把 CommonJS 的包转成 ESM 并合并请求，避免一个库发几百个请求。但要注意，Vite 生产构建还是用 Rollup 打包的，不是按需编译，所以两个工具的差别主要在执行时机，不是最终产物形态。热更新上 Vite 也更精确，改一个文件只失效那个模块，Webpack 要沿依赖链重建。

**评分锚点**

- 9-10：两套机制说清 + 明确生产用 Rollup + 预构建或热更新细节 + 迁移坑
- 7-8：能说清 ESM 按需编译与预先打包的差别
- 5-6：只知道「Vite 快」，说不出为什么
- ≤4：认为 Vite 生产环境也按需编译

**追问链**

- T1（命中 P4）→ 「依赖预构建解决了什么问题？不预构建会看到什么现象？」
- T2（命中 P3）→ 「Vite 开发和生产机制不一样，会带来什么风险？怎么避免？」
- T3（踩陷阱「生产也按需」）→ 「如果 Vite 生产也按需编译，那线上首屏会怎样？」

**常见失分**：只会说「Vite 快」；不知道生产仍打包；说不出为什么 ESM 能按需加载。
**ASR 容错**：`Vite｜vite / 维特`；`Webpack｜web pack / 外布派克`；`Rollup｜roll up`；`ESM｜E S M`

---

## Q13 | 项目设计 | 项目深挖 | 难度 3

```yaml
id: WEB-FE-013
type: 项目深挖
module: 项目设计
difficulty: 3
competency: F6
tags: [STAR, 项目架构, 组件拆分, 工程化, 个人贡献, 量化]
question: 挑一个你做得最深的项目，讲讲架构和你负责的部分。
variants:
  - 你这个项目用了什么技术栈？为什么这么选？
  - 你在项目里具体写了哪些页面？
must_hit:
  P1: 业务场景与用户量（什么系统、多少用户、什么规模）
  P2: 明确负责范围（哪几个页面或组件、几人协作、你占多少工作量）
  P3: 工程化实践具体到一项（构建配置、代码规范、CI、组件库、埋点）
  P4: 量化结果（首屏时间、包体积、错误率、需求交付周期）
bonus_hit:
  P5: 主动讲取舍（为什么不用某个更重的方案，代价是什么）
  P6: 能说清系统边界（和谁对接、接口失败或超时怎么降级）
wrong_traps:
  - "把团队成果全说成自己做的，一追问细节就露馅"
  - "只讲页面长什么样，不讲架构与技术选型"
trick_question: 你这个页面最大的组件多少行？为什么这么拆？如果让你重拆一次会怎么拆？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 我做的是校园二手交易平台的前端，大概日活三四百，主要是学生发闲置和站内私信。我负责商品列表、详情和发布三个页面，加上公共组件库里的图片上传和骨架屏，粗略算是前端两个人的一半工作量。技术栈是 Vue3 + Vite + Pinia，选 Vite 是因为冷启动要快，我们经常要重启；Pinia 是因为它的 store 是模块化的，商品和用户两个域不互相污染。工程化上我配了 ESLint + prettier 的提交前检查，还有路由级懒加载，首屏主包从 800KB 降到 320KB。列表页我做了虚拟滚动和图片懒加载，滚动时的掉帧从明显变成基本感知不到。最麻烦的其实是图片上传的并发和压缩，这块我单独写了个 hook。

**评分锚点**

- 9-10：场景与用户量 + 边界清楚 + 工程化具体 + 量化 + 有取舍或难点
- 7-8：职责与设计说清，有一个具体工程化点
- 5-6：能把项目讲明白，但全是页面功能，个人贡献模糊
- ≤4：流水账，说不清自己写了什么

**追问链**

- T1（命中 P4）→ 「主包从 800KB 降到 320KB 是怎么测的？拆成了哪几个 chunk？」
- T2（只讲功能）→ 「挑一个你写的组件，讲讲 props 怎么设计、状态放哪、异常怎么处理。」
- T3（疑似夸大）→ 「如果用户量涨十倍，你这个前端最先撑不住的是哪一块？」

**常见失分**：把团队成果说成个人；只有功能没有设计；没有量化。
**ASR 容错**：`Pinia｜pinia / 皮尼亚`；`首屏｜手屏`；`懒加载｜懒夹载`

---

## Q14 | 问题排查 | 项目深挖 | 难度 3

```yaml
id: WEB-FE-014
type: 项目深挖
module: 问题排查
difficulty: 3
competency: F6
tags: [DevTools, 断点, Network, Performance, sourcemap, 复盘]
question: 你排查过最难的一个前端 bug 是什么？怎么定位的？
variants:
  - 线上白屏你会怎么查？
  - 有没有遇到过只在某些手机上出现的 bug？
must_hit:
  P1: 现象与影响面（哪些用户/浏览器/机型，什么时候开始）
  P2: 复现路径（能否稳定复现、是否只在特定条件下出现）
  P3: 定位手段：DevTools 断点、Network、Performance、Memory 快照、二分注释代码
  P4: 根因，且能解释「为什么只在特定条件下出现」
bonus_hit:
  P5: 线上问题定位（sourcemap 还原压缩代码 + 错误监控平台堆栈）
  P6: 复盘与加固（补单测、加监控告警、写规范）
wrong_traps:
  - "最后只说『百度一下解决了』或『重启就好了』"
  - "没有根因，只有结论"
trick_question: 你怎么证明根因就是它，而不是碰巧那一次就好了？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 有个页面在 iOS Safari 上偶发白屏，安卓正常，本地也复现不了。我先确认影响面：只有 iOS 15 以下、而且是从微信里打开才出现，量大概是千分之几。然后用真机连 Safari 远程调试，发现报错是 `SyntaxError: Unexpected token`，定位到某个第三方 SDK 用了可选链，而低版本内核不支持。进一步看构建配置，发现 babel 的 targets 把 iOS 15 排除了，所以没降级。根因是 browserslist 配置和实际用户机型不匹配，加上这个 SDK 是动态注入的，绕过了主包的转译。修法是补 targets、加 polyfill、并给动态脚本加 try/catch 兜底。之后我把真实用户 UA 分布拉出来重设了 browserslist，还接了个错误监控，白屏能直接看到堆栈。

**评分锚点**

- 9-10：现象-复现-手段-根因-加固闭环 + 工具有具体用法 + 根因能解释触发条件
- 7-8：能说清排查路径与根因，复盘稍弱
- 5-6：能讲过程但手段单一（只会看 Console）
- ≤4：只说「问人/百度解决了」

**追问链**

- T1（命中 P4）→ 「你怎么证明根因就是它？有没有可能是时间上巧合？」
- T2（命中 P5）→ 「线上代码是压缩过的，你怎么还原到具体哪一行？」
- T3（只答「重启好了」）→ 「刷新能恢复说明什么？你怎么保证它不复发？」

**常见失分**：没有根因只有现象；工具只会报名字；缺复盘。
**ASR 容错**：`sourcemap｜source map / 索斯麦普`；`DevTools｜dev tools`；`堆栈｜对站`

---

## Q15 | 优化改进 | 项目深挖 | 难度 4

```yaml
id: WEB-FE-015
type: 项目深挖
module: 优化改进
difficulty: 4
competency: F5
tags: [性能优化, LCP, Lighthouse, 首屏, 包体积, 懒加载, 关键CSS]
question: 如何优化前端页面加载速度？
variants:
  - 首屏很慢，你会按什么顺序优化？
  - 怎么衡量优化有没有效？
must_hit:
  P1: 先测量再优化：用 Lighthouse 或 Performance 面板定位瓶颈，而不是凭感觉堆方案
  P2: 四类手段：网络（CDN、HTTP2、gzip/brotli）、资源（图片压缩与懒加载、字体裁剪）、代码（Tree Shaking、路由懒加载、拆分第三方）、渲染（关键 CSS 内联、避免长任务）
  P3: 指标要具体：LCP < 2.5s、FCP、CLS < 0.1、TBT
bonus_hit:
  P4: 给出一组真实的前后对比数据（如 LCP 4.1s → 1.9s，主包 1.2MB → 380KB）
  P5: 能说出优化优先级判断（先降传输量还是先解渲染阻塞，取决于瓶颈在哪）
wrong_traps:
  - "把虚拟列表当成加载优化"
  - "所有资源一律懒加载（首屏图也被懒加载）"
trick_question: 首页 LCP 4.2s，你只有 30 分钟，按顺序说出你会做什么、看什么数据。
```

**优秀回答范例（参考 8-9 分，口语化）**

> 我一定先测量。用 Lighthouse 跑一遍，Performance 面板录一次，看 LCP 卡在哪个阶段：是 TTFB 慢、还是首屏图太大、还是主线程被长任务占着。我们项目当时 LCP 是 4.1 秒，定位到两个原因：首屏 banner 是一张 1.8MB 的 PNG，主包 1.2MB 里有一半是没拆开的第三方库。改了三件事：图片转 WebP 加响应式尺寸加懒加载，传输量降了大概 60%；路由改成懒加载、第三方库按需引入，首包降到 380KB；关键 CSS 内联，避免首屏等样式。做完 LCP 到 1.9 秒。指标我一般看 LCP、FCP、CLS 和 TBT，CLS 容易被忽略，图片不写宽高就会抖。

**评分锚点**

- 9-10：测量优先 + 四类手段 + 具体指标与目标值 + 一组前后数据
- 7-8：手段分类清楚，能提到指标或工具
- 5-6：只能堆名词（CDN、懒加载、Tree Shaking），说不出怎么测
- ≤4：名词都说不全，或没有测量意识

**追问链**

- T1（命中 P2）→ 「首屏图片该不该懒加载？什么情况下不能懒加载？」
- T2（命中 P3）→ 「CLS 是什么？哪些写法会让它变差？」
- T3（只堆名词）→ 「你说加 CDN，但如果瓶颈在 JS 执行，加 CDN 有用吗？」

**常见失分**：没有测量；把运行时优化混进加载优化；说不出指标名。
**ASR 容错**：`LCP｜L C P / 艾尔西皮`；`Lighthouse｜light house / 灯塔`；`首屏｜手屏`

---

## Q16 | 兼容性 | 场景题 | 难度 3

```yaml
id: WEB-FE-016
type: 场景题
module: 兼容性
difficulty: 3
competency: F5
tags: [兼容性, 特性检测, polyfill, browserslist, 移动端适配, 降级]
question: 某个浏览器上样式错乱或功能失效，你会怎么排查？
variants:
  - 用户反馈「我的手机上页面是乱的」，你怎么处理？
  - 怎么系统性避免兼容问题？
must_hit:
  P1: 先确认环境（UA、浏览器版本、机型、是否内嵌 WebView），区分是 CSS 不生效还是 JS 报错
  P2: 对比 computed style 与预期，查兼容性表（Can I Use / MDN），再决定降级还是 polyfill
  P3: 给出至少一种兜底方案（特性检测、渐进增强、polyfill 按需加载）
bonus_hit:
  P4: 系统化预防：browserslist + Autoprefixer + Babel 统一目标浏览器，真机 / 云真机测试
  P5: 移动端常见坑：iOS 100vh 问题、1px 边框、300ms 点击延迟、键盘弹起导致 fixed 错位
wrong_traps:
  - "加 -webkit- 前缀能解决所有兼容问题"
  - "兼容问题只能靠换浏览器规避"
trick_question: iOS 上 100vh 为什么会导致底部被截？你有几种修法，各自代价是什么？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 我先问清环境：什么机型、什么系统版本、是浏览器还是微信内嵌的 WebView，因为很多问题只在特定内核出现。拿到 UA 之后先判断方向：是样式错乱还是功能报错。样式问题我会打开远程调试，对比 computed style 和预期，看是属性没生效还是被覆盖；功能问题看 Console 报错，通常是用了该内核不支持的语法或 API。查到具体特性再去 Can I Use 确认，能降级就降级，不能降级就按需 polyfill，而不是全量引入。预防上我用 browserslist 对齐目标浏览器，配合 Autoprefixer 和 Babel，另外移动端有几个固定坑要心里有数：iOS 的 100vh 会被地址栏影响、1px 边框要 transform 缩放、键盘弹起会让 fixed 元素错位。

**评分锚点**

- 9-10：确认环境→定位方向→查证→降级/兜底 完整链路 + 系统性预防 + 移动端具体坑
- 7-8：有排查顺序，能给 polyfill 方案
- 5-6：只知道「用 Can I Use 查一下」
- ≤4：只说「换浏览器」或「加前缀」

**追问链**

- T1（命中 P5）→ 「iOS 100vh 的问题怎么解？dvh 有什么兼容风险？」
- T2（命中 P2）→ 「你怎么判断是 CSS 特性不支持，还是选择器优先级被覆盖了？」
- T3（踩陷阱「加前缀」）→ 「加前缀解决的是什么层面的问题？JS API 缺失它管得了吗？」

**常见失分**：没有确认环境就下结论；只会 polyfill 不知道特性检测；说不清移动端具体坑。
**ASR 容错**：`browserslist｜browsers list`；`polyfill｜poly fill / 泡利费尔`；`WebView｜web view`

---

## Q17 | 协作开发 | 场景题 | 难度 3

```yaml
id: WEB-FE-017
type: 场景题
module: 协作开发
difficulty: 3
competency: F6
tags: [接口契约, Mock, adaptor, 联调, 类型定义, 版本管理]
question: 后端接口还没好，前端怎么开工？接口字段后来改了怎么办？
variants:
  - 前后端并行开发，你怎么保证不互相等？
  - 后端把字段名改了，你怎么让改动最小？
must_hit:
  P1: 契约先行：先用 OpenAPI / Apifox / YAPI 把接口字段定下来，再各写各的
  P2: Mock 独立开发：用 MSW 或 Mock.js 拦截请求返回假数据，前端不依赖后端启动
  P3: 字段变更只改一处：统一 api 层 + adaptor 做字段映射 + TS 类型兜底
bonus_hit:
  P4: 联调期用 devServer 代理解决跨域与环境切换；用环境变量区分 mock / dev / prod
  P5: 接口变更走文档版本与评审，拒绝口头改，避免「改完没人知道」
wrong_traps:
  - "只能等后端好了再开工"
  - "把接口调用散落在各个组件里，字段一变全项目改"
trick_question: 接口字段从 user_name 改成 userName，你怎么让改动只落在同一个文件里？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 我会先把契约定下来，用 Apifox 或者 OpenAPI 把 URL、方法、字段、错误码写清楚，双方确认之后再并行开发，这样不用互相等。前端这边用 MSW 拦请求返回 mock 数据，页面能完整跑起来，甚至能造边界数据，比如空列表、超长文本、接口 500。结构上我会收敛一个 api 层：组件只调 api 层的方法，api 层里再有一层 adaptor 把后端字段映射成前端模型，所以后端把 user_name 改成 userName，我只需要改 adaptor 那一行，组件完全不动。类型用 TS 定义在 api 层，字段对不上编译期就报错。联调的时候用 devServer 代理，环境切换靠环境变量，避免手动改 host。

**评分锚点**

- 9-10：契约先行 + Mock 工具 + adaptor 收敛 + 类型兜底 + 变更流程
- 7-8：能说出 Mock 与统一 api 层
- 5-6：只知道「先写静态页」
- ≤4：认为只能等后端

**追问链**

- T1（命中 P3）→ 「adaptor 层要处理哪些情况？后端返回 null 和字段缺失你怎么区分？」
- T2（命中 P2）→ 「Mock 数据和真实接口切换怎么做到零改动？」
- T3（踩陷阱「等后端」）→ 「如果后端要两周，这两周你打算怎么安排？」

**常见失分**：没有契约意识；接口散落在组件里；不知道 Mock 工具。
**ASR 容错**：`Mock｜mock / 马克`；`adaptor｜adapter / 适配层`；`Apifox｜API fox`

---

## Q18 | 团队协作 | 行为题 | 难度 2

```yaml
id: WEB-FE-018
type: 行为题
module: 团队协作
difficulty: 2
competency: F6
tags: [沟通, 分歧处理, 还原度, 协作, 复盘]
question: 讲一次你和团队（后端或设计）意见不一致的经历，你是怎么处理的？
variants:
  - 设计稿要求的效果性能很差，你怎么沟通？
  - 和后端对某个方案有分歧，最后怎么定的？
must_hit:
  P1: 具体情境（什么项目、对方角色、分歧的具体技术点）
  P2: 用数据、demo 或性能对比验证，而不是靠嗓门或「设计稿就是这样」
  P3: 明确的收敛方式与最终采用谁的方案
  P4: 结果如何，关系有没有受影响
bonus_hit:
  P5: 自我反思（自己哪部分判断不成熟）
  P6: 沉淀成规范或文档，避免同类争论重复发生
wrong_traps:
  - "回答空洞：我会好好沟通 / 我会听大家的"
  - "把责任全推给对方或设计"
trick_question: 如果最后采用了对方的方案、但你仍认为是错的，执行时你会打折扣吗？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 做活动页时，设计要求整个首屏用一张超大背景图加毛玻璃，说视觉冲击强。我担心移动端首屏加载，那个图导出就 3MB。我没直接说「做不了」，而是先按设计稿做了一版，同时在 Performance 面板录了数据，拿到 LCP 5.2 秒、首屏白屏接近 3 秒。然后我做了第二个版本：图片压缩加 WebP、毛玻璃用 CSS backdrop-filter 加一层降级底色，LCP 到 2 秒左右，视觉上我截了对比图给设计看。设计看了数据之后同意了第二版，还主动把图重导了一遍。事后我反思，我一开始只说「太大」，没给数字，等于让对方猜；后来我们的约定是涉及性能的争议一律先出数据再讨论。

**评分锚点**

- 9-10：具体事件 + 用数据/demo 收敛 + 结果明确 + 真诚反思
- 7-8：事件具体，处理方式理性，有结果
- 5-6：事件模糊，处理方式是套话
- ≤4：只有结论没有过程，或推卸责任

**追问链**

- T1（命中 P4）→ 「如果最后还是按设计的方案做，你会怎么保证线上不出问题？」
- T2（命中 P5）→ 「有没有哪次是你判断错了？后来怎么补的？」
- T3（空谈）→ 「具体是哪一次？对方是什么角色？分歧的技术点到底是什么？」

**常见失分**：全是大道理；没有数据支撑；把责任推给对方。
**ASR 容错**：`还原度｜还原度 / 还原读`；`backdrop-filter｜back drop filter`

---

## Q19 | 自主学习 | 行为题 | 难度 2

```yaml
id: WEB-FE-019
type: 行为题
module: 自主学习
difficulty: 2
competency: F6
tags: [学习方法, 技术选型判断, 可验证成果, 学以致用]
question: 前端更新很快，你怎么保持学习？最近在学什么？
variants:
  - 遇到不会的技术，你的学习路径是什么？
  - 新技术那么多，你怎么决定学哪个？
must_hit:
  P1: 具体技术 + 学习动机（为了解决什么问题，而不是「因为热门」）
  P2: 路径：官方文档 / MDN → 动手 demo → 看源码或原理 → 输出笔记
  P3: 可指认的成果（仓库 / 可跑的 demo / 带排错记录的笔记）
bonus_hit:
  P4: 能判断一个新技术值不值得学（提案阶段、生态成熟度、团队是否用得上）
  P5: 学以致用，用到了项目或比赛里
wrong_traps:
  - "只说看视频、刷公众号，没有动手"
  - "说不出任何可指认的成果"
trick_question: 你最近主动放弃学的技术是什么？为什么放弃？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 最近在学 Vite 的插件机制和 Web 性能指标。起因是我们项目冷启动要 20 多秒，改一行等半天，我想搞清楚能不能自己写个小插件解决。路径是先读 Vite 官方文档的 Plugin API 那一节，再照着写了个 demo，在 build 阶段自动给图片生成 WebP，然后去看它内部是怎么用 Rollup 钩子的。踩的坑我记在仓库的笔记里，比如 transform 钩子的执行顺序、dev 和 build 两个阶段的行为不一致。成果是那个插件现在真在项目里跑，构建时间没变但产物小了 20%。判断值不值得学，我一般看三件事：是不是进了标准或提案、生态里有没有人真的在用、我们团队短期内用不用得上；不符合的我就不追，比如去年很火的某个状态库我就没学，因为我们的场景用 Pinia 够了。

**评分锚点**

- 9-10：技术具体 + 动机来自真实问题 + 路径完整 + 可指认成果 + 有取舍判断
- 7-8：技术具体，有方法与成果，深度一般
- 5-6：能说出学了什么，但停在「看视频看文档」
- ≤4：说不出具体技术或成果

**追问链**

- T1（命中 P2）→ 「官方文档里哪一节最难懂？你怎么啃下来的？」
- T2（命中 P5）→ 「你说用到项目里了，具体哪个页面？带来了什么变化？」
- T3（只说看视频）→ 「看完视频你自己写了什么？跑通了吗？卡在哪？」

**常见失分**：只说渠道不说方法；没有可指认成果；没有技术判断力。
**ASR 容错**：`Vite｜维特 / vite`；`WebP｜web p`；`Pinia｜皮尼亚`

---

## Q20 | 职业规划 | 行为题 | 难度 2

```yaml
id: WEB-FE-020
type: 行为题
module: 职业规划
difficulty: 2
competency: F6
tags: [求职动机, 职业规划, 自我认知, 技术视野, AI]
question: 你为什么选择 Web 前端？未来的规划是什么？
variants:
  - 为什么不做后端或者算法？
  - AI 都能生成页面了，你还做前端吗？
must_hit:
  P1: 动机具体（做过什么让你确认喜欢，而不是「好找工作」）
  P2: 对前端生态有基本认知（框架、工程化、跨端、可视化），说明不是盲目跟风
  P3: 分阶段规划 + 近期要补的具体技术以及怎么补
bonus_hit:
  P4: 对「AI 生成 UI」有自己的判断（AI 替代的是重复还原，不能替代需求拆解、性能与体验决策）
  P5: 把个人规划与目标岗位或业务方向结合
wrong_traps:
  - "回答空泛：前端好找工作 / 前端简单"
  - "规划不切实际且没有落地路径"
trick_question: 如果第一年你只做页面还原和改 bug，你会怎么想？
```

**优秀回答范例（参考 8-9 分，口语化）**

> 选前端是因为我做二手交易平台时，第一次感受到「用户立刻能看到我改的东西」，而且越往后发现前端不只是画页面：首屏从 4 秒优化到 1.9 秒那次，用户留存确实涨了，这种能直接影响体验的感觉很吸引我。我也知道前端不只是切图，还要处理工程化、性能、跨端兼容和协作。规划上分三段：一到两年把基础打牢，JS 运行时、浏览器渲染、Vue 或 React 的更新机制讲得清也用得对，同时把工程化和 TS 补齐；两到三年往性能和工程化深入，能自己写构建插件、能做性能体系；再往后想往全栈或体验工程方向走。近期具体目标是系统学一遍浏览器渲染与性能指标，因为我现在能优化但讲不清底层原因。至于 AI 生成 UI，我觉得它替代的是重复还原，需求拆解和体验决策还是得人来做。

**评分锚点**

- 9-10：动机有具体事件 + 生态认知准确 + 分阶段且可执行 + 对 AI 有自己的判断
- 7-8：动机可信，规划分阶段，近期目标具体
- 5-6：动机偏套话，规划有但空
- ≤4：只说「好找工作」，没有路径

**追问链**

- T1（命中 P1）→ 「你说喜欢即时反馈，但前端大量时间在改样式和调兼容，你能接受吗？」
- T2（命中 P3）→ 「你说两年打牢基础，怎么衡量『打牢了』？」
- T3（空泛）→ 「除了就业好，有没有哪件具体的事让你确认自己适合前端？」

**常见失分**：动机空泛；规划像口号；对前端实际工作没有认知。
**ASR 容错**：`跨端｜垮端`；`全栈｜全站`；`TS｜T S / TypeScript`

---

## 附一：能力项覆盖说明

| 能力项 | 覆盖题目 | 说明 |
| --- | --- | --- |
| F1 HTML/CSS 与布局 | Q01、Q02 | 居中方案作为 Q02 的追问保留，不再单独出题 |
| F2 JavaScript 语言与运行时 | Q03、Q04、Q05、Q06、Q07 | TS 类型系统计入语言层 |
| F3 框架与状态管理 | Q11 | 与项目题 Q13 共同考察，题目数少但单题权重高 |
| F4 浏览器与网络 | Q08、Q09、Q10 | 只考应用层（CORS/渲染/缓存），协议层归 Java 岗 |
| F5 工程化 | Q12、Q15、Q16 | 构建、性能、兼容三条线 |
| F6 工程素养与协作 | Q13、Q14、Q17、Q18、Q19、Q20 | 含项目与行为题 |

## 附二：题库自检清单

| 检查项 | 状态 |
| --- | --- |
| 20 题覆盖 技术知识 12 / 项目深挖 3 / 场景题 2 / 行为题 3 | 是（Q01-Q12 / Q13-Q15 / Q16-Q17 / Q18-Q20） |
| 每题有必答点、加分点（闭集）、错误陷阱、变形题 | 是 |
| 每题有口语化优秀回答范例 | 是 |
| 每题有四档评分锚点（9-10 / 7-8 / 5-6 / ≤4） | 是 |
| 每题有三条追问链（含触发条件与话术） | 是 |
| 每题有难度 1-5 与能力项映射 | 是 |
| 与 Java 岗技术题、场景题零重复 | 是（协议层归 Java，应用层归前端） |
| 八股题均配反套路变形题 | 是（Q02、Q03、Q08、Q10、Q11、Q12） |
| 已补工程化与 TypeScript 考点 | 是（Q12、Q03） |
| 语音术语容错词表 | 已逐题标注 |
