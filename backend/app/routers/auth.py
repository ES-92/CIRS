# backend/app/routers/auth.py
from __future__ import annotations

from urllib.parse import parse_qs

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session, select

from ..database import get_session
from ..models import User
from ..auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)

# Versuche zentrale Schemas zu nutzen, sonst lokale Fallbacks
try:
    from ..schemas import UserCreate, UserOut, Token as TokenSchema  # type: ignore
    TokenBase = TokenSchema
except Exception:
    class UserCreate(BaseModel):
        email: str
        username: str
        full_name: str | None = None
        password: str
        role: str = "user"

    class UserOut(BaseModel):
        id: int
        email: str
        username: str
        full_name: str | None = None
        role: str
        is_active: bool
        created_at: str

        class Config:
            from_attributes = True  # Pydantic v2: ORM-Mode

    class TokenBase(BaseModel):
        access_token: str
        token_type: str = "bearer"

Token = TokenBase

router = APIRouter(prefix="/auth", tags=["auth"])


# ---------- Registrierung ----------
@router.post("/register", response_model=UserOut)
def register(body: UserCreate, session: Session = Depends(get_session)) -> UserOut:
    existing = session.exec(
        select(User).where((User.username == body.username) | (User.email == body.email))
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already exists")

    user = User(
        email=body.email,
        username=body.username,
        full_name=body.full_name,
        hashed_password=hash_password(body.password),
        role=body.role,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


# ---------- Login: JSON **oder** Form ----------
@router.post("/login", response_model=Token)
async def login(request: Request, session: Session = Depends(get_session)) -> Token:
    """
    Akzeptiert:
      - JSON: {"username":"...", "password":"..."}
      - x-www-form-urlencoded: username=...&password=...
      - multipart/form-data (Fallback)
    """
    raw = await request.body()
    username: str | None = None
    password: str | None = None

    # 1) JSON versuchen
    try:
        data = await request.json()
        if isinstance(data, dict):
            username = data.get("username")
            password = data.get("password")
    except Exception:
        pass

    # 2) x-www-form-urlencoded (roh parsen, falls kein JSON)
    if not username or not password:
        try:
            qs = parse_qs(raw.decode("utf-8") if raw else "")
            username = username or qs.get("username", [None])[0]
            password = password or qs.get("password", [None])[0]
        except Exception:
            pass

    # 3) multipart/form-data (Fallback über Request-Parser)
    if not username or not password:
        try:
            form = await request.form()
            username = username or form.get("username")
            password = password or form.get("password")
        except Exception:
            pass

    if not username or not password:
        raise HTTPException(status_code=400, detail="username/password required")

    user = session.exec(select(User).where(User.username == username)).first()
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token(
        {
            "sub": str(user.id),
            "role": getattr(user.role, "value", str(user.role)),
        }
    )
    return Token(access_token=token, token_type="bearer")


# ---------- Me & Users ----------
@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return current_user


@router.get("/users", response_model=list[UserOut])
def list_users(session: Session = Depends(get_session)) -> list[UserOut]:
    return session.exec(select(User).order_by(User.id.asc())).all()
