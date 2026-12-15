# 后端 API

## 本地运行

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# 在 backend/.env 中填写 LLM_API_KEY，核对 LLM_BASE_URL 和 LLM_MODEL。不要提交 .env。
python -m uvicorn main:app --reload
```

使用 Python 3.10 或更高版本。启动后访问 <http://127.0.0.1:8000/api/health> 检查连通性。接口文档见 <http://127.0.0.1:8000/docs>。

前端请选择 API 模式，从 `http://localhost:5173` 或 `http://127.0.0.1:5173` 访问。开场题来自正式题库，追问和评分需要配置模型密钥。详细字段见[接口约定](../docs/接口约定.md)。

## 接口

- `GET /api/health`
- `POST /api/interviews`
- `POST /api/interviews/{session_id}/messages`
- `POST /api/interviews/{session_id}/report`

面试会话暂存在内存中，服务重启后会丢失。题库从项目根目录的 `data/questions_java_backend.json` 和 `data/questions_web_frontend.json` 加载。
