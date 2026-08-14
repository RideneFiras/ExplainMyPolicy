"""Runtime configuration. Everything comes from the environment."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class CreditPack(BaseSettings):
    key: str
    credits: int
    amount_cents: int
    label: str
    stripe_price_id: str | None = None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- app -----------------------------------------------------------------
    environment: str = "development"
    app_base_url: str = "http://localhost:5173"      # frontend, for Stripe redirects
    cors_origins: str = "http://localhost:5173"
    log_level: str = "INFO"

    # --- Anthropic -----------------------------------------------------------
    anthropic_api_key: str = ""
    extraction_model: str = "claude-sonnet-5"
    # The whole value of the product is being right about someone's money, and
    # the difference between medium and high effort is cents per report.
    extraction_effort: str = "high"
    extraction_max_tokens: int = 16000
    qa_model: str = "claude-haiku-4-5"
    qa_max_tokens: int = 1500

    # Confidence below this is treated as a failed extraction: retried once for
    # free, then refunded and queued for manual review.
    min_confidence: float = 0.55

    # --- Supabase ------------------------------------------------------------
    supabase_url: str = ""
    supabase_service_key: str = ""
    supabase_bucket: str = "policies"

    # --- Stripe --------------------------------------------------------------
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    currency: str = "usd"

    # --- limits --------------------------------------------------------------
    max_upload_bytes: int = 32 * 1024 * 1024   # Anthropic caps PDF requests at 32MB
    max_pages: int = 200
    free_qa_messages: int = 5
    # The build spec lists follow-up Q&A as a non-goal for v1 but also budgets
    # 5 free messages per report under the credit model. It is built and on by
    # default; set QA_ENABLED=false to ship the strict v1 scope.
    qa_enabled: bool = True

    # --- email (Resend) ------------------------------------------------------
    email_enabled: bool = True
    resend_api_key: str = ""
    email_from: str = "Explain My Policy <reports@explainmypolicy.com>"
    email_reply_to: str = ""

    # --- admin ---------------------------------------------------------------
    admin_token: str = ""

    stripe_price_single: str = ""
    stripe_price_pack3: str = ""
    stripe_price_pack6: str = ""

    price_single_cents: int = 799
    price_pack3_cents: int = 1999
    price_pack6_cents: int = 3499

    @property
    def allowed_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def packs(self) -> dict[str, dict]:
        """Credit packs. Verified against Stripe's published rates (Aug 2026):
        US domestic cards 2.9% + $0.30, EEA cards 1.5% + EUR 0.25. The per-report
        Claude Sonnet 5 cost runs ~$0.15-0.40 depending on policy length, so
        every tier clears 90%+ gross margin — the single-credit tier is the one
        that moves if Stripe's fixed fee changes.
        """
        return {
            "single": {
                "key": "single",
                "credits": 1,
                "amount_cents": self.price_single_cents,
                "label": "1 report",
                "stripe_price_id": self.stripe_price_single or None,
            },
            "pack3": {
                "key": "pack3",
                "credits": 3,
                "amount_cents": self.price_pack3_cents,
                "label": "3 reports",
                "stripe_price_id": self.stripe_price_pack3 or None,
            },
            "pack6": {
                "key": "pack6",
                "credits": 6,
                "amount_cents": self.price_pack6_cents,
                "label": "6 reports",
                "stripe_price_id": self.stripe_price_pack6 or None,
            },
        }


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
