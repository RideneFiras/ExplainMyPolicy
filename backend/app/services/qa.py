"""Follow-up Q&A, answered from the extracted JSON.

Deliberately never re-processes the PDF: the answer comes from the report we
already paid to produce, which is why Haiku 4.5 and a few cents per question is
enough.
"""

from __future__ import annotations

import json
import logging

import anthropic

from ..config import settings
from . import prompts
from .extraction import client
from .pricing import usage_to_cost
from .supabase_client import db

log = logging.getLogger(__name__)


class QaError(Exception):
    pass


async def history(document_id: str) -> list[dict]:
    sb = await db()
    res = (
        await sb.table("qa_messages")
        .select("role, content, created_at")
        .eq("document_id", document_id)
        .order("created_at")
        .execute()
    )
    return res.data or []


async def user_message_count(document_id: str) -> int:
    sb = await db()
    res = (
        await sb.table("qa_messages")
        .select("id", count="exact")
        .eq("document_id", document_id)
        .eq("role", "user")
        .execute()
    )
    return res.count or 0


async def _store(document_id: str, role: str, content: str, *, model: str | None = None,
                 counts: dict | None = None, cost: float = 0.0) -> None:
    counts = counts or {}
    sb = await db()
    await sb.table("qa_messages").insert({
        "document_id": document_id,
        "role": role,
        "content": content,
        "model": model,
        "input_tokens": counts.get("input_tokens", 0),
        "output_tokens": counts.get("output_tokens", 0),
        "cost_usd": cost,
    }).execute()


async def ask(document_id: str, report_data: dict, question: str) -> str:
    prior = await history(document_id)

    messages: list[dict] = []
    for msg in prior:
        messages.append({"role": msg["role"], "content": msg["content"]})

    # The report JSON goes in the first user turn only; later turns are plain text.
    if messages:
        messages.append({"role": "user", "content": question})
    else:
        messages.append({
            "role": "user",
            "content": prompts.qa_user_text(json.dumps(report_data, ensure_ascii=False), question),
        })

    try:
        response = await client().messages.create(
            model=settings.qa_model,
            max_tokens=settings.qa_max_tokens,
            system=prompts.QA_SYSTEM_PROMPT,
            messages=messages,
        )
    except anthropic.APIStatusError as exc:
        raise QaError(f"{exc.status_code}: {exc.message}") from exc

    if response.stop_reason == "refusal":
        raise QaError("The model declined to answer that question.")

    answer = next((b.text for b in response.content if b.type == "text"), "").strip()
    if not answer:
        raise QaError("Empty answer from the model.")

    counts, cost = usage_to_cost(settings.qa_model, response.usage)
    await _store(document_id, "user", question)
    await _store(document_id, "assistant", answer, model=settings.qa_model,
                 counts=counts, cost=cost)
    log.info("qa answered doc=%s cost=$%.5f", document_id, cost)
    return answer
