from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../.env"), extra="ignore")

    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.8-flash"
    # A parse that takes longer fails with a "try again" message instead of hanging.
    gemini_timeout_seconds: float = 20
    database_url: str = "sqlite:///./data/lifeos.db"
    user_timezone: str = "Asia/Jerusalem"
    cors_origins: list[str] = ["*"]
    # Single-user auth: when set, every route except /health needs "Authorization: Bearer <token>".
    api_token: str | None = None
    # Set in the deploy image so the server refuses to start without API_TOKEN.
    require_auth: bool = False

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.user_timezone)


MIN_TOKEN_LENGTH = 16


def check_auth_config(config: Settings) -> None:
    """Fails fast when a deployment requires auth but has no strong token configured."""
    if config.require_auth and len((config.api_token or "").strip()) < MIN_TOKEN_LENGTH:
        raise RuntimeError(
            f"REQUIRE_AUTH is set but API_TOKEN is missing or shorter than {MIN_TOKEN_LENGTH} "
            "characters; set a long random API_TOKEN"
        )


def docs_options(config: Settings) -> dict[str, None]:
    """Hides /docs, /redoc and /openapi.json when auth is required (i.e. when deployed)."""
    if config.require_auth:
        return {"docs_url": None, "redoc_url": None, "openapi_url": None}
    return {}


settings = Settings()
