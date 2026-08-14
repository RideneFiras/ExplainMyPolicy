"""Private PDF storage.

Retention rule (see LEGAL.md): the uploaded file is deleted as soon as the
report exists, unless the user explicitly opted in to keeping it. The extracted
JSON report is what persists — the source PDF does not have to.
"""

from __future__ import annotations

import logging
from io import BytesIO

from pypdf import PdfReader
from pypdf.errors import PdfReadError

from ..config import settings
from .supabase_client import db

log = logging.getLogger(__name__)


class InvalidPdf(Exception):
    pass


def inspect_pdf(data: bytes) -> int:
    """Validate the upload is a readable PDF and return its page count."""
    if not data.startswith(b"%PDF-"):
        raise InvalidPdf("File is not a PDF.")
    try:
        reader = PdfReader(BytesIO(data))
        pages = len(reader.pages)
    except (PdfReadError, ValueError, OSError) as exc:
        raise InvalidPdf(f"Could not read this PDF: {exc}") from exc
    if pages == 0:
        raise InvalidPdf("This PDF has no pages.")
    if pages > settings.max_pages:
        raise InvalidPdf(f"This PDF has {pages} pages; the limit is {settings.max_pages}.")
    return pages


async def upload(path: str, data: bytes) -> None:
    client = await db()
    await client.storage.from_(settings.supabase_bucket).upload(
        path, data, {"content-type": "application/pdf", "upsert": "false"}
    )


async def download(path: str) -> bytes:
    client = await db()
    return await client.storage.from_(settings.supabase_bucket).download(path)


async def delete(path: str) -> None:
    client = await db()
    try:
        await client.storage.from_(settings.supabase_bucket).remove([path])
    except Exception:  # noqa: BLE001 - deletion is best-effort, never fail the request
        log.exception("failed to delete storage object %s", path)
