# app/routers/config.py
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from ..auth import require_role

router = APIRouter(tags=["config"])

# Einfache In-Memory-Variante (für Dev). Wenn du es persistent brauchst,
# kann ich das auf deine AppConfig-Tabelle umbauen.
_SLA_HOURS = 48

class SlaIn(BaseModel):
    sla_hours: int = Field(..., ge=0, le=24*14)

@router.get("/sla")
def get_sla():
    return {"sla_hours": _SLA_HOURS}

@router.post("/sla")
def set_sla(
    sla_hours: int | None = Query(default=None),
    body: SlaIn | None = None,
    _: None = Depends(require_role("admin")),
):
    global _SLA_HOURS
    value = sla_hours if sla_hours is not None else (body.sla_hours if body else None)
    if value is None:
        raise HTTPException(422, "sla_hours required")
    if not (0 <= value <= 24*14):
        raise HTTPException(422, "sla_hours out of range")
    _SLA_HOURS = int(value)
    return {"sla_hours": _SLA_HOURS}
