"""Opaque tokens and admin auth.

There are no accounts, so two capability tokens carry all the authority:

  wallet token  — held in the browser's localStorage, identifies a credit balance
  access token  — embedded in the report URL, grants read access to one report

Both are 256-bit random values. Only their SHA-256 is stored, so a database dump
does not hand over live tokens.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets

from fastapi import Header, HTTPException, status

from .config import settings


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def require_admin(x_admin_token: str | None = Header(default=None)) -> None:
    if not settings.admin_token:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Admin API is not configured.")
    if not x_admin_token or not hmac.compare_digest(x_admin_token, settings.admin_token):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid admin token.")
