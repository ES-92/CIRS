import smtplib
from email.message import EmailMessage
from typing import Iterable, Optional
from .config import settings

def send_email(subject: str, body: str, to_addrs: Iterable[str]) -> bool:
    if not settings.smtp_host or not settings.smtp_from:
        return False  # SMTP not configured, silently skip
    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = ", ".join([x for x in to_addrs if x])
    if not msg["To"]:
        return False
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as s:
            if settings.smtp_starttls:
                s.starttls()
            if settings.smtp_user and settings.smtp_password:
                s.login(settings.smtp_user, settings.smtp_password)
            s.send_message(msg)
        return True
    except Exception:
        return False
