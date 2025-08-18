# backend/app/openapi_overrides.py
from __future__ import annotations
from typing import Dict, Tuple, Any
from fastapi import FastAPI
from fastapi.routing import APIRoute
import logging

log = logging.getLogger("cirs.openapi")

# Pfade OHNE trailing slash definieren (wir matchen intern r.path.rstrip("/"))
# Keys: (METHOD, PATH)
INCIDENTS_META: Dict[Tuple[str, str], Dict[str, Any]] = {
    ("GET", "/incidents"):            {"summary": "List incidents", "tags": ["incidents"], "responses": {200: {"description": "Page of incidents"}}},
    ("POST", "/incidents"):           {"summary": "Create incident", "tags": ["incidents"], "responses": {200: {"description": "Created"}}},

    ("GET", "/incidents/{id}"):       {"summary": "Get incident by ID", "tags": ["incidents"], "responses": {200: {"description": "Incident"}, 404: {"description": "Not found"}}},
    ("POST", "/incidents/{id}/submit"): {"summary": "Submit incident", "tags": ["incidents"], "responses": {200: {"description": "Submitted"}}},
    ("POST", "/incidents/{id}/status"): {"summary": "Change status", "tags": ["incidents"], "responses": {200: {"description": "Updated"}, 400: {"description": "Invalid transition"}}},
    ("POST", "/incidents/{id}/assign"): {"summary": "Assign reviewer", "tags": ["incidents"], "responses": {200: {"description": "Assigned"}}},

    ("GET", "/incidents/{id}/comments"): {"summary": "List comments", "tags": ["incidents", "comments"], "responses": {200: {"description": "Comments"}}},
    ("POST", "/incidents/{id}/comments"): {"summary": "Add comment", "tags": ["incidents", "comments"], "responses": {200: {"description": "Created"}}},

    ("GET", "/incidents/{id}/watchers"): {"summary": "List watchers", "tags": ["incidents", "watchers"], "responses": {200: {"description": "Watchers"}}},
    ("POST", "/incidents/{id}/watchers"): {"summary": "Add watcher", "tags": ["incidents", "watchers"], "responses": {200: {"description": "Updated"}}},
    ("DELETE", "/incidents/{id}/watchers/{user_id}"): {"summary": "Remove watcher", "tags": ["incidents", "watchers"], "responses": {200: {"description": "Updated"}}},

    ("POST", "/incidents/bulk/status"): {"summary": "Bulk change status", "tags": ["incidents", "bulk"], "responses": {200: {"description": "Updated"}}},
    ("POST", "/incidents/bulk/assign"): {"summary": "Bulk assign", "tags": ["incidents", "bulk"], "responses": {200: {"description": "Updated"}}},

    ("GET", "/incidents/stats/summary"): {"summary": "Summary KPIs", "tags": ["incidents", "stats"], "responses": {200: {"description": "KPIs"}}},

    ("GET", "/incidents/download/{filename}"): {"summary": "Download attachment", "tags": ["incidents", "files"], "responses": {200: {"description": "File"}, 404: {"description": "Not found"}}},
    ("GET", "/incidents/{id}/export/pdf"): {"summary": "Export incident as PDF", "tags": ["incidents", "files"], "responses": {200: {"description": "PDF"}}},
}

def apply_incidents_openapi_metadata(app: FastAPI) -> None:
    """Annotiert vorhandene /incidents-Routen mit Summary/Tags/Responses."""
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        normalized_path = route.path.rstrip("/") or "/"
        # Warnung, wenn ein incidents-Pfad mit Slash endet (du hast redirect_slashes=False)
        if route.path.startswith("/incidents") and route.path.endswith("/"):
            log.warning("Route '%s' endet mit Slash, bei redirect_slashes=False führt das zu 404 (kein Auto-Redirect).", route.path)

        for method in sorted(route.methods or []):
            key = (method.upper(), normalized_path)
            meta = INCIDENTS_META.get(key)
            if not meta:
                continue
            # Summary/Tags/Responses zusammenführen (bestehendes bleibt erhalten)
            if "summary" in meta:
                route.summary = meta["summary"]
            if "tags" in meta:
                route.tags = sorted(set([*(route.tags or []), *meta["tags"]]))
            if "responses" in meta:
                route.responses = {**(route.responses or {}), **meta["responses"]}
