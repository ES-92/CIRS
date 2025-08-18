# app/routers/stats.py
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlmodel import Session, select
from ..database import get_session
from ..models import Incident
from ..auth import get_current_user

router = APIRouter(prefix="/incidents", tags=["incidents"])

OPEN_STATUSES = {"submitted", "under_review", "reopened"}

@router.get("/stats")
def incidents_stats(session: Session = Depends(get_session), user=Depends(get_current_user)):
    now = datetime.utcnow()
    start = now - timedelta(days=29)  # inkl. heute => 30 Punkte
    # Rohdaten für 30-Tage-Count + Daily
    rows = session.exec(
        select(Incident.reported_at).where(Incident.reported_at >= start)
    ).all()

    # Tagesbuckets vorbereiten
    daily_map = {}
    for i in range(30):
        d = (start + timedelta(days=i)).date()
        daily_map[d] = 0

    for (reported_at,) in rows:
        if reported_at:
            d = reported_at.date()
            if d in daily_map:
                daily_map[d] += 1

    daily = [{"date": d.isoformat(), "count": daily_map[d]} for d in sorted(daily_map.keys())]

    # Offen / Geschlossen
    open_count = session.exec(
        select(Incident).where(Incident.status.in_(OPEN_STATUSES))
    ).count()
    closed_count = session.exec(
        select(Incident).where(Incident.status == "closed")
    ).count()

    return {
        "last_30_count": len(rows),
        "open_count": open_count,
        "closed_count": closed_count,
        "daily": daily,
    }
