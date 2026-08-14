"""Follow-up questions about one report."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from ..config import settings
from ..schemas.api import QaAnswerOut, QaMessageOut, QuestionIn
from ..services import documents as docs, qa

router = APIRouter(prefix="/api/documents", tags=["qa"])


@router.get("/{document_id}/questions", response_model=list[QaMessageOut])
async def list_questions(document_id: str, token: str) -> list[QaMessageOut]:
    doc = await docs.get_authorized(document_id, token)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")
    return [QaMessageOut(**m) for m in await qa.history(document_id)]


@router.post("/{document_id}/questions", response_model=QaAnswerOut)
async def ask_question(document_id: str, token: str, body: QuestionIn) -> QaAnswerOut:
    if not settings.qa_enabled:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Follow-up questions aren't available.")

    doc = await docs.get_authorized(document_id, token)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")

    report = await docs.get_report(document_id)
    if not report:
        raise HTTPException(status.HTTP_409_CONFLICT, "This report isn't ready yet.")

    used = await qa.user_message_count(document_id)
    if used >= settings.free_qa_messages:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"You've used all {settings.free_qa_messages} follow-up questions for this report.",
        )

    try:
        answer = await qa.ask(document_id, report["data"], body.question.strip())
    except qa.QaError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc

    return QaAnswerOut(
        answer=answer,
        messages_used=used + 1,
        messages_allowed=settings.free_qa_messages,
        history=[QaMessageOut(**m) for m in await qa.history(document_id)],
    )
