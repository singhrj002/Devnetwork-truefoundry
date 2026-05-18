from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    database_url: str = "postgresql+asyncpg://unmapped:unmapped@localhost:5433/unmapped"

    openrouter_api_key: str = ""
    # Gemma 4 powers every agent in the council.
    #   google/gemma-4-27b-it  — best quality, runs in the cloud (council default)
    #   google/gemma-4-31b-it  — larger, more capacity for complex reasoning
    #   google/gemma-4-e4b-it  — lightweight, designed to run on-device / offline-first
    #   google/gemma-4-e2b-it  — smallest edge variant (sub-2B params)
    # Override via OPENROUTER_MODEL env var without touching code.
    openrouter_model: str = "google/gemma-4-27b-it"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_app_title: str = "Lumen"
    openrouter_app_referrer: str = "http://localhost:3000"

    elevenlabs_api_key: str = ""
    elevenlabs_voice_id: str = "21m00Tcm4TlvDq8ikWAM"
    elevenlabs_model_id: str = "eleven_turbo_v2_5"
    elevenlabs_stt_model: str = "scribe_v1"

    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    frontend_origin: str = "http://localhost:3000"


@lru_cache
def get_settings() -> Settings:
    return Settings()
