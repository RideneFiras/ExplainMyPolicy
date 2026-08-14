"""Explain My Policy — FastAPI app."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .routers import admin, checkout, documents, misc, qa, reports, webhooks

logging.basicConfig(
    level=settings.log_level,
    format="%(asctime)s %(levelname)-7s %(name)s: %(message)s",
)
log = logging.getLogger("explain-my-policy")

app = FastAPI(
    title="Explain My Policy",
    version="1.0.0",
    description="Upload an insurance policy PDF, get a plain-English report.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

for r in (misc.router, documents.router, checkout.router, webhooks.router,
          reports.router, qa.router, admin.router):
    app.include_router(r)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception) -> JSONResponse:
    log.exception("unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": "Something went wrong on our side. Please try again."},
    )


@app.get("/")
async def root() -> dict:
    return {"service": "explain-my-policy", "docs": "/docs"}
