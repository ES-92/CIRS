import json, hashlib
from typing import Optional, Iterable
from sqlmodel import Session, select
from .models import User, Incident, Comment, AuditLog

def audit(session: Session, user_id: Optional[int], action: str, entity: str, entity_id: Optional[int], details: dict | None = None):
    prev = session.exec(select(AuditLog).order_by(AuditLog.id.desc())).first()
    prev_hash = prev.hash if prev else None
    payload = f"{user_id}|{action}|{entity}|{entity_id}|{json.dumps(details or {}, sort_keys=True)}|{prev_hash}"
    h = hashlib.sha256(payload.encode()).hexdigest()
    log = AuditLog(user_id=user_id, action=action, entity=entity, entity_id=entity_id, details_json=json.dumps(details or {}), prev_hash=prev_hash, hash=h)
    session.add(log)

def create_user(session: Session, *, email: str, username: str, hashed_password: str, role: str, full_name: str | None) -> User:
    user = User(email=email, username=username, hashed_password=hashed_password, role=role, full_name=full_name)
    session.add(user)
    session.commit()
    session.refresh(user)
    audit(session, user.id, "user_create_self", "user", user.id, {"username": username})
    session.commit()
    return user

def upsert_bootstrap_admin(session: Session, email: str, password_hash: str) -> User:
    existing = session.exec(select(User).where(User.email == email)).first()
    if existing:
        return existing
    admin = User(email=email, username="admin", full_name="Administrator", hashed_password=password_hash, role="admin", is_active=True)
    session.add(admin)
    session.commit()
    session.refresh(admin)
    audit(session, admin.id, "bootstrap_admin", "user", admin.id, {"email": email})
    session.commit()
    return admin

def create_incident(session: Session, reporter_id: int, data: dict, attachments: Iterable[str] | None = None) -> Incident:
    inc = Incident(**data, reporter_id=reporter_id)
    files = list(attachments or [])
    inc.attachments = json.dumps(files)
    session.add(inc)
    session.commit()
    session.refresh(inc)
    audit(session, reporter_id, "incident_create", "incident", inc.id, {"severity": inc.severity, "category": inc.category})
    session.commit()
    return inc

def update_incident(session: Session, inc: Incident, updates: dict, user_id: int) -> Incident:
    for k, v in updates.items():
        if v is not None:
            setattr(inc, k, v)
    session.add(inc)
    session.commit()
    session.refresh(inc)
    audit(session, user_id, "incident_update", "incident", inc.id, updates)
    session.commit()
    return inc

def add_comment(session: Session, inc_id: int, author_id: int, content: str) -> Comment:
    cm = Comment(incident_id=inc_id, author_id=author_id, content=content)
    session.add(cm)
    session.commit()
    session.refresh(cm)
    audit(session, author_id, "comment_add", "incident", inc_id, {"comment_id": cm.id})
    session.commit()
    return cm
