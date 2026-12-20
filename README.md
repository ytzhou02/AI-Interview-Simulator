# AI-Interview-Simulator

## 项目简介
本项目是 2026 软服实训赛题：面向高校学生的 AI 模拟面试与能力提升软件。当前支持 Java 后端 与 Web 前端 两个岗位的模拟面试，包含多轮对话追问、语音/文字输入、以及多维度能力评估报告生成。

## 技术栈
- 前端界面：React 19 + Vite 7 + TypeScript
- 后端逻辑：Python（FastAPI）
- 大模型：DeepSeek API（通过兼容 OpenAI SDK 的方式调用）
- 语音识别：Web Speech API（浏览器原生，保留文字输入兜底）

## 目录结构说明
- `/frontend`：前端 Web 界面源代码（React + Vite + TypeScript）
- `/backend`：后端接口、大模型调用、会话管理与报告生成源代码
- `/data`：两岗位题库（`data/questions_*.json`）、RAG 知识库（`data/rag/kb_*.json`）与历史候选稿（`v2/`）
- `/docs`：工程过程文档（需求、接口约定、任务记录、测试记录、改动清单等）
  - `/docs/evidence`：按日期归档的验证证据、截图日志与演示成片 `docs/evidence/1219-demo-final.mp4`
  - `/docs/1219答辩PPT.pptx`：答辩演示文稿

## 赛题第六章第 1 至 3 项材料路径

- **第六章第 1 项：项目源代码**
  - `/frontend`：前端 Web 界面源代码
  - `/backend`：后端接口、大模型调用与报告生成源代码

- **第六章第 2 项：本地知识库资料**
  - `data/questions_java_backend.json`、`data/questions_web_frontend.json`：岗位面试题库，各 20 题、8 字段
  - `data/rag/kb_java_backend.json`、`data/rag/kb_web_frontend.json`：RAG 检索知识库，各 20 chunk、7 字段，含常见考点与优秀回答范例
  - `data/v2/`：岗位能力模型与题库历史候选稿，仅作资料留存

- **第六章第 3 项：工程开发过程文档及相关材料**
  - `docs/需求文档.md`：需求、范围与验收口径
  - `docs/接口约定.md`：4 个接口、报告 8 字段、错误码与 60 秒超时约定
  - `docs/任务记录.md`：逐日开发记录、决策与问题
  - `docs/测试记录.md`：逐次验证结果与未覆盖项
  - `docs/改动清单.md`：代码改动与问题整改记录
  - `docs/团队协作规范.md`：分工、协作流程与冻结纪律
  - `docs/evidence/`：按日期归档的截图、日志、接口响应，以及演示成片（`docs/evidence/1219-demo-final.mp4`）
  - `docs/1219答辩PPT.pptx`：答辩演示文稿（与 `docs/1219答辩PPT大纲.md` 对应）

## 本地运行方法

详细环境配置与联调步骤见 `docs/本地运行与联调手册.md`。

### 后端（FastAPI）

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# 编辑 .env，填入 LLM_API_KEY、LLM_BASE_URL、LLM_MODEL；.env 不要提交到 Git
uvicorn main:app --reload
```

启动后可访问 `http://127.0.0.1:8000/docs` 查看自动生成的接口文档。
健康检查：`GET /api/health`，返回统一格式 `{code, msg, data}`。

### 前端（React + Vite）

```powershell
cd frontend
npm install
npm run dev
```

默认访问 `http://127.0.0.1:5173`。
前端默认运行在演示模式（`VITE_APP_MODE=demo`，使用本地模拟引擎，不依赖后端）；要连接真实后端，复制 `.env.example` 为 `.env`，将 `VITE_APP_MODE` 改为 `api`，并按需设置 `VITE_API_BASE_URL`。

## 团队分工
- 队长周宇涛：过程文档与测试
- 组员蒋中天：前端web界面
- 组员林臻昊：后端与大模型接口
- 组员郑天琪：题库与知识库

## 当前进度

- 已完成仓库初始化、目录结构划分与过程文档初版。
- 已完成前后端 MVP：React + Vite + TypeScript 前端；FastAPI 后端（含 DeepSeek 调用、会话管理与报告生成）。
- 已完成题库定稿：Java 后端、Web 前端各 20 题，正式文件为 `data/questions_java_backend.json`、`data/questions_web_frontend.json`（8 字段，题型分布 12/3/2/3）；`data/v2/` 为历史候选稿，仅作资料留存。
- 已完成 RAG 知识库：两岗位各 20 chunk、共 40，检索结果只注入本轮追问上下文，不改动 4 个接口与报告 8 字段。
- 已完成前后端联调：最小文字面试闭环（health → 创建面试 → 多轮问答 → `should_finish` → 五维报告）在 API 模式下跑通，验收记录见 `docs/测试记录.md`，证据截图见 `docs/evidence/`，代码快照打 tag `v0.9-demo`。
- 已完成语音输入与四条降级：权限拒绝、无语音输入、识别服务不可用、浏览器不支持，任一分支均保留草稿并可继续打字完成主流程；`audio-capture` 分支代码已核对、本机未复现，如实记录不写通过。
- 已完成报告展示与追问标识修复：五维成绩单、亮点/不足/建议、问答回看、导出 Markdown，追问徽标与轮次进度按作答轮次展示。
- 已完成 12/20 冻结前自检：4 个接口路径与 `openapi.json` 注册一致、报告 8 字段且无 `overallScore`、题库与知识库零改动，链路复验证据见 `docs/evidence/14-api-chain-1220.txt`。
- 已产出答辩演示成片 `docs/evidence/1219-demo-final.mp4`（4:59.00、1440×900、9.53 MB），按异地分工由成员分段录制、统一配音合成。

- Git 仓库：https://github.com/ytzhou02/AI-Interview-Simulator
