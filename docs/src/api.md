# API

> Basis-URL (dev): `http://localhost:8000`

Alle Endpunkte sprechen JSON, außer Uploads (multipart/form-data) und Datei-Downloads (binary).  
Authentifizierung: `Authorization: Bearer <token>` (JWT).

## Auth

### POST `/auth/login`
Body:
```json
{ "username": "admin", "password": "admin" }
```
Antwort:
```json
{ "access_token": "<jwt>", "token_type": "bearer" }
```

### POST `/auth/register`
Admin-funktion (oder offen, je nach Setup).  
Body-Felder: `email, username, full_name, password, role` (default `"reporter"`).

### GET `/auth/me`
Gibt den eingeloggten Benutzer zurück.

### GET `/auth/users`
Liste (Admin), optional mit Query-Parametern (Filter/Paging – je nach Implementierung).

### PATCH `/auth/users/{id}/role`
Body:
```json
{ "role": "user|reviewer|admin" }
```

---

## Incidents

### GET `/incidents`
Query-Parameter (optional):
- `q` (Suche), `severity`, `category`, `status`
- `date_from`, `date_to`
- `page`, `page_size`, `sort_by`, `sort_dir`

Antwort (Beispiel):
```json
{
  "items": [
    {
      "id": 123,
      "title": "Medikationsverwechslung",
      "description": "...",
      "severity": "major",
      "category": "medication",
      "status": "submitted",
      "reported_at": "2025-08-17T10:00:00",
      "occurred_at": "2025-08-17T08:55:00",
      "assignee_id": 2,
      "assignee_username": "reviewer1",
      "attachments": ["file1.pdf"]
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 50
}
```

### POST `/incidents`
Multipart-Form für neue Meldung.  
Felder (abhängig von deinem Form): `title`, `description`, `occurred_at`, `severity`, `category`, `location`, `is_anonymous`, `attachments[]` usw.

### GET `/incidents/{id}`
Detail zur Meldung.

### POST `/incidents/{id}/submit`
Meldung aus „draft“ in „submitted“.

### POST `/incidents/{id}/status?status=submitted|under_review|closed|reopened`
Statuswechsel.

### GET `/incidents/{id}/comments`
Kommentare laden.

### POST `/incidents/{id}/comments`
Body:
```json
{ "content": "Text" }
```

### GET `/incidents/download/{filename}`
Download eines Anhangs (Binary).

### POST `/incidents/{id}/assign?user_id=<int|null>`
Zuweisung (Reviewer/Admin). Ohne `user_id` oder mit `null` → entfernen.

### GET `/incidents/{id}/watchers`
Watcher-Liste.

### POST `/incidents/{id}/watchers?user_id=<int>`
Watcher hinzufügen.

### DELETE `/incidents/{id}/watchers/{user_id}`
Watcher entfernen.

### POST `/incidents/bulk/status?status=...`
Body:
```json
{ "ids": [1,2,3] }
```

### POST `/incidents/bulk/assign?user_id=<int|null>`
Body:
```json
{ "ids": [1,2,3] }
```

### GET `/incidents/stats/summary?days=30`
Aggregierte Kennzahlen (KPI).

### GET `/incidents/{id}/export/pdf`
Binary PDF.

---

## Audit

### GET `/audit`
Systemweite Audit-Einträge (Reviewer/Admin).

### GET `/audit/verify`
Verifikationslauf (optional, je nach Implementierung).

### GET `/audit/incident/{id}`
Timeline für eine Meldung.

---

## Config

### GET `/config/sla`
Gibt `{ "sla_hours": 48 }` zurück.

### POST `/config/sla?sla_hours=72`
Setzt den SLA-Schwellenwert in Stunden.

---

## Fehlerformat

```json
{ "detail": "Fehlertext" }
```
oder (Validierung):
```json
{ "detail": [{ "loc": ["body","field"], "msg": "...", "type": "value_error" }] }
```
