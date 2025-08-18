from __future__ import annotations
from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, EmailStr

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class UserCreate(BaseModel):
    email: str
    username: str
    full_name: Optional[str] = None
    password: str
    role: str = "reporter"

class UserOut(BaseModel):
    id: int
    email: str
    username: str
    full_name: Optional[str] = None
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class LoginIn(BaseModel):
    username: str
    password: str

class IncidentCreate(BaseModel):
    title: str
    description: str
    occurred_at: datetime
    severity: str
    category: str
    location: Optional[str] = None
    is_anonymous: bool = False
    patient_harm: Optional[bool] = None

class IncidentUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    occurred_at: Optional[datetime] = None
    severity: Optional[str] = None
    category: Optional[str] = None
    location: Optional[str] = None
    status: Optional[str] = None
    is_anonymous: Optional[bool] = None
    patient_harm: Optional[bool] = None
    corrective_actions: Optional[str] = None
    assignee_id: int | None = None

class IncidentOut(BaseModel):
    id: int
    title: str
    description: str
    occurred_at: datetime
    reported_at: datetime
    severity: str
    category: str
    location: Optional[str]
    attachments: List[str]
    status: str
    is_anonymous: bool
    patient_harm: Optional[bool]
    corrective_actions: Optional[str]
    reporter_id: int
    reporter_username: Optional[str]
    assignee_id: int | None = None
    assignee_username: str | None = None
    status_changed_at: datetime | None = None

    class Config:
        from_attributes = True

class CommentCreate(BaseModel):
    content: str

class CommentOut(BaseModel):
    id: int
    incident_id: int
    author_id: int
    content: str
    created_at: datetime
    author_username: Optional[str]

    class Config:
        from_attributes = True

class PageOut(BaseModel):
    items: list[IncidentOut]
    total: int
    page: int
    page_size: int

class WatcherOut(BaseModel):
    user_id: int
    username: str | None = None
    added_at: datetime

class SLAConfigOut(BaseModel):
    sla_hours: int