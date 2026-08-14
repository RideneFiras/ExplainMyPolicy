"""Emailing finished reports, via Resend.

Report links live in the browser's localStorage, so a cleared browser loses
them permanently. An emailed link is the only way back in — which makes this
durability, not just convenience.

Resend's REST API is a single POST, so this talks to it with httpx rather than
adding an SDK. The whole module is best-effort: a failed send is logged and
recorded, and never fails the report it belongs to.
"""

from __future__ import annotations

import logging
import re

import httpx

from ..config import settings
from .supabase_client import db

log = logging.getLogger(__name__)

RESEND_ENDPOINT = "https://api.resend.com/emails"

# Deliberately permissive: the address came from Stripe or from someone typing
# it, and the real validation is whether Resend accepts it.
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s.]+\.[^@\s]+$")


class EmailError(Exception):
    pass


def looks_like_email(value: str | None) -> bool:
    return bool(value and len(value) <= 254 and _EMAIL_RE.match(value))


def report_url(document_id: str, access_token: str) -> str:
    return f"{settings.app_base_url}/report/{document_id}?token={access_token}"


def _escape(text: str) -> str:
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


# --- templates --------------------------------------------------------------
# Inline styles and a table-free layout, because email clients are not browsers.
# Every colour is a literal: no client resolves CSS custom properties.

_SHELL = """\
<!doctype html>
<html lang="en"><body style="margin:0;padding:0;background:#e7eaee;">
<div style="max-width:560px;margin:0 auto;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#0d1a21;">
  <div style="font-size:15px;font-weight:700;letter-spacing:-0.02em;margin-bottom:24px;">Explain My Policy</div>
  <div style="background:#fbfcfd;border:1px solid #d3d9df;padding:28px 26px;">
{body}
  </div>
  <p style="font-size:12px;line-height:1.55;color:#6f7f88;margin:20px 0 0;">
    This report is informational only — not insurance advice, legal advice, or a
    coverage determination. AI systems make mistakes; check anything that matters
    against your policy documents and confirm with your insurer or a licensed
    adviser.
  </p>
  <p style="font-size:12px;color:#6f7f88;margin:12px 0 0;">
    You're getting this because you asked us to email this report. We don't send
    anything else — there's no list to unsubscribe from.
  </p>
</div>
</body></html>"""


def _ready_body(*, policy_type: str, headline: str | None, detail: str | None, url: str) -> str:
    figure = ""
    if headline:
        figure = f"""
    <p style="font-size:13px;color:#41525b;margin:0 0 4px;">{_escape(detail or "")}</p>
    <p style="font-size:38px;line-height:1.05;font-weight:800;letter-spacing:-0.03em;color:#d03b3b;margin:0 0 18px;">{_escape(headline)}</p>"""

    return f"""
    <p style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6f7f88;margin:0 0 14px;">Your {_escape(policy_type)} policy report is ready</p>
{figure}
    <p style="font-size:15px;line-height:1.6;color:#41525b;margin:0 0 22px;">
      We've read your policy and pulled out what's covered, what isn't, and the
      clauses most likely to cost you money.
    </p>
    <a href="{url}" style="display:inline-block;background:#0b4f4a;color:#fbfcfd;text-decoration:none;font-size:15px;font-weight:600;padding:13px 24px;">Read your report</a>
    <p style="font-size:12px;line-height:1.55;color:#6f7f88;margin:22px 0 0;">
      Keep this email — this link is how you get back to your report. We don't
      have accounts, so we can't look it up for you any other way.
    </p>"""


def _failed_body(*, message: str) -> str:
    return f"""
    <p style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6f7f88;margin:0 0 14px;">We couldn't read your policy</p>
    <p style="font-size:15px;line-height:1.6;color:#41525b;margin:0 0 18px;">{_escape(message)}</p>
    <a href="{settings.app_base_url}/upload" style="display:inline-block;background:#0b4f4a;color:#fbfcfd;text-decoration:none;font-size:15px;font-weight:600;padding:13px 24px;">Try another file</a>"""


def _plain_ready(policy_type: str, headline: str | None, url: str) -> str:
    lead = f"{headline}\n\n" if headline else ""
    return (
        f"Your {policy_type} policy report is ready.\n\n{lead}"
        f"Read it here: {url}\n\n"
        "Keep this email — the link is how you get back to your report. There are "
        "no accounts, so we can't look it up for you any other way.\n\n"
        "Informational only. Not insurance advice, legal advice, or a coverage "
        "determination. AI systems make mistakes; check anything that matters "
        "against your policy documents."
    )


# --- sending ----------------------------------------------------------------


async def _record(document_id: str | None, to_email: str, kind: str,
                  status: str, provider_id: str | None = None, error: str | None = None) -> None:
    try:
        client = await db()
        await client.table("email_deliveries").insert({
            "document_id": document_id,
            "to_email": to_email,
            "kind": kind,
            "provider_id": provider_id,
            "status": status,
            "error": error,
        }).execute()
    except Exception:  # noqa: BLE001 - the audit row must never break a send
        log.exception("could not record email delivery")


async def _send(*, to: str, subject: str, html: str, text: str,
                document_id: str | None, kind: str) -> bool:
    if not settings.email_enabled:
        log.info("email disabled; would have sent %r to %s", subject, to)
        return False
    if not settings.resend_api_key:
        log.warning("RESEND_API_KEY is not set; skipping email to %s", to)
        return False
    if not looks_like_email(to):
        log.warning("refusing to send to a malformed address")
        return False

    payload = {
        "from": settings.email_from,
        "to": [to],
        "subject": subject,
        "html": html,
        "text": text,
    }
    if settings.email_reply_to:
        payload["reply_to"] = settings.email_reply_to

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                RESEND_ENDPOINT,
                json=payload,
                headers={"Authorization": f"Bearer {settings.resend_api_key}"},
            )
    except httpx.HTTPError as exc:
        log.exception("Resend request failed")
        await _record(document_id, to, kind, "failed", error=str(exc)[:400])
        return False

    if response.status_code >= 300:
        detail = response.text[:400]
        log.error("Resend rejected the message: %s %s", response.status_code, detail)
        await _record(document_id, to, kind, "failed", error=f"{response.status_code} {detail}")
        return False

    provider_id = None
    try:
        provider_id = response.json().get("id")
    except ValueError:
        pass

    await _record(document_id, to, kind, "sent", provider_id=provider_id)
    log.info("emailed %s (%s) to a recipient", kind, provider_id)
    return True


async def send_report_ready(
    *,
    to: str,
    document_id: str,
    access_token: str,
    policy_type: str,
    headline: str | None = None,
    detail: str | None = None,
    resend: bool = False,
) -> bool:
    url = report_url(document_id, access_token)
    subject = f"Your {policy_type} policy report is ready"
    return await _send(
        to=to,
        subject=subject,
        html=_SHELL.format(
            body=_ready_body(policy_type=policy_type, headline=headline, detail=detail, url=url)
        ),
        text=_plain_ready(policy_type, headline, url),
        document_id=document_id,
        kind="report_resend" if resend else "report_ready",
    )


async def send_extraction_failed(*, to: str, document_id: str, message: str) -> bool:
    return await _send(
        to=to,
        subject="We couldn't read your policy — your credit is back",
        html=_SHELL.format(body=_failed_body(message=message)),
        text=(
            f"{message}\n\nYour credit has been returned. "
            f"Try another file: {settings.app_base_url}/upload"
        ),
        document_id=document_id,
        kind="extraction_failed",
    )
