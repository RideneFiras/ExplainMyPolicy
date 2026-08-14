"""The Claude extraction call: PDF in, validated PolicyReport out."""

from __future__ import annotations

import base64
import json
import logging
import time
from dataclasses import dataclass

import anthropic
from pydantic import ValidationError

from ..config import settings
from ..schemas.policy import POLICY_REPORT_JSON_SCHEMA, PolicyReport
from . import prompts
from .pricing import usage_to_cost

log = logging.getLogger(__name__)

_client: anthropic.AsyncAnthropic | None = None


def client() -> anthropic.AsyncAnthropic:
    global _client
    if _client is None:
        _client = anthropic.AsyncAnthropic(
            api_key=settings.anthropic_api_key or None,
            max_retries=3,
        )
    return _client


class ExtractionError(Exception):
    def __init__(self, code: str, detail: str = ""):
        super().__init__(f"{code}: {detail}")
        self.code = code
        self.detail = detail


@dataclass
class ExtractionResult:
    report: PolicyReport
    model: str
    token_counts: dict[str, int]
    cost_usd: float
    duration_ms: int


async def extract_policy(pdf_bytes: bytes, policy_type_hint: str | None = None) -> ExtractionResult:
    """Send the PDF straight to Claude and get back a validated report.

    Anthropic's PDF support handles the document natively — each page is
    processed as both text and image — so there is no OCR pipeline to maintain.
    """
    if len(pdf_bytes) > settings.max_upload_bytes:
        raise ExtractionError("file_too_large", f"{len(pdf_bytes)} bytes")

    b64 = base64.standard_b64encode(pdf_bytes).decode("utf-8")
    started = time.monotonic()

    try:
        async with client().messages.stream(
            model=settings.extraction_model,
            max_tokens=settings.extraction_max_tokens,
            # The system prompt is byte-identical on every request, so it caches.
            # Reads bill at ~0.1x, which matters once volume picks up.
            system=[
                {
                    "type": "text",
                    "text": prompts.EXTRACTION_SYSTEM_PROMPT,
                    "cache_control": {"type": "ephemeral"},
                }
            ],
            thinking={"type": "adaptive"},
            output_config={
                "effort": settings.extraction_effort,
                "format": {"type": "json_schema", "schema": POLICY_REPORT_JSON_SCHEMA},
            },
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "document",
                            "source": {
                                "type": "base64",
                                "media_type": "application/pdf",
                                "data": b64,
                            },
                        },
                        {
                            "type": "text",
                            "text": prompts.extraction_user_text(policy_type_hint),
                        },
                    ],
                }
            ],
        ) as stream:
            message = await stream.get_final_message()
    except anthropic.APIStatusError as exc:
        raise ExtractionError("api_error", f"{exc.status_code} {exc.message}") from exc
    except anthropic.APIConnectionError as exc:
        raise ExtractionError("connection_error", str(exc)) from exc

    duration_ms = int((time.monotonic() - started) * 1000)
    counts, cost = usage_to_cost(settings.extraction_model, message.usage)

    # Check stop_reason before touching content — a refusal returns HTTP 200
    # with empty or partial content.
    if message.stop_reason == "refusal":
        raise ExtractionError("refused", "Model declined to process this document.")
    if message.stop_reason == "max_tokens":
        raise ExtractionError("truncated", "Output hit max_tokens before completing.")

    text = next((b.text for b in message.content if b.type == "text"), None)
    if not text:
        raise ExtractionError("empty_response", f"stop_reason={message.stop_reason}")

    try:
        payload = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ExtractionError("invalid_json", str(exc)) from exc

    try:
        report = PolicyReport.model_validate(payload)
    except ValidationError as exc:
        raise ExtractionError("schema_mismatch", exc.json()[:2000]) from exc

    log.info(
        "extraction ok model=%s tokens_in=%s tokens_out=%s cost=$%.4f %sms confidence=%.2f",
        settings.extraction_model, counts["input_tokens"], counts["output_tokens"],
        cost, duration_ms, report.confidence.score,
    )

    return ExtractionResult(
        report=report,
        model=settings.extraction_model,
        token_counts=counts,
        cost_usd=cost,
        duration_ms=duration_ms,
    )
