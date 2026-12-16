"""按岗位从本地知识库选取本轮追问的参考资料。"""

import json
import logging
import re
from pathlib import Path

from pydantic import BaseModel, Field

KB_DIR = Path(__file__).resolve().parent.parent / "data" / "rag"
STOP_WORDS = set("的了是在和与吗呢啊怎么什为一个这那有没不都就也还会能可到从向把被让给对等吧呀哦嗯我你他她它要想着过")


class Chunk(BaseModel):
    question_id: str
    topic: str
    keywords: list[str]
    text: str = Field(min_length=1)


def load_chunks(role: str) -> list[Chunk]:
    path = KB_DIR / f"kb_{role}.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        if data["role"] != role or not isinstance(data["chunks"], list):
            raise ValueError
        return [Chunk.model_validate(c) for c in data["chunks"]]
    except (OSError, ValueError, TypeError, KeyError) as exc:
        logging.warning("无法加载 %s，使用面试上下文追问 (%s)", path.name, type(exc).__name__)
        return []


def terms(text: str) -> set[str]:
    # 中文按字容错，英文保留完整技术词，避免仅凭共同字母误命中。
    return set(re.findall(r"[\u4e00-\u9fff]|[a-z0-9_]+", text.casefold())) - STOP_WORDS


def retrieve(chunks: list[Chunk], answer: str, opening_id: str) -> list[Chunk]:
    """保留开场题作为上下文，另取最多两个与最新回答相关的片段。"""
    query = answer.casefold()
    words = terms(query)
    technical_terms = set(re.findall(r"[a-z][a-z0-9_]+", query))
    current = []
    ranked = []
    for chunk in chunks:
        if chunk.question_id == opening_id:
            current = [chunk]
            continue
        hits = sum(1 for kw in chunk.keywords if kw.strip() and kw.casefold() in query)
        topic = bool(chunk.topic and chunk.topic.casefold() in query)
        overlap = len(words & terms(chunk.text))
        # 题干里的技术词比参考答案中偶然出现的词更相关，例如 HashMap 与 ConcurrentHashMap。
        title = chunk.text.split("\n", 1)[0].casefold()
        title_hits = sum(word in title for word in technical_terms)
        if hits or topic or title_hits or overlap >= 3:
            score = 5 * hits + 3 * topic + 4 * title_hits + overlap
            ranked.append((score, chunk))
    ranked.sort(key=lambda pair: pair[0], reverse=True)
    return current + [chunk for _, chunk in ranked[:3 - len(current)]]
