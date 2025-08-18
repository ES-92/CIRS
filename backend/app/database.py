# app/database.py
from __future__ import annotations

import os
from typing import Iterator

from sqlmodel import SQLModel, Session, create_engine

# Eine Quelle der Wahrheit für Alembic & App
# Im Compose ist CRIS_DB_URL gesetzt (Postgres).
# Fallback nur für lokale Experimente möglich.
DB_URL = os.getenv(
    "CRIS_DB_URL",
    "postgresql+psycopg2://cirs:cirs@db:5432/cirs",  # Default passend zum Compose
)

# Nur für SQLite werden connect_args benötigt
connect_args = {"check_same_thread": False} if DB_URL.startswith("sqlite") else {}

engine = create_engine(
    DB_URL,
    echo=False,          # bei Bedarf auf True stellen
    pool_pre_ping=True,  # stabiler bei kurzlebigen Verbindungen
    connect_args=connect_args,
)


def get_session() -> Iterator[Session]:
    """Yield-Session für FastAPI Depends."""
    with Session(engine) as session:
        yield session


def init_db(create: bool = False) -> None:
    """
    Nur für DEV: Tabellen direkt erzeugen.
    In PROD bitte ausschließlich Alembic nutzen.
    """
    if not create:
        return
    # sicherstellen, dass alle Models registriert sind
    import app.models  # noqa: F401  (side-effect: registriert Tabellen)
    SQLModel.metadata.create_all(engine)
