from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    MASTER_PASSWORD: str = "english123"
    SECRET_KEY: str = "change-me-in-production"
    ACCESS_TOKEN_EXPIRE_DAYS: int = 30
    DATABASE_URL: str = "sqlite+aiosqlite:///./srs.db"

    class Config:
        env_file = ".env"


settings = Settings()
