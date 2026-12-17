# 面试伴 AI — 独立 Web 前端（React + TypeScript + Vite）

面向计算机专业学生的技术模拟面试 Web 前端。支持 **Java 后端开发** 与 **Web 前端开发** 双岗位、文字与语音交替作答、针对性多轮追问、结构化评估报告及本地面试记录回看。

## 技术选型与开源依赖记录

| 依赖 | 用途 | 许可证 | 说明 |
| --- | --- | --- | --- |
| `react` / `react-dom` | UI 视图层 | MIT | 独立 SPA，替代旧版 Streamlit 原型 |
| `typescript` | 静态类型约束 | Apache-2.0 | 严格校验会话状态与后端接口契约 |
| `vite` | 本地开发与打包 | MIT | 秒级热更新与精简产物输出 |
| `vitest` | 引擎与契约单元测试 | MIT | 验证双岗位追问分支、演示标记与异常边界 |
| `playwright-core` | 真实浏览器 E2E 与截图验收 | Apache-2.0 | 驱动本机 Chrome 校验桌面与手机布局、IME 与语音状态 |

> 关于开源组件与图标评估：
> 1. 通用 IM 气泡组件库（如 `@chatscope/chat-ui-kit-react`）预设样式偏重且与“纸面编辑感、非气泡式阅读、追问引用原话”的视觉语言冲突，因此采用轻量自研语义化组件配合 CSS Design Tokens。
> 2. 图标采用自研统一线宽（`1.6–1.8px`）单色线性 SVG 组件（`src/components/Icons.tsx`），减少第三方依赖并确保所有图标基线与笔画粗细一致。

## 快速启动

环境要求：Node.js `>= 18`（本机验证版本 `v25.7.0`），npm `>= 9`。

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

启动后默认访问 `http://127.0.0.1:5173`。

### 常用命令

```bash
npm run dev      # 启动本地开发服务
npm run build    # TypeScript 类型检查 + 生产构建
npm run preview  # 预览生产构建产物
npm test         # 运行 Vitest 交互与业务流测试
npm run lint     # 仅做 TypeScript 类型检查
npm run e2e      # 端到端冒烟与截图（需先 build，并指定浏览器与截图目录）
```

`npm run e2e` 说明：

- 脚本直接读取 `dist/` 静态产物，**必须先执行 `npm run build`**；
- 浏览器通过 `CHROME_PATH` 指定本机 Chromium 内核浏览器，例如 Windows 下用 Edge：`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`；
- 截图默认写入 `frontend/screenshots/`，为避免覆盖已入库截图，建议用 `SCREENSHOT_DIR` 指向临时目录，例如 `$env:SCREENSHOT_DIR='C:\Users\<用户名>\AppData\Local\Temp\shots'`；
- 该脚本运行在演示模式（无后端），只证明排版、交互与降级文案，**不作为 API 链路验收**。

## 运行模式与后端联调

前端支持两种模式，可通过 `.env` 配置，或在页面右上角「演示模式 / 后端模式」入口实时切换：

1. **演示模式（`VITE_APP_MODE=demo`，默认）**
   - 内置本地演示引擎，开箱跑通 Java 后端 / Web 前端两岗的多轮追问（含针对“加索引 / 加缓存 / Performance / 分包”等关键词的差异化追问与原话引用）。
   - 评估报告顶部会明确标注「示例报告，不代表实际表现」，不将演示分数伪装为真实模型输出。

2. **后端联调模式（`VITE_APP_MODE=api`）**
   - 请求地址配置在 `VITE_API_BASE_URL`（默认 `http://127.0.0.1:8000`），前端不保存任何大模型 API Key；在右上角「运行模式与联调设置」弹窗中可直接点击「检测连通」验证 `GET /api/health` 与 CORS。
   - 统一响应结构：`{ code: 0, msg: "ok", data: ... }`（单次请求超时 60 秒）。
   - 对接接口（与 `docs/接口约定.md` 保持一致）：
     - `GET /api/health`：返回 `data: { status: "ok" }`
     - `POST /api/interviews`：入参 `{ role, difficulty, questionCount }`，返回 `data: { session_id, role, opening_question }`
     - `POST /api/interviews/{session_id}/messages`：入参 `{ message }`，返回 `data: { reply, turn_count, should_finish }`
     - `POST /api/interviews/{session_id}/report`：入参 `{}`，返回 `data: { scores: { technical, depth, logic, job_match, communication }, highlights, weaknesses, suggestions }`
   - 收到 `should_finish: true` 后自动触发报告生成；若后端返回缺少完整五维评分或请求失败，界面提示具体错误并提供「重新获取报告」，**不会用示例分数补齐**。

## 语音输入说明

- 基于浏览器原生 Web Speech API（`SpeechRecognition` / `webkitSpeechRecognition`，`lang = "zh-CN"`），推荐在 Chrome / Edge 桌面端及移动端测试。
- 首次点击「语音输入」前提供清晰知情说明；录音期间保留原有草稿并实时写入转写结果；点击停止后光标回到输入框，**停止录音不等于提交**，方便修改 `Spring`、`MySQL`、`EXPLAIN` 等技术名词后再手动发送。
- 当浏览器不支持、未获得麦克风权限、无可用麦克风或识别中断时，自动保留已有草稿并可无缝切回键盘打字。

## 面试记录与报告导出

- 面试结束后，评估报告与完整问答自动保存在本机浏览器（`localStorage`，键 `mianshiban_records_v1`），刷新或重开页面后仍可在「面试记录」查看。
- 桌面端为双栏档案视图：左侧按时间列出场次，右侧详情可在「评估报告 / 问答回顾」间切换；移动端为列表 → 吸顶返回详情。
- 报告页与历史详情页均提供「保存报告」，下载 Markdown 文件，内容含综合评分、五维评分、亮点/不足/建议与完整问答。
- 浏览器存储不可用（隐私模式、空间不足）时静默降级，不影响面试主流程。
- 记录仅保存在本机浏览器，更换设备或清理浏览器数据会丢失。
