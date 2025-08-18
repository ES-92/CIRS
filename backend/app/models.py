# app/models.py
from typing import Optional
from datetime import datetime
from enum import Enum

from sqlalchemy import CheckConstraint, Enum as SAEnum, JSON
from sqlmodel import SQLModel, Field, Relationship


# --------------------
# Enums
# --------------------
class Role(str, Enum):
    user = "user"
    reviewer = "reviewer"
    admin = "admin"


class IncidentStatus(str, Enum):
    draft = "draft"
    submitted = "submitted"
    under_review = "under_review"
    closed = "closed"
    reopened = "reopened"


class Severity(str, Enum):
    near_miss = "near_miss"
    minor = "minor"
    major = "major"
    severe = "severe"
    critical = "critical"


class Category(str, Enum):
    clinical = "clinical"
    technical = "technical"
    medication = "medication"
    communication = "communication"
    it = "it"
    radiation = "radiation"


# --------------------
# User
# --------------------
class User(SQLModel, table=True):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role IN ('user','reviewer','admin')", name="ck_users_role"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)

    email: str = Field(index=True, unique=True)
    username: str = Field(index=True, unique=True)

    full_name: Optional[str] = None
    hashed_password: str

    role: Role = Field(
        default=Role.user,
        sa_type=SAEnum(Role, name="role_enum"),
    )

    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Von diesem User gemeldete Incidents
    incidents: list["Incident"] = Relationship(
        back_populates="reporter",
        sa_relationship_kwargs={
            "primaryjoin": "Incident.reporter_id==User.id",
            "foreign_keys": "Incident.reporter_id",
        },
    )

    # Diesem User zugewiesene Incidents (Reviewer/Admin)
    assigned_incidents: list["Incident"] = Relationship(
        back_populates="assignee",
        sa_relationship_kwargs={
            "primaryjoin": "Incident.assignee_id==User.id",
            "foreign_keys": "Incident.assignee_id",
        },
    )

    comments: list["Comment"] = Relationship(back_populates="author")

    # Watch-Links
    watching_links: list["IncidentWatcher"] = Relationship(
        back_populates="user",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )


# --------------------
# Incident
# --------------------
class Incident(SQLModel, table=True):
    __tablename__ = "incidents"
    __table_args__ = (
        CheckConstraint(
            "status IN ('draft','submitted','under_review','closed','reopened')",
            name="ck_incident_status",
        ),
        CheckConstraint(
            "severity IN ('near_miss','minor','major','severe','critical')",
            name="ck_incident_severity",
        ),
        CheckConstraint(
            "category IN ('clinical','technical','medication','communication','it','radiation')",
            name="ck_incident_category",
        ),
    )

    id: Optional[int] = Field(default=None, primary_key=True)

    title: str
    description: str
    occurred_at: datetime
    reported_at: datetime = Field(default_factory=datetime.utcnow)

    severity: Severity = Field(index=True, sa_type=SAEnum(Severity, name="severity_enum"))
    category: Category = Field(index=True, sa_type=SAEnum(Category, name="category_enum"))
    status: IncidentStatus = Field(
        default=IncidentStatus.draft,
        index=True,
        sa_type=SAEnum(IncidentStatus, name="incident_status_enum"),
    )

    status_changed_at: datetime | None = Field(default=None, index=True)

    location: Optional[str] = Field(default=None, index=True)

    # Dateienliste als JSON
    attachments: list[str] = Field(default_factory=list, sa_type=JSON)

    is_anonymous: bool = Field(default=False)
    patient_harm: Optional[bool] = None
    corrective_actions: Optional[str] = None

    # Reporter
    reporter_id: int = Field(foreign_key="users.id", index=True)
    reporter: Optional["User"] = Relationship(
        back_populates="incidents",
        sa_relationship_kwargs={
            "foreign_keys": "Incident.reporter_id",
        },
    )

    # Assignee (Reviewer/Admin)
    assignee_id: int | None = Field(default=None, foreign_key="users.id")
    assignee: Optional["User"] = Relationship(
        back_populates="assigned_incidents",
        sa_relationship_kwargs={
            "foreign_keys": "Incident.assignee_id",
        },
    )

    # Relationen
    comments: list["Comment"] = Relationship(back_populates="incident")

    # Watcher-Links (Join-Tabelle)
    watcher_links: list["IncidentWatcher"] = Relationship(
        back_populates="incident",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )


# --------------------
# Comment
# --------------------
class Comment(SQLModel, table=True):
    __tablename__ = "comments"

    id: Optional[int] = Field(default=None, primary_key=True)
    incident_id: int = Field(foreign_key="incidents.id", index=True)
    author_id: int = Field(foreign_key="users.id", index=True)
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

    incident: Optional["Incident"] = Relationship(back_populates="comments")
    author: Optional["User"] = Relationship(back_populates="comments")


# --------------------
# AuditLog
# --------------------
class AuditLog(SQLModel, table=True):
    __tablename__ = "audit_logs"

    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    user_id: Optional[int] = Field(default=None, foreign_key="users.id", index=True)
    action: str
    entity: str
    entity_id: Optional[int] = Field(default=None, index=True)
    details_json: Optional[str] = None
    prev_hash: Optional[str] = None
    hash: Optional[str] = None


# --------------------
# Key/Value-AppConfig
# --------------------
class AppConfig(SQLModel, table=True):
    __tablename__ = "app_config"
    key: str = Field(primary_key=True)
    value: str


# --------------------
# Watcher (Join-Tabelle)
# --------------------
class IncidentWatcher(SQLModel, table=True):
    __tablename__ = "incident_watchers"

    incident_id: int = Field(foreign_key="incidents.id", primary_key=True)
    user_id: int = Field(foreign_key="users.id", primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    incident: "Incident" = Relationship(back_populates="watcher_links")
    user: "User" = Relationship(back_populates="watching_links")
