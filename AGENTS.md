# AI 修改规则

1. 修改前先读 `docs/需求文档.md`、`docs/接口约定.md`、`docs/任务记录.md`，只改与当前任务相关的文件，禁止顺手改无关文件。
2. 当前阶段技术栈与职责：
   - `frontend/`：只放 React + Vite + TypeScript 的页面与交互，本期先做本地 Web 端；
   - `backend/`：只放 FastAPI 接口、DeepSeek 调用、会话管理与报告生成；
   - `data/`：题库与本地知识库；
   - `docs/`：过程文档。
   不擅自引入新框架、数据库、服务器部署或外部服务。
3. 修改前先列出准备改动的文件清单。涉及接口、字段、目录结构调整时，先说明并记入 `docs/任务记录.md`，人工确认后再改。
4. 严禁硬编码或输出 API Key、密码、Token。统一用环境变量读取，`.env` 必须被 `.gitignore` 忽略，禁止提交到 Git。
5. 大模型输出必须是可解析 JSON。报告字段固定为：
   - `scores.technical`
   - `scores.depth`
   - `scores.logic`
   - `scores.job_match`
   - `scores.communication`
   - `highlights`
   - `weaknesses`
   - `suggestions`
   改动字段必须同步修改 `docs/接口约定.md`。
6. 语音功能必须保留文字输入兜底。语音识别失败、浏览器不支持、无麦克风时，主流程仍能通过文字完整走通；语音结果只填入输入框且可编辑。
7. 修改后必须做基本验证：Python 语法检查、后端 `/api/health` 可访问、前端能打开、主流程能冒烟跑通、题库 JSON 能读取。未验证不得宣称完成。
8. 完成后只汇报三件事：改了哪些文件、怎么验证的、还有什么风险或待办。
9. 禁止删除 `.git`、禁止未经说明大段删除已有功能、禁止修改项目目录之外的系统文件。
10. 不要求 AI 自动执行 Git commit 或 push；Git 提交由团队成员人工确认后操作，禁止未验证代码进入 `main`。