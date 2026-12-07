from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str | None = None
    supabase_url: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    frontend_origins: str = "http://localhost:3000"

    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"
    gemini_embed_model: str = "gemini-embedding-001"
    materials_bucket: str = "course-materials"
    ai_rate_limit_per_hour: int = 60
    ai_timeout_seconds: int = 45
    # Upper bound on each model reply, so one request cannot run up an unbounded bill.
    # On Gemini 2.5 models "thinking" tokens count towards it, so keep it generous.
    ai_max_output_tokens: int = 8192
    tutor_min_similarity: float = 0.45
    # How many proxies in front of the API append to X-Forwarded-For (Render: 1). Rate limits
    # key on the address that the outermost trusted proxy saw; 0 ignores the header.
    trusted_proxy_hops: int = 1

    # Email notifications (optional). Without SMTP_HOST, notifications are in-app only.
    app_url: str = "http://localhost:3000"   # frontend address, for links in emails
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from: str | None = None             # e.g. "BLECA AI <no-reply@example.org>"
    smtp_starttls: bool = True

    # Error reporting (optional): any Sentry-compatible DSN (Sentry, GlitchTip, ...).
    sentry_dsn: str | None = None
    sentry_environment: str = "production"
    sentry_traces_sample_rate: float = 0.0

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.frontend_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
