from __future__ import annotations

import os
from functools import lru_cache
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


def _default_database_url() -> str:
    if os.environ.get("VERCEL"):
        return "sqlite:////tmp/researchbridge.db"
    return "sqlite:///./backend/data/researchbridge.db"


def _default_cors_origins() -> list[str]:
    origins = ["http://127.0.0.1:3000", "http://localhost:3000"]
    for env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        host = os.environ.get(env_key, "").strip()
        if host:
            origins.append(f"https://{host}")
    return origins


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="RESEARCHBRIDGE_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = Field(default_factory=_default_database_url)
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=_default_cors_origins
    )
    solver_timeout_seconds: float = Field(default=10.0, gt=0, le=300)

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [part.strip() for part in value.split(",") if part.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
