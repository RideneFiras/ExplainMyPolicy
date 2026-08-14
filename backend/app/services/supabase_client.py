"""Supabase access. The backend uses the service-role key, which bypasses RLS.

Nothing in the browser ever holds a Supabase key — RLS is enabled with no
policies precisely so a leaked anon key is inert.
"""

from __future__ import annotations

from supabase import AsyncClient, acreate_client

from ..config import settings

_client: AsyncClient | None = None


async def db() -> AsyncClient:
    global _client
    if _client is None:
        if not settings.supabase_url or not settings.supabase_service_key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set")
        _client = await acreate_client(settings.supabase_url, settings.supabase_service_key)
    return _client


async def rpc(name: str, params: dict):
    client = await db()
    return await client.rpc(name, params).execute()
