from __future__ import annotations

import json
import os
from typing import Literal
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from openai import OpenAI
from pydantic import BaseModel, Field

# 从项目根目录的 .env 加载本地配置，API Key 不要提交到 GitHub。
load_dotenv()
# 创建 FastAPI 应用；交互式接口文档可在 /docs 查看。
app = FastAPI(title="AI Interview Simulator API", version="0.1.0")
# 限定目前支持的岗位编码，并映射为面试官可读的岗位名称。
Role = Literal["java_backend", "web_frontend"]
ROLE_LABELS = {"java_backend": "Java 后端", "web_frontend": "Web 前端"}
# MVP 阶段把会话暂存在内存中；服务重启后会清空。
SESSIONS: dict[str, dict] = {}


def get_client() -> OpenAI:
    """按环境变量创建兼容 OpenAI SDK 的大模型客户端。"""
    key = os.getenv("LLM_API_KEY")
    if not key:
        raise HTTPException(503, "未配置 LLM_API_KEY，请在 .env 中设置大模型 API Key")
    # DeepSeek 等兼容服务可通过 LLM_BASE_URL 指定服务地址。
    return OpenAI(api_key=key, base_url=os.getenv("LLM_BASE_URL") or None)


def model_name() -> str:
    """读取模型名称；未配置时默认使用 deepseek-chat。"""
    return os.getenv("LLM_MODEL", "deepseek-chat")


class StartRequest(BaseModel):
    """创建面试会话时接收的岗位参数。"""
    role: Role


class ChatRequest(BaseModel):
    """面试对话请求；限制长度以避免提交过长文本。"""
    message: str = Field(min_length=1, max_length=8000)


class SessionResponse(BaseModel):
    """创建会话后返回给前端的会话编号、岗位和首题。"""
    session_id: str
    role: Role
    opening_question: str


@app.get("/health")
def health():
    """提供简单健康检查，供前端或部署环境确认服务是否启动。"""
    return {"status": "ok"}


@app.post("/api/interviews", response_model=SessionResponse)
def start_interview(body: StartRequest):
    """创建岗位化面试会话，并请求大模型生成开场问题。"""
    sid = str(uuid4())
    role = ROLE_LABELS[body.role]
    system = f"你是一位专业、友善但有追问深度的{role}面试官。进行约5轮面试；结合候选人回答追问，问题一次一个。先问候并提出第一道{role}面试题。不要提前给答案。"
    # system 消息设定面试官角色、面试轮数和提问方式。
    messages = [{"role": "system", "content": system}]
    try:
        result = get_client().chat.completions.create(model=model_name(), messages=messages, temperature=0.5)
        opening = result.choices[0].message.content or "请先介绍一个你最熟悉的项目。"
    except Exception as exc:
        raise HTTPException(502, f"大模型调用失败：{exc}") from exc
    # 保存开场问题，使后续每一轮都能利用完整对话上下文。
    messages.append({"role": "assistant", "content": opening})
    SESSIONS[sid] = {"role": body.role, "messages": messages}
    return SessionResponse(session_id=sid, role=body.role, opening_question=opening)


@app.post("/api/interviews/{session_id}/messages")
def chat(session_id: str, body: ChatRequest):
    """追加候选人回答并生成下一轮问题或智能追问。"""
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(404, "面试会话不存在或服务已重启")
    messages = session["messages"]
    # 把本轮回答加入上下文，模型据此延续面试并进行针对性追问。
    messages.append({"role": "user", "content": body.message})
    try:
        result = get_client().chat.completions.create(model=model_name(), messages=messages, temperature=0.5)
        answer = result.choices[0].message.content or "能再具体说说你的思路吗？"
    except Exception as exc:
        # 调用失败时撤销未成功处理的用户消息，避免污染会话上下文。
        messages.pop()
        raise HTTPException(502, f"大模型调用失败：{exc}") from exc
    messages.append({"role": "assistant", "content": answer})
    return {"reply": answer, "turn_count": sum(m["role"] == "user" for m in messages)}


@app.post("/api/interviews/{session_id}/report")
def report(session_id: str):
    """根据已完成的面试记录生成多维度 JSON 评估报告。"""
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(404, "面试会话不存在或服务已重启")
    if sum(m["role"] == "user" for m in session["messages"]) < 1:
        raise HTTPException(400, "至少完成一轮回答后才能生成报告")
    # system 提示词不属于对话记录，因此只整理面试官与候选人的发言。
    transcript = "\n".join(f"{m['role']}: {m['content']}" for m in session["messages"] if m["role"] != "system")
    # 明确报告字段、分数范围和反馈要求，方便前端按 JSON 结构展示。
    prompt = f'''根据以下{ROLE_LABELS[session['role']]}模拟面试记录生成评估。仅返回合法 JSON，不要 Markdown。格式：{{"overall_score":0,"dimensions":{{"technical_correctness":0,"knowledge_depth":0,"logical_clarity":0,"role_fit":0}},"strengths":["..."],"improvements":["..."],"summary":"..."}}。所有分数为0到100整数；建议具体并引用回答证据。\n记录：\n{transcript}'''
    try:
        result = get_client().chat.completions.create(model=model_name(), messages=[{"role": "user", "content": prompt}], temperature=0.2, response_format={"type": "json_object"})
        # 将模型返回的 JSON 文本转为 Python 对象后交给 FastAPI 序列化。
        parsed = json.loads(result.choices[0].message.content or "{}")
        return parsed
    except Exception as exc:
        raise HTTPException(502, f"评估报告生成失败：{exc}") from exc
