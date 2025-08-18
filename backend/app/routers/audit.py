# backend/app/routers/audit.py
from __future__ import annotations
import hashlib, json, os
from datetime import datetime
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import create_engine, select, func, Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, Session, sessionmaker, joinedload, relationship

# --- Settings / DB session ----------------------------------------------------
try:
    # WICHTIG: nicht wrappern – direkt die Dependency übernehmen!
    from app.database import get_session  # type: ignore
    from sqlmodel import Session as SQLModelSession  # optional, falls du tippen willst
except Exception:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker, Session as SASession
    import os
    class _S:
        db_url = os.getenv("CRIS_DB_URL", "postgresql+psycopg2://cirs:cirs@db:5432/cirs")
    settings = _S()  # type: ignore
    ENGINE = create_engine(getattr(settings, "db_url", os.getenv("CRIS_DB_URL")), future=True)
    SessionLocal = sessionmaker(bind=ENGINE, autoflush=False, autocommit=False, future=True)
    def get_session():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

try:
    from app.routers.auth import get_current_user  # type: ignore
except Exception:
    def get_current_user():
        raise HTTPException(status_code=401, detail="Auth required")

Base = declarative_base()

# --- Minimal ORM (nur was wir brauchen) --------------------------------------
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    username = Column(String)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    user_id = Column(Integer, ForeignKey("users.id"))
    action = Column(String, nullable=False)
    entity = Column(String, nullable=False)
    entity_id = Column(Integer)
    details_json = Column(String)   # JSON-String
    prev_hash = Column(String)
    hash = Column(String)
    user = relationship("User")

# --- Public helper: neue Audit-Zeile mit Hashkette anlegen -------------------
def add_audit_event(
    db: Session,
    user_id: Optional[int],
    action: str,
    entity: str,
    entity_id: Optional[int],
    details: Dict[str, Any] | None = None,
) -> AuditLog:
    # letzten Hash holen
    last: AuditLog | None = db.execute(
        select(AuditLog).order_by(AuditLog.id.desc()).limit(1)
    ).scalars().first()
    prev = last.hash if last and last.hash else ""

    # EIN konsistenter Zeitstempel ohne Mikrosekunden (Hash & created_at)
    ts_dt = datetime.utcnow().replace(microsecond=0)
    payload = {
        "ts": ts_dt.isoformat(timespec="seconds"),
        "user_id": user_id,
        "action": action,
        "entity": entity,
        "entity_id": entity_id,
        "details": details or {},
        "prev_hash": prev,
    }
    msg = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    h = hashlib.sha256(msg).hexdigest()

    row = AuditLog(
        user_id=user_id,
        action=action,
        entity=entity,
        entity_id=entity_id,
        details_json=json.dumps(details or {}, ensure_ascii=False, sort_keys=True),
        prev_hash=prev,
        hash=h,
        created_at=ts_dt,
    )
    db.add(row)
    return row

# --- Schemas ------------------------------------------------------------------
class AuditOut(BaseModel):
    id: int
    created_at: datetime
    user_id: int | None = None
    username: str | None = None
    action: str
    entity: str
    entity_id: int | None = None
    details: str | None = None

class PageAudit(BaseModel):
    items: List[AuditOut]
    total: int
    page: int
    page_size: int

# --- RBAC helper --------------------------------------------------------------
def _role(user) -> str:
    """Gibt 'admin' / 'reviewer' / ... zurück – Enum oder String werden korrekt behandelt."""
    r = getattr(user, "role", None)
    if r is None:
        return ""
    # Enum.value bevorzugen
    v = getattr(r, "value", None)
    if isinstance(v, str):
        return v
    # Fallback: strings wie 'Role.admin' -> 'admin'
    s = str(r)
    if "." in s:
        s = s.split(".")[-1]
    return s.lower()

def _require_privileged(user):
    if _role(user) not in {"reviewer", "admin"}:
        raise HTTPException(403, detail="Insufficient permissions")
# --- Router -------------------------------------------------------------------
router = APIRouter(prefix="/audit", tags=["audit"])

@router.get("", response_model=PageAudit, summary="List audit log")
def list_audit(
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=1, le=500),
    entity: Optional[str] = Query(None),
    entity_id: Optional[int] = Query(None),
    db: Session = Depends(get_session),
    user = Depends(get_current_user),
):
    _require_privileged(user)

    stmt = select(AuditLog).options(joinedload(AuditLog.user)).order_by(AuditLog.id.desc())
    if entity:
        stmt = stmt.where(AuditLog.entity == entity)
    if entity_id is not None:
        stmt = stmt.where(AuditLog.entity_id == entity_id)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars().all()

    items = [
        AuditOut(
            id=r.id,
            created_at=r.created_at,
            user_id=r.user_id,
            username=r.user.username if r.user else None,
            action=r.action,
            entity=r.entity,
            entity_id=r.entity_id,
            details=r.details_json,
        )
        for r in rows
    ]
    return PageAudit(items=items, total=total, page=page, page_size=page_size)

@router.get("/incident/{incident_id}", response_model=List[AuditOut], summary="Timeline by incident")
def timeline(
    incident_id: int,
    db: Session = Depends(get_session),
    user = Depends(get_current_user),
):
    _require_privileged(user)

    rows = db.execute(
        select(AuditLog)
        .options(joinedload(AuditLog.user))
        .where(AuditLog.entity == "incident", AuditLog.entity_id == incident_id)
        .order_by(AuditLog.id.asc())
    ).scalars().all()

    return [
        AuditOut(
            id=r.id,
            created_at=r.created_at,
            user_id=r.user_id,
            username=r.user.username if r.user else None,
            action=r.action,
            entity=r.entity,
            entity_id=r.entity_id,
            details=r.details_json,
        )
        for r in rows
    ]

@router.get("/verify", summary="Verify audit hash chain", response_model=dict)
def verify(db: Session = Depends(get_session), user = Depends(get_current_user)):
    _require_privileged(user)

    rows: list[AuditLog] = db.execute(
        select(AuditLog).order_by(AuditLog.id.asc())
    ).scalars().all()

    prev = ""
    checked = 0
    bad_at = None

    for r in rows:
        payload = {
            "ts": r.created_at.replace(microsecond=0).isoformat(timespec="seconds"),
            "user_id": r.user_id,
            "action": r.action,
            "entity": r.entity,
            "entity_id": r.entity_id,
            "details": json.loads(r.details_json) if r.details_json else {},
            "prev_hash": prev,
        }
        msg = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        expected = hashlib.sha256(msg).hexdigest()
        if r.prev_hash != prev or r.hash != expected:
            bad_at = r.id
            break
        prev = r.hash
        checked += 1

    return {"ok": bad_at is None, "checked": checked, "bad_at_id": bad_at}
