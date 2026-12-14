from __future__ import annotations

import json
import os
from typing import Literal
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from openai import OpenAI
from pydantic import BaseModel, Field

load_dotenv()
app = FastAPI(title="AI Interview Simulator API", version="0.1.0")
Role = Literal["java_backend", "web_frontend"]
ROLE_LABELS = {"java_backend": "Java 后端", "web_frontend": "Web 前端"}
SESSIONS: dict[str, dict] = {}


def get_client() -> OpenAI:
    key = os.getenv("LLM_API_KEY")
    if not key:
        raise HTTPException(503, "未配置 LLM_API_KEY，请在 .env 中设置大模型 API Key")
    return OpenAI(api_key=key, base_url=os.getenv("LLM_BASE_URL") or None)


def model_name() -> str:
    return os.getenv("LLM_MODEL", "deepseek-chat")


class StartRequest(BaseModel):
    role: Role


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=8000)


class SessionResponse(BaseModel):
    session_id: str
    role: Role
    opening_question: str


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/interviews", response_model=SessionResponse)
def start_interview(body: StartRequest):
    sid = str(uuid4())
    role = ROLE_LABELS[body.role]
    system = f"你是一位专业、友善但有追问深度的{role}面试官。进行约5轮面试；结合候选人回答追问，问题一次一个。先问候并提出第一道{role}面试题。不要提前给答案。"
    messages = [{"role": "system", "content": system}]
    try:
        result = get_client().chat.completions.create(model=model_name(), messages=messages, temperature=0.5)
        opening = result.choices[0].message.content or "请先介绍一个你最熟悉的项目。"
    except Exception as exc:
        raise HTTPException(502, f"大模型调用失败：{exc}") from exc
    messages.append({"role": "assistant", "content": opening})
    SESSIONS[sid] = {"role": body.role, "messages": messages}
    return SessionResponse(session_id=sid, role=body.role, opening_question=opening)


@app.post("/api/interviews/{session_id}/messages")
def chat(session_id: str, body: ChatRequest):
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(404, "面试会话不存在或服务已重启")
    messages = session["messages"]
    messages.append({"role": "user", "content": body.message})
    try:
        result = get_client().chat.completions.create(model=model_name(), messages=messages, temperature=0.5)
        answer = result.choices[0].message.content or "能再具体说说你的思路吗？"
    except Exception as exc:
        messages.pop()
        raise HTTPException(502, f"大模型调用失败：{exc}") from exc
    messages.append({"role": "assistant", "content": answer})
    return {"reply": answer, "turn_count": sum(m["role"] == "user" for m in messages)}


@app.post("/api/interviews/{session_id}/report")
def report(session_id: str):
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(404, "面试会话不存在或服务已重启")
    if sum(m["role"] == "user" for m in session["messages"]) < 1:
        raise HTTPException(400, "至少完成一轮回答后才能生成报告")
    transcript = "\n".join(f"{m['role']}: {m['content']}" for m in session["messages"] if m["role"] != "system")
    prompt = f'''根据以下{ROLE_LABELS[session['role']]}模拟面试记录生成评估。仅返回合法 JSON，不要 Markdown。格式：{{"overall_score":0,"dimensions":{{"technical_correctness":0,"knowledge_depth":0,"logical_clarity":0,"role_fit":0}},"strengths":["..."],"improvements":["..."],"summary":"..."}}。所有分数为0到100整数；建议具体并引用回答证据。\n记录：\n{transcript}'''
    try:
        result = get_client().chat.completions.create(model=model_name(), messages=[{"role": "user", "content": prompt}], temperature=0.2, response_format={"type": "json_object"})
        parsed = json.loads(result.choices[0].message.content or "{}")
        return parsed
    except Exception as exc:
        raise HTTPException(502, f"评估报告生成失败：{exc}") from exc
