from typing import Optional
from .config import settings
try:
    import clamd
except Exception:  # pragma: no cover
    clamd = None

def scan_bytes(data: bytes) -> bool:
    """Return True if clean, False if infected or error."""
    if not settings.clamav_enabled or clamd is None:
        return True
    try:
        cd = clamd.ClamdNetworkSocket(settings.clamav_host, settings.clamav_port)
        res = cd.instream(data)
        # res format: {'stream': ('OK', 'hash', 'size')} or ('FOUND', 'malware')
        verdict = res.get('stream', ['ERROR'])[0]
        return verdict == 'OK'
    except Exception:
        return False
