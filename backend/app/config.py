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

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.user_timezone)


settings = Settings()
