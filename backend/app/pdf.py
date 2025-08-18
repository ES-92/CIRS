
from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfgen import canvas
import os
from reportlab.lib.units import mm
from .config import settings
from .models import Incident
from datetime import datetime

def _header_footer(c: canvas.Canvas, title: str):
    w, h = A4
    # Header line
    c.setStrokeColor(colors.grey)
    c.setLineWidth(0.5)
    c.line(15*mm, h-20*mm, w-15*mm, h-20*mm)
    c.setFont("Helvetica-Bold", 12)

    # Logo (optional)
    if settings.clinic_logo_path and os.path.isfile(settings.clinic_logo_path):
        try:
            img_h = 14*mm
            c.drawImage(settings.clinic_logo_path, 20*mm, h-15*mm-img_h+2*mm, height=img_h, preserveAspectRatio=True, mask='auto')
        except Exception:
            pass
    c.drawString(20*mm + 30*mm, h-15*mm, settings.clinic_name)
    c.setFont("Helvetica", 10)
    c.drawRightString(w-20*mm, h-15*mm, title)

    # Footer
    c.setLineWidth(0.5)
    c.line(15*mm, 15*mm, w-15*mm, 15*mm)
    c.setFont("Helvetica", 8)
    c.drawString(20*mm, 10*mm, f"Erzeugt: {datetime.now().strftime('%d.%m.%Y %H:%M')}")
    c.drawRightString(w-20*mm, 10*mm, "CRIS — Clinical Risk Incident System")

def create_incident_pdf(incident: Incident) -> bytes:
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    _header_footer(c, f"Ereignis #{incident.id}")

    y = h - 30*mm
    c.setFont("Helvetica-Bold", 12); c.drawString(20*mm, y, incident.title); y -= 8*mm
    c.setFont("Helvetica", 10)
    c.drawString(20*mm, y, f"Status: {incident.status}    Schwere: {incident.severity}    Kategorie: {incident.category}"); y -= 6*mm
    c.drawString(20*mm, y, f"Aufgetreten: {incident.occurred_at.isoformat()}    Gemeldet: {incident.reported_at.isoformat()}"); y -= 10*mm

    c.setFont("Helvetica-Bold", 10); c.drawString(20*mm, y, "Beschreibung:"); y -= 6*mm
    c.setFont("Helvetica", 10)
    text = c.beginText(20*mm, y)
    text.setLeading(14)
    for line in (incident.description or "").splitlines() or ["-"]:
        text.textLine(line)
    c.drawText(text)

    c.showPage()
    _header_footer(c, f"Ereignis #{incident.id}")
    c.save()
    return buf.getvalue()
