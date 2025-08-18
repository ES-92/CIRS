# backend/app/routers/incidents.py
from __future__ import annotations

import io
import os
import enum
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

# --- Versuche primär die zentralen SQLModel-Modelle zu nutzen -----------------
USING_SQLMODEL = False
try:
    # Deine Projektmodelle (bevorzugt)
    from sqlmodel import Session as SQLModelSession, select as sm_select
    from sqlalchemy.orm import joinedload
    from app.database import get_session  # liefert SQLModel-Session
    from app.models import (
        User, Incident, Comment, IncidentWatcher, AuditLog,
        SeverityEnum, CategoryEnum, StatusEnum
    )
    USING_SQLMODEL = True
except Exception:
    # Fallback: reine SQLAlchemy-Variante (nur für Notfälle/Dev)
    USING_SQLMODEL = False
    from sqlalchemy import (
        create_engine, Column, Integer, String, DateTime, Boolean, Enum, JSON,
        ForeignKey, func, and_, or_, select as sa_select
    )
    from sqlalchemy.orm import declarative_base, relationship, Session, sessionmaker, joinedload

    # Settings-Fallback
    class _S:
        db_url = os.getenv("CRIS_DB_URL", "postgresql+psycopg2://cirs:cirs@db:5432/cirs")
        clamav_enabled = os.getenv("CRIS_CLAMAV_ENABLED", "true").lower() == "true"
        clamav_host = os.getenv("CRIS_CLAMAV_HOST", "clamav")
        clamav_port = int(os.getenv("CRIS_CLAMAV_PORT", "3310"))
        clinic_name = os.getenv("CRIS_CLINIC_NAME", "Klinikum")
        uploads_dir = os.getenv("CRIS_UPLOAD_DIR", "/app/app/uploads")
    settings = _S()  # type: ignore

    ENGINE = create_engine(getattr(settings, "db_url", os.getenv("CRIS_DB_URL")), future=True)
    SessionLocal = sessionmaker(bind=ENGINE, autoflush=False, autocommit=False, future=True)

    def get_session():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    Base = declarative_base()

    class RoleEnum(str, enum.Enum):
        user = "user"
        reviewer = "reviewer"
        admin = "admin"

    class SeverityEnum(str, enum.Enum):
        near_miss = "near_miss"
        minor = "minor"
        major = "major"
        severe = "severe"
        critical = "critical"

    class CategoryEnum(str, enum.Enum):
        clinical = "clinical"
        technical = "technical"
        medication = "medication"
        communication = "communication"
        it = "it"
        radiation = "radiation"

    class StatusEnum(str, enum.Enum):
        draft = "draft"
        submitted = "submitted"
        under_review = "under_review"
        closed = "closed"
        reopened = "reopened"

    class User(Base):
        __tablename__ = "users"
        id = Column(Integer, primary_key=True)
        email = Column(String, nullable=False)
        username = Column(String, nullable=False, index=True, unique=True)
        full_name = Column(String)
        hashed_password = Column(String, nullable=False)
        role = Column(Enum(RoleEnum, name="role_enum"), nullable=False)
        is_active = Column(Boolean, nullable=False, default=True)
        created_at = Column(DateTime, nullable=False, default=func.now())

    class Incident(Base):
        __tablename__ = "incidents"
        id = Column(Integer, primary_key=True)
        title = Column(String, nullable=False)
        description = Column(String, nullable=False)
        occurred_at = Column(DateTime, nullable=False)
        reported_at = Column(DateTime, nullable=False, default=func.now())
        severity = Column(Enum(SeverityEnum, name="severity_enum"), nullable=False)
        category = Column(Enum(CategoryEnum, name="category_enum"), nullable=False)
        status = Column(Enum(StatusEnum, name="incident_status_enum"), nullable=False, default=StatusEnum.draft)
        status_changed_at = Column(DateTime)
        location = Column(String)
        attachments = Column(JSON, nullable=False, default=list)
        is_anonymous = Column(Boolean, nullable=False, default=False)
        patient_harm = Column(Boolean)
        corrective_actions = Column(String)
        reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)
        assignee_id = Column(Integer, ForeignKey("users.id"))
        reporter = relationship("User", foreign_keys=[reporter_id])
        assignee = relationship("User", foreign_keys=[assignee_id])

    class Comment(Base):
        __tablename__ = "comments"
        id = Column(Integer, primary_key=True)
        incident_id = Column(Integer, ForeignKey("incidents.id"), nullable=False, index=True)
        author_id = Column(Integer, ForeignKey("users.id"))
        content = Column(String, nullable=False)
        created_at = Column(DateTime, nullable=False, default=func.now())
        author = relationship("User")

    class IncidentWatcher(Base):
        __tablename__ = "incident_watchers"
        incident_id = Column(Integer, ForeignKey("incidents.id"), primary_key=True)
        user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
        created_at = Column(DateTime, nullable=False, default=func.now())
        user = relationship("User")

    class AuditLog(Base):
        __tablename__ = "audit_logs"
        id = Column(Integer, primary_key=True)
        created_at = Column(DateTime, nullable=False, default=func.now())
        user_id = Column(Integer, ForeignKey("users.id"))
        action = Column(String, nullable=False)
        entity = Column(String, nullable=False)
        entity_id = Column(Integer)
        details_json = Column(String)
        prev_hash = Column(String)
        hash = Column(String)

    # dev-safety: Tabellen erzeugen, wenn Fallback aktiv
    try:
        Base.metadata.create_all(ENGINE)
    except Exception:
        pass

# Settings (wenn SQLModel-Pfad aktiv, aus config lesen)
if USING_SQLMODEL:
    try:
        from app.config import settings  # type: ignore
    except Exception:
        class _S:
            uploads_dir = "/app/app/uploads"
            clamav_enabled = True
            clamav_host = "clamav"
            clamav_port = 3310
            clinic_name = "CIRS"
        settings = _S()  # type: ignore

# --- Tooling & Helpers --------------------------------------------------------
try:
    import clamd  # optional
except Exception:
    clamd = None  # type: ignore

try:
    # bevorzugt sqlmodel.select
    sa_select = sm_select  # type: ignore
except Exception:
    from sqlalchemy import select as sa_select  # type: ignore

from sqlalchemy import func, and_, or_  # kompatibel beides

UPLOAD_DIR = Path(getattr(settings, "uploads_dir", "/app/app/uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

class IncidentOut(BaseModel):
    id: int
    title: str
    description: str
    occurred_at: datetime
    reported_at: datetime
    severity: str
    category: str
    status: str
    status_changed_at: Optional[datetime] = None
    location: Optional[str] = None
    attachments: List[str] = []
    is_anonymous: bool
    patient_harm: Optional[bool] = None
    corrective_actions: Optional[str] = None
    reporter_id: int
    assignee_id: Optional[int] = None
    assignee_username: Optional[str] = None
    reporter_username: Optional[str] = None

class CommentOut(BaseModel):
    id: int
    incident_id: int
    author_id: Optional[int] = None
    author_username: Optional[str] = None
    content: str
    created_at: datetime

class WatcherOut(BaseModel):
    incident_id: int
    user_id: int
    username: Optional[str] = None
    created_at: datetime

class PageIncidents(BaseModel):
    items: List[IncidentOut]
    total: int
    page: int
    page_size: int

class IdsBody(BaseModel):
    ids: List[int]

class CommentIn(BaseModel):
    content: str

def _val(x):
    # Enum -> value, sonst str(x) für Serialisierung
    return x.value if isinstance(x, enum.Enum) else (x if x is None else str(x))

def _to_incident_out(row) -> IncidentOut:
    return IncidentOut(
        id=row.id,
        title=row.title,
        description=row.description,
        occurred_at=row.occurred_at,
        reported_at=row.reported_at,
        severity=_val(row.severity),
        category=_val(row.category),
        status=_val(row.status),
        status_changed_at=row.status_changed_at,
        location=row.location,
        attachments=list(row.attachments or []),
        is_anonymous=bool(row.is_anonymous),
        patient_harm=row.patient_harm,
        corrective_actions=row.corrective_actions,
        reporter_id=row.reporter_id,
        assignee_id=row.assignee_id,
        assignee_username=getattr(getattr(row, "assignee", None), "username", None),
        reporter_username=getattr(getattr(row, "reporter", None), "username", None),
    )

def _audit(db, user_id: Optional[int], action: str, entity: str, entity_id: Optional[int], details: Dict[str, Any] | None = None):
    try:
        log = AuditLog(user_id=user_id, action=action, entity=entity, entity_id=entity_id, details_json=str(details or {}))
        if hasattr(db, "add"):
            db.add(log)
    except Exception:
        pass  # Audit darf nie die Hauptfunktion stören

def _parse_dt(s: str) -> datetime:
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        raise HTTPException(422, detail="occurred_at muss ISO-8601 sein")

def _clam_scan_if_enabled(file: UploadFile):
    enabled = bool(getattr(settings, "clamav_enabled", True))
    if not enabled or clamd is None:
        return
    try:
        host = getattr(settings, "clamav_host", "clamav")
        port = int(getattr(settings, "clamav_port", 3310))
        cd = clamd.ClamdNetworkSocket(host=host, port=port)
        data = file.file.read()
        file.file.seek(0)
        res = cd.instream(io.BytesIO(data))
        status = res.get('stream', ("OK", ""))[0]
        if status != "OK":
            raise HTTPException(400, detail=f"Virus erkannt: {res}")
    except HTTPException:
        raise
    except Exception:
        # in DEV tolerieren
        pass

# --- Auth-Dependency ----------------------------------------------------------
try:
    from app.routers.auth import get_current_user  # type: ignore
except Exception:
    def get_current_user():
        raise HTTPException(status_code=401, detail="Auth required")

# --- Router -------------------------------------------------------------------
router = APIRouter(prefix="/incidents", tags=["incidents"])

# LIST
@router.get("", response_model=PageIncidents, summary="List incidents")
@router.get("/", response_model=PageIncidents, include_in_schema=False)
def list_incidents(
    q: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None, description="YYYY-MM-DD"),
    date_to: Optional[str] = Query(None, description="YYYY-MM-DD"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    sort_by: str = Query("reported_at"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    db = Depends(get_session),
    user = Depends(get_current_user),
):
    # Bedingungen
    conds = []
    if q:
        like = f"%{q}%"
        conds.append(or_(Incident.title.ilike(like), Incident.description.ilike(like), Incident.location.ilike(like)))
    if severity:
        conds.append(Incident.severity == SeverityEnum(severity))
    if category:
        conds.append(Incident.category == CategoryEnum(category))
    if status:
        conds.append(Incident.status == StatusEnum(status))
    if date_from:
        try:
            d = datetime.fromisoformat(date_from)
        except Exception:
            from datetime import datetime as _dt
            d = _dt.strptime(date_from, "%Y-%m-%d")
        conds.append(Incident.reported_at >= d)
    if date_to:
        try:
            d2 = datetime.fromisoformat(date_to)
        except Exception:
            from datetime import datetime as _dt
            d2 = _dt.strptime(date_to, "%Y-%m-%d")
        conds.append(Incident.reported_at < d2 + timedelta(days=1))

    # COUNT separat & simpel
    count_q = sa_select(func.count()).select_from(Incident)
    if conds:
        count_q = count_q.where(and_(*conds))
    total = 0
    if hasattr(db, "exec"):  # SQLModel
        total = db.exec(count_q).one()[0] or 0
    else:  # SQLAlchemy
        total = db.execute(count_q).scalar() or 0

    # Datensätze
    sort_map = {
        "reported_at": Incident.reported_at,
        "occurred_at": Incident.occurred_at,
        "severity": Incident.severity,
        "status": Incident.status,
        "id": Incident.id,
    }
    sort_col = sort_map.get(sort_by, Incident.reported_at)
    order = sort_col.asc() if sort_dir == "asc" else sort_col.desc()

    stmt = sa_select(Incident).options(
        joinedload(Incident.assignee),
        joinedload(Incident.reporter),
    )
    if conds:
        stmt = stmt.where(and_(*conds))
    stmt = stmt.order_by(order).offset((page - 1) * page_size).limit(page_size)

    if hasattr(db, "exec"):
        items = db.exec(stmt).all()
    else:
        items = db.execute(stmt).scalars().all()

    return PageIncidents(
        items=[_to_incident_out(i) for i in items],
        total=total,
        page=page,
        page_size=page_size,
    )

# CREATE
@router.post("", response_model=IncidentOut, summary="Create incident")
@router.post("/", response_model=IncidentOut, include_in_schema=False)
async def create_incident(
    title: str = Form(...),
    description: str = Form(...),
    occurred_at: str = Form(..., description="ISO-8601"),
    severity: str = Form(...),
    category: str = Form(...),
    location: Optional[str] = Form(None),
    is_anonymous: bool = Form(False),
    patient_harm: Optional[bool] = Form(None),
    corrective_actions: Optional[str] = Form(None),
    files: Optional[List[UploadFile]] = File(None, description="attachments"),
    db = Depends(get_session),
    user = Depends(get_current_user),
):
    try:
        sev = SeverityEnum(severity)
        cat = CategoryEnum(category)
    except Exception:
        raise HTTPException(422, detail="Ungültige 'severity' oder 'category'")
    occ = _parse_dt(occurred_at)

    # Uploads
    filenames: List[str] = []
    for f in files or []:
        _clam_scan_if_enabled(f)
        safe_name = os.path.basename(f.filename or "upload.bin")
        target = UPLOAD_DIR / safe_name
        i = 1
        stem, suffix = target.stem, target.suffix
        while target.exists():
            target = UPLOAD_DIR / f"{stem}_{i}{suffix}"
            i += 1
        with target.open("wb") as out:
            for chunk in iter(lambda: f.file.read(1024 * 1024), b""):
                out.write(chunk)
        f.file.seek(0)
        filenames.append(target.name)

    inc = Incident(
        title=title,
        description=description,
        occurred_at=occ,
        reported_at=datetime.utcnow(),
        severity=sev,
        category=cat,
        status=StatusEnum.draft,
        status_changed_at=None,
        location=location,
        attachments=filenames,
        is_anonymous=is_anonymous,
        patient_harm=patient_harm,
        corrective_actions=corrective_actions,
        reporter_id=getattr(user, "id", None) or getattr(user, "user_id", None) or 0,
    )
    if hasattr(db, "add"):
        db.add(inc)
    if hasattr(db, "flush"):
        db.flush()
    _audit(db, getattr(user, "id", None), "create", "incident", getattr(inc, "id", None), {"title": title})
    if hasattr(db, "commit"):
        db.commit()
    if hasattr(db, "refresh"):
        db.refresh(inc)
    return _to_incident_out(inc)

# READ
@router.get("/{incident_id}", response_model=IncidentOut, summary="Get incident")
def get_incident(incident_id: int, db = Depends(get_session), user = Depends(get_current_user)):
    if hasattr(db, "get"):
        inc = db.get(Incident, incident_id)
    else:
        inc = db.exec(sa_select(Incident).where(Incident.id == incident_id)).first()
    if not inc:
        raise HTTPException(404, detail="Not found")
    return _to_incident_out(inc)

# SUBMIT
@router.post("/{incident_id}/submit", response_model=IncidentOut, summary="Submit draft")
def submit_incident(incident_id: int, db = Depends(get_session), user = Depends(get_current_user)):
    if hasattr(db, "get"):
        inc = db.get(Incident, incident_id)
    else:
        inc = db.exec(sa_select(Incident).where(Incident.id == incident_id)).first()
    if not inc:
        raise HTTPException(404, detail="Not found")
    inc.status = StatusEnum.submitted
    inc.status_changed_at = datetime.utcnow()
    _audit(db, getattr(user, "id", None), "submit", "incident", getattr(inc, "id", None), {})
    db.commit(); db.refresh(inc)
    return _to_incident_out(inc)

# STATUS
@router.post("/{incident_id}/status", response_model=IncidentOut, summary="Change status")
def change_status(incident_id: int, status: str = Query(...), db = Depends(get_session), user = Depends(get_current_user)):
    if hasattr(db, "get"):
        inc = db.get(Incident, incident_id)
    else:
        inc = db.exec(sa_select(Incident).where(Incident.id == incident_id)).first()
    if not inc:
        raise HTTPException(404, detail="Not found")
    try:
        inc.status = StatusEnum(status)
    except Exception:
        raise HTTPException(422, detail="Ungültiger Status")
    inc.status_changed_at = datetime.utcnow()
    _audit(db, getattr(user, "id", None), "status_change", "incident", getattr(inc, "id", None), {"status": status})
    db.commit(); db.refresh(inc)
    return _to_incident_out(inc)

# ASSIGN
@router.post("/{incident_id}/assign", response_model=IncidentOut, summary="Assign/unassign reviewer")
def assign_incident(incident_id: int, user_id: Optional[int] = Query(None), db = Depends(get_session), user = Depends(get_current_user)):
    if hasattr(db, "get"):
        inc = db.get(Incident, incident_id)
    else:
        inc = db.exec(sa_select(Incident).where(Incident.id == incident_id)).first()
    if not inc:
        raise HTTPException(404, detail="Not found")
    inc.assignee_id = user_id
    _audit(db, getattr(user, "id", None), "assign", "incident", getattr(inc, "id", None), {"assignee_id": user_id})
    db.commit(); db.refresh(inc)
    return _to_incident_out(inc)

# COMMENTS
@router.get("/{incident_id}/comments", response_model=List[CommentOut], summary="List comments")
def list_comments(incident_id: int, db = Depends(get_session), user = Depends(get_current_user)):
    stmt = sa_select(Comment).options(joinedload(Comment.author)).where(Comment.incident_id == incident_id).order_by(Comment.created_at.asc())
    rows = (db.exec(stmt).all() if hasattr(db, "exec") else db.execute(stmt).scalars().all())
    return [
        CommentOut(
            id=r.id,
            incident_id=r.incident_id,
            author_id=r.author_id,
            author_username=getattr(getattr(r, "author", None), "username", None),
            content=r.content,
            created_at=r.created_at,
        )
        for r in rows
    ]

@router.post("/{incident_id}/comments", response_model=CommentOut, summary="Add comment")
def add_comment(incident_id: int, payload: CommentIn, db = Depends(get_session), user = Depends(get_current_user)):
    content = (payload.content or "").strip()
    if not content:
        raise HTTPException(422, detail="content required")
    c = Comment(incident_id=incident_id, author_id=getattr(user, "id", None), content=content)
    db.add(c); _audit(db, getattr(user, "id", None), "comment", "incident", incident_id, {})
    db.commit(); db.refresh(c)
    return CommentOut(
        id=c.id, incident_id=c.incident_id, author_id=c.author_id,
        author_username=None, content=c.content, created_at=c.created_at,
    )

# WATCHERS
@router.get("/{incident_id}/watchers", response_model=List[WatcherOut], summary="List watchers")
def list_watchers(incident_id: int, db = Depends(get_session), user = Depends(get_current_user)):
    stmt = sa_select(IncidentWatcher).options(joinedload(IncidentWatcher.user)).where(IncidentWatcher.incident_id == incident_id)
    rows = (db.exec(stmt).all() if hasattr(db, "exec") else db.execute(stmt).scalars().all())
    return [
        WatcherOut(
            incident_id=w.incident_id,
            user_id=w.user_id,
            username=getattr(getattr(w, "user", None), "username", None),
            created_at=w.created_at,
        )
        for w in rows
    ]

@router.post("/{incident_id}/watchers", response_model=List[WatcherOut], summary="Add watcher")
def add_watcher(incident_id: int, user_id: int = Query(...), db = Depends(get_session), user = Depends(get_current_user)):
    # exist checks
    if hasattr(db, "get"):
        inc = db.get(Incident, incident_id)
        u = db.get(User, user_id)
    else:
        inc = db.exec(sa_select(Incident).where(Incident.id == incident_id)).first()
        u = db.exec(sa_select(User).where(User.id == user_id)).first()
    if not inc: raise HTTPException(404, "Incident not found")
    if not u:   raise HTTPException(404, "User not found")

    if hasattr(db, "get"):
        exist = db.get(IncidentWatcher, (incident_id, user_id))
    else:
        exist = db.exec(sa_select(IncidentWatcher).where(
            (IncidentWatcher.incident_id == incident_id) & (IncidentWatcher.user_id == user_id)
        )).first()

    if not exist:
        db.add(IncidentWatcher(incident_id=incident_id, user_id=user_id))
        _audit(db, getattr(user, "id", None), "watch_add", "incident", incident_id, {"user_id": user_id})
        db.commit()
    return list_watchers(incident_id, db, user)

@router.delete("/{incident_id}/watchers/{user_id}", response_model=List[WatcherOut], summary="Remove watcher")
def remove_watcher(incident_id: int, user_id: int, db = Depends(get_session), user = Depends(get_current_user)):
    if hasattr(db, "get"):
        w = db.get(IncidentWatcher, (incident_id, user_id))
    else:
        w = db.exec(sa_select(IncidentWatcher).where(
            (IncidentWatcher.incident_id == incident_id) & (IncidentWatcher.user_id == user_id)
        )).first()
    if w:
        db.delete(w)
        _audit(db, getattr(user, "id", None), "watch_remove", "incident", incident_id, {"user_id": user_id})
        db.commit()
    return list_watchers(incident_id, db, user)

# BULK
@router.post("/bulk/status", response_model=dict, summary="Bulk status change")
def bulk_status(status: str = Query(...), body: IdsBody | None = None, db = Depends(get_session), user = Depends(get_current_user)):
    if not body or not body.ids:
        return {"updated": 0}
    try:
        s = StatusEnum(status)
    except Exception:
        raise HTTPException(422, detail="Ungültiger Status")
    stmt = sa_select(Incident).where(Incident.id.in_(body.ids))
    rows = (db.exec(stmt).all() if hasattr(db, "exec") else db.execute(stmt).scalars().all())
    now = datetime.utcnow()
    for inc in rows:
        inc.status = s
        inc.status_changed_at = now
        _audit(db, getattr(user, "id", None), "bulk_status", "incident", getattr(inc, "id", None), {"status": status})
    db.commit()
    return {"updated": len(rows)}

@router.post("/bulk/assign", response_model=dict, summary="Bulk assign")
def bulk_assign(user_id: Optional[int] = Query(None), body: IdsBody | None = None, db = Depends(get_session), user = Depends(get_current_user)):
    if not body or not body.ids:
        return {"updated": 0}
    stmt = sa_select(Incident).where(Incident.id.in_(body.ids))
    rows = (db.exec(stmt).all() if hasattr(db, "exec") else db.execute(stmt).scalars().all())
    for inc in rows:
        inc.assignee_id = user_id
        _audit(db, getattr(user, "id", None), "bulk_assign", "incident", getattr(inc, "id", None), {"assignee_id": user_id})
    db.commit()
    return {"updated": len(rows)}

# STATS
@router.get("/stats/summary", response_model=dict, summary="Incidents summary KPIs")
def incidents_summary(days: int = Query(30, ge=1, le=365), db = Depends(get_session), user = Depends(get_current_user)):
    since = datetime.utcnow() - timedelta(days=days)
    base = sa_select(Incident).where(Incident.reported_at >= since)

    # total
    total_q = sa_select(func.count()).select_from(Incident).where(Incident.reported_at >= since)
    total = (db.exec(total_q).one()[0] if hasattr(db, "exec") else db.execute(total_q).scalar()) or 0

    # group by
    by_status = dict(
        (db.exec(sa_select(Incident.status, func.count()).where(Incident.reported_at >= since).group_by(Incident.status)).all()
         if hasattr(db, "exec") else
         db.execute(sa_select(Incident.status, func.count()).where(Incident.reported_at >= since).group_by(Incident.status)).all())
    )
    by_severity = dict(
        (db.exec(sa_select(Incident.severity, func.count()).where(Incident.reported_at >= since).group_by(Incident.severity)).all()
         if hasattr(db, "exec") else
         db.execute(sa_select(Incident.severity, func.count()).where(Incident.reported_at >= since).group_by(Incident.severity)).all())
    )
    # Normalize keys to str
    by_status = {_val(k): v for k, v in by_status.items()}
    by_severity = {_val(k): v for k, v in by_severity.items()}

    return {"days": days, "total": int(total), "by_status": by_status, "by_severity": by_severity}

# DOWNLOAD
@router.get("/download/{filename}", summary="Download attachment", responses={200: {"content": {"application/octet-stream": {}}}})
def download_attachment(filename: str, user = Depends(get_current_user)):
    safe = os.path.basename(filename)
    path = UPLOAD_DIR / safe
    if not path.exists():
        raise HTTPException(404, detail="File not found")
    return FileResponse(path, filename=safe)

# EXPORT PDF
@router.get("/{incident_id}/export/pdf", summary="Export incident as PDF", responses={200: {"content": {"application/pdf": {}}}})
def export_pdf(incident_id: int, db = Depends(get_session), user = Depends(get_current_user)):
    if hasattr(db, "get"):
        inc = db.get(Incident, incident_id)
    else:
        inc = db.exec(sa_select(Incident).where(Incident.id == incident_id)).first()
    if not inc:
        raise HTTPException(404, detail="Not found")

    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas
    except Exception:
        raise HTTPException(500, detail="reportlab nicht installiert")

    buff = io.BytesIO()
    c = canvas.Canvas(buff, pagesize=A4)
    w, h = A4
    y = h - 40

    def line(txt: str):
        nonlocal y
        c.drawString(40, y, txt)
        y -= 16

    c.setTitle(f"Incident #{inc.id}")
    c.setFont("Helvetica-Bold", 14)
    line(getattr(settings, "clinic_name", "CIRS"))
    c.setFont("Helvetica", 11)
    line(f"Incident #{inc.id}")
    line(f"Title: {inc.title}")
    line(f"Status: {_val(inc.status)}")
    line(f"Severity: {_val(inc.severity)}   Category: {_val(inc.category)}")
    line(f"Occurred: {inc.occurred_at}   Reported: {inc.reported_at}")
    if inc.location:
        line(f"Location: {inc.location}")
    line("Description:")
    c.setFont("Helvetica", 10)
    for para in (inc.description or "").splitlines() or ["-"]:
        for chunk in [para[i:i+100] for i in range(0, len(para), 100)]:
            line(chunk)
    c.showPage()
    c.save()
    buff.seek(0)
    return StreamingResponse(buff, media_type="application/pdf",
                             headers={"Content-Disposition": f'inline; filename="incident_{inc.id}.pdf"'} )
