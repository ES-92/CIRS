from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlmodel import Session, select

from ..database import get_session
from ..schemas import UserOut
from ..models import User
from ..auth import get_current_user, require_role, hash_password

router = APIRouter(prefix="/users", tags=["users"])

# Welche Rollen sind erlaubt?
ALLOWED_ROLES = {"reporter", "reviewer", "admin"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.get("/", response_model=list[UserOut], dependencies=[Depends(require_role("admin"))])
def list_users(session: Session = Depends(get_session)):
    return list(session.exec(select(User)).all())


# -------- Benutzer anlegen (nur Admin) --------

class UserCreateIn(BaseModel):
    email: EmailStr | None = None
    username: str
    password: str
    full_name: str | None = None
    role: str = "reporter"


@router.post("/", response_model=UserOut, dependencies=[Depends(require_role("admin"))])
def create_user(body: UserCreateIn, session: Session = Depends(get_session)):
    # Rollenprüfung
    if body.role not in ALLOWED_ROLES:
        raise HTTPException(status_code=400, detail="invalid role")

    # Eindeutigkeit prüfen
    q = select(User).where(User.username == body.username)
    if body.email is not None:
        q = select(User).where((User.username == body.username) | (User.email == body.email))
    existing = session.exec(q).first()
    if existing:
        raise HTTPException(status_code=409, detail="User already exists")

    u = User(
        email=body.email,
        username=body.username,
        full_name=body.full_name,
        hashed_password=hash_password(body.password),
        role=body.role,
    )
    session.add(u)
    session.commit()
    session.refresh(u)
    return u


# -------- Rolle ändern (nur Admin) --------

class RoleUpdate(BaseModel):
    role: str


@router.patch("/{user_id}/role", response_model=UserOut, dependencies=[Depends(require_role("admin"))])
def change_role(user_id: int, body: RoleUpdate, session: Session = Depends(get_session)):
    if body.role not in ALLOWED_ROLES:
        raise HTTPException(status_code=400, detail="invalid role")

    u = session.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found")

    # Schutz: nie den letzten Admin entfernen
    if u.role == "admin" and body.role != "admin":
        admins = session.exec(select(User).where(User.role == "admin")).all()
        if len(admins) <= 1:
            raise HTTPException(status_code=400, detail="cannot remove last admin")

    u.role = body.role
    session.add(u)
    session.commit()
    session.refresh(u)
    return u
