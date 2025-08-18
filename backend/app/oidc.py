
import time
from typing import Dict, Any, Optional, List
import httpx
from jose import jwt
from jose.utils import base64url_decode
from .config import settings

_cache: Dict[str, Any] = {}

async def _get_openid_config(issuer: str) -> Dict[str, Any]:
    key = f"oidc_conf:{issuer}"
    now = time.time()
    entry = _cache.get(key)
    if entry and entry["exp"] > now:
        return entry["data"]
    url = issuer.rstrip('/') + '/.well-known/openid-configuration'
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(url)
        r.raise_for_status()
        data = r.json()
    _cache[key] = {"data": data, "exp": now + 3600}
    return data

async def _get_jwks(jwks_uri: str) -> Dict[str, Any]:
    key = f"jwks:{jwks_uri}"
    now = time.time()
    entry = _cache.get(key)
    if entry and entry["exp"] > now:
        return entry["data"]
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(jwks_uri)
        r.raise_for_status()
        data = r.json()
    _cache[key] = {"data": data, "exp": now + 3600}
    return data

async def verify_id_token(id_token: str) -> Dict[str, Any]:
    if not settings.oidc_enabled or not settings.oidc_issuer:
        raise ValueError("OIDC not enabled")
    header = jwt.get_unverified_header(id_token)
    conf = await _get_openid_config(settings.oidc_issuer)
    jwks = await _get_jwks(conf["jwks_uri"])
    key = next((k for k in jwks["keys"] if k["kid"] == header.get("kid")), None)
    if not key:
        raise ValueError("JWK not found")
    options = {"verify_at_hash": False, "verify_aud": bool(settings.oidc_client_id or settings.oidc_audience)}
    audience = settings.oidc_audience or settings.oidc_client_id
    payload = jwt.decode(
        id_token,
        key,
        audience=audience,
        issuer=settings.oidc_issuer,
        options=options,
    )
    return payload

def map_roles_from_claims(payload: Dict[str, Any]) -> List[str]:
    roles = []
    ra = payload.get("realm_access", {})
    if isinstance(ra, dict):
        roles += ra.get("roles", [])
    res = payload.get("resource_access", {})
    if isinstance(res, dict):
        for v in res.values():
            if isinstance(v, dict):
                roles += v.get("roles", [])
    return roles

def app_role_from_oidc(payload: Dict[str, Any]) -> str:
    roles = set(map_roles_from_claims(payload))
    if "cris-admin" in roles:
        return "admin"
    if "cris-reviewer" in roles:
        return "reviewer"
    return "reporter"
