# backend/app/config.py
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    app_name: str = "CIRS"
    jwt_secret: str = Field("CHANGE_ME_DEV_SECRET", env="CRIS_JWT_SECRET")
    jwt_algo: str = "HS256"
    jwt_exp_minutes: int = 60 * 8
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    # Email SMTP
    smtp_host: str | None = Field(None, env="CRIS_SMTP_HOST")
    smtp_port: int = Field(587, env="CRIS_SMTP_PORT")
    smtp_user: str | None = Field(None, env="CRIS_SMTP_USER")
    smtp_password: str | None = Field(None, env="CRIS_SMTP_PASSWORD")
    smtp_starttls: bool = Field(True, env="CRIS_SMTP_STARTTLS")
    smtp_from: str | None = Field(None, env="CRIS_SMTP_FROM")

    # Upload policy
    max_upload_mb: int = Field(10, env="CRIS_MAX_UPLOAD_MB")
    clamav_enabled: bool = Field(True, env="CRIS_CLAMAV_ENABLED")
    clamav_host: str = Field("clamav", env="CRIS_CLAMAV_HOST")
    clamav_port: int = Field(3310, env="CRIS_CLAMAV_PORT")

    # Bootstrap admin
    bootstrap_admin_email: str = Field("admin@cris.local", env="CRIS_ADMIN_EMAIL")
    bootstrap_admin_password: str = Field("admin", env="CRIS_ADMIN_PASSWORD")

    # OIDC / Keycloak
    oidc_enabled: bool = Field(False, env="CRIS_OIDC_ENABLED")
    oidc_issuer: str | None = Field(None, env="CRIS_OIDC_ISSUER")  # z. B. https://keycloak/auth/realms/clinic
    oidc_client_id: str | None = Field(None, env="CRIS_OIDC_CLIENT_ID")
    oidc_audience: str | None = Field(None, env="CRIS_OIDC_AUDIENCE")

    # Clinic CI (PDF)
    clinic_name: str = Field("Klinikum Musterstadt", env="CRIS_CLINIC_NAME")
    clinic_logo_path: str | None = Field(None, env="CRIS_CLINIC_LOGO_PATH")


settings = Settings()
