# Frontend (Vite + React + MUI)

Das Frontend liegt in `frontend/`.

## Laufzeit

```bash
# dev
cd frontend
npm ci
npm run dev -- --host 0.0.0.0 --port 5173

# build
npm run build
npm run preview
```

## Environment

- `VITE_API_URL` (optional) – Basis-URL des Backends.  
  Standard: `http://localhost:8000`.

## Struktur (Auszug)

- `src/pages/Incidents.jsx` – KPI-Übersicht + Dialog „Neue Meldung“
- `src/pages/Audit.jsx` – Liste, Filter, Drawer, Bulk-Aktionen
- `src/components/IncidentForm.jsx` – Formular, liefert `FormData`
- `src/api.js` – Wrapper um `fetch` (JWT, Routen)
- `src/auth.js` – Auth-Context (Token, Benutzer)

## Uploads

`IncidentForm` baut ein `FormData`–Objekt und POSTet an `/incidents`.  
Anhänge werden im Backend (optional) per ClamAV geprüft.

## Häufige Fehler

- **CORS**: Origin in `CRIS_CORS_ORIGINS` ergänzen.
- **401/403**: Token fehlt oder Rolle unzureichend.
- **500 beim Upload**: Datei zu groß (`CRIS_MAX_UPLOAD_MB`) oder ClamAV nicht erreichbar.
