"""Request/response DTOs for the public API."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class WalletOut(BaseModel):
    wallet_token: str
    credits: int


class PackOut(BaseModel):
    key: str
    credits: int
    amount_cents: int
    currency: str
    label: str
    per_report_cents: int


class PacksOut(BaseModel):
    packs: list[PackOut]
    currency: str


class UploadOut(BaseModel):
    document_id: str
    access_token: str
    wallet_token: str
    credits: int
    page_count: int
    filename: str
    status: str


class StartOut(BaseModel):
    document_id: str
    status: str
    credits_remaining: int


class CheckoutIn(BaseModel):
    pack_key: Literal["single", "pack3", "pack6"]
    document_id: str | None = None
    wallet_token: str | None = None


class CheckoutOut(BaseModel):
    checkout_url: str
    wallet_token: str


class ConfirmIn(BaseModel):
    session_id: str
    wallet_token: str | None = None


class ConfirmOut(BaseModel):
    paid: bool
    credits: int
    wallet_token: str
    document_id: str | None = None
    document_status: str | None = None


class DocumentStatusOut(BaseModel):
    document_id: str
    status: str
    filename: str
    page_count: int | None
    attempts: int
    error_code: str | None
    error_message: str | None
    report_ready: bool


class ReportOut(BaseModel):
    document_id: str
    status: str
    confidence: float
    model: str
    generated_at: str
    filename: str
    report: dict[str, Any]
    qa_messages_used: int
    qa_messages_allowed: int
    disclaimer: str


class EmailReportIn(BaseModel):
    email: str = Field(min_length=5, max_length=254)


class EmailReportOut(BaseModel):
    sent: bool
    message: str


class QuestionIn(BaseModel):
    question: str = Field(min_length=3, max_length=600)


class QaMessageOut(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    created_at: str


class QaAnswerOut(BaseModel):
    answer: str
    messages_used: int
    messages_allowed: int
    history: list[QaMessageOut]


class EventIn(BaseModel):
    name: str
    document_id: str | None = None
    wallet_token: str | None = None
    props: dict[str, Any] = Field(default_factory=dict)


class ErrorOut(BaseModel):
    error: str
    code: str | None = None
