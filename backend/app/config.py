from typing import Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/rental_shop_db"
    DIRECT_URL: Optional[str] = None
    SECRET_KEY: str = "CHANGE_THIS_TO_A_SECURE_RANDOM_SECRET_KEY"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 5256000

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
