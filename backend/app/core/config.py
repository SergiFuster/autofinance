from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    app_name: str = "AutoFinance"
    api_prefix: str = "/api"
    cors_origins: str = "*"

    # Database
    database_url: str = "postgresql+psycopg2://autofinance:autofinance@db:5432/autofinance"

    # Redis / Celery
    redis_url: str = "redis://redis:6379/0"
    celery_broker_url: str = "redis://redis:6379/1"
    celery_result_backend: str = "redis://redis:6379/2"

    # Qdrant
    qdrant_url: str = "http://qdrant:6333"
    qdrant_collection: str = "autofinance_docs"

    # Default LLM provider (overridable via UI/DB)
    default_llm_provider: str = "ollama"
    default_ollama_base_url: str = "http://host.docker.internal:11434"
    default_chat_model: str = "llama3.1"
    default_embedding_model: str = "nomic-embed-text"

    # Uploads
    upload_dir: str = "/data/uploads"
    max_upload_mb: int = 50


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
