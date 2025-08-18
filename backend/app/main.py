# backend/app/main.py
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from starlette.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
import importlib
import logging

from .config import settings

# DB-Init (optional)
try:
    from .database import init_db, engine
except Exception:
    init_db, engine = None, None

# Admin-Bootstrap
try:
    from .crud import upsert_bootstrap_admin
    from .auth import hash_password
    from sqlmodel import Session
except Exception:
    upsert_bootstrap_admin = None
    hash_password = None
    Session = None  # type: ignore

log = logging.getLogger("cirs")
logging.basicConfig(
    level=getattr(logging, getattr(settings, "log_level", "INFO").upper(), logging.INFO)
)

def _with_bearer_openapi(app: FastAPI):
    """Fügt global BearerAuth in die Doku ein (Authorize-Button)."""
    if app.openapi_schema:
        return app.openapi_schema
    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )
    comps = schema.setdefault("components", {}).setdefault("securitySchemes", {})
    comps["bearerAuth"] = {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
    # optional: global security (kann pro Route überschrieben werden)
    for path in schema.get("paths", {}).values():
        for method in path.values():
            method.setdefault("security", [{"bearerAuth": []}])
    app.openapi_schema = schema
    return schema


def create_app() -> FastAPI:
    app = FastAPI(
        title="CIRS API",
        version="1.0.3",
        description="Interne API für CIRS",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    # Kein Auto-Redirect bei Slash-Mismatch
    app.router.redirect_slashes = False

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["*"],
    )

    # Router registrieren
    from .routers import auth, incidents, audit, stats, config
    app.include_router(auth.router)
    app.include_router(incidents.router)
    app.include_router(audit.router)
    app.include_router(stats.router)
    app.include_router(config.router, prefix="/config", tags=["config"])

    # optionaler files-Router (wenn vorhanden)
    try:
        files = importlib.import_module("app.routers.files")
        if hasattr(files, "router"):
            app.include_router(files.router)
    except Exception:
        pass

    # Lifecycle
    @app.on_event("startup")
    def _startup():
        # DB initialisieren
        if init_db:
            try:
                init_db()
                log.info("DB initialisiert.")
            except Exception:
                log.exception("DB-Initialisierung fehlgeschlagen")
        else:
            log.warning("init_db() nicht vorhanden – Initialisierung übersprungen.")

        # Bootstrap-Admin (idempotent)
        if upsert_bootstrap_admin and hash_password and engine and Session:
            try:
                with Session(engine) as session:
                    upsert_bootstrap_admin(
                        session,
                        settings.bootstrap_admin_email,
                        hash_password(settings.bootstrap_admin_password),
                    )
                log.info("Bootstrap-Admin geprüft/angelegt.")
            except Exception:
                log.exception("Bootstrap-Admin fehlgeschlagen")

    # Meta/Health
    @app.get("/", tags=["meta"])
    def root():
        return {"app": "CIRS", "version": app.version}

    @app.get("/health", tags=["meta"])
    def health():
        return {"status": "ok", "app": "CIRS", "version": app.version}

    # Fehlerformat
    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(_: Request, exc: StarletteHTTPException):
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_: Request, exc: RequestValidationError):
        return JSONResponse({"detail": exc.errors()}, status_code=422)

    # OpenAPI anpassen
    app.openapi = lambda: _with_bearer_openapi(app)

    # (Optional) deine OpenAPI-Verfeinerung für Incidents anwenden
    try:
        from .openapi_overrides import apply_incidents_openapi_metadata
        apply_incidents_openapi_metadata(app)
    except Exception:
        pass

    return app

app = create_app()
