const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

// --- Auth ---
export async function apiLogin(username, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
  if (!res.ok) throw new Error("Ungültige Zugangsdaten");
  return res.json();
}

export async function apiRegister({ email, username, full_name, password, role = "reporter" }) {
  const res = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, username, full_name, password, role })
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(t || "Registrierung fehlgeschlagen");
  }
  return res.json();
}

export async function apiMe(token) {
  const res = await fetch(`${API}/auth/me`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Nicht angemeldet");
  return res.json();
}

// --- Users (Admin) ---
export async function apiListUsers(token, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = `${API}/auth/users${qs ? `?${qs}` : ""}`;
  const res = await fetch(url, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Benutzer konnten nicht geladen werden");
  return res.json();
}

// Admin: User anlegen (nutzt /auth/register)
export async function apiCreateUser(token, payload) {
  const res = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(t || "Benutzer anlegen fehlgeschlagen");
  }
  return res.json();
}

// Admin: Rolle ändern
export async function apiUpdateUserRole(token, id, role) {
  const res = await fetch(`${API}/auth/users/${id}/role`, {
    method: "PATCH",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ role })
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(t || "Rolle konnte nicht geändert werden");
  }
  return res.json();
}

// --- Incidents ---
export async function apiListIncidents(token, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${API}/incidents/${qs ? `?${qs}` : ""}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Fehler beim Laden der Ereignisse");
  return res.json();
}

export async function apiGetIncident(token, id) {
  const res = await fetch(`${API}/incidents/${id}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Ereignis nicht gefunden");
  return res.json();
}

export async function apiCreateIncident(token, formData) {
  const res = await fetch(`${API}/incidents`, {
    method: "POST",
    headers: authHeaders(token),
    body: formData
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(t || "Fehler beim Erstellen");
  }
  return res.json();
}

export async function apiSubmitIncident(token, id) {
  const res = await fetch(`${API}/incidents/${id}/submit`, {
    method: "POST",
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("Fehler beim Einreichen");
  return res.json();
}

export async function apiChangeStatus(token, id, status) {
  const res = await fetch(`${API}/incidents/${id}/status?status=${encodeURIComponent(status)}`, {
    method: "POST",
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("Statuswechsel nicht erlaubt");
  return res.json();
}

export async function apiListComments(token, id) {
  const res = await fetch(`${API}/incidents/${id}/comments`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Kommentare konnten nicht geladen werden");
  return res.json();
}

export async function apiAddComment(token, id, content) {
  const res = await fetch(`${API}/incidents/${id}/comments`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ content })
  });
  if (!res.ok) throw new Error("Kommentar konnte nicht gespeichert werden");
  return res.json();
}

export async function apiDownloadAttachment(token, filename) {
  const res = await fetch(`${API}/incidents/download/${encodeURIComponent(filename)}`, {
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("Download fehlgeschlagen");
  return await res.blob();
}

// --- KPIs ---
export async function apiIncidentsSummary(token, days = 30) {
  const res = await fetch(`${API}/incidents/stats/summary?days=${encodeURIComponent(days)}`, {
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("KPIs konnten nicht geladen werden");
  return res.json();
}
export { apiIncidentsSummary as apiGetStats };

// --- Audit (Reviewer/Admin) ---
export async function apiAuditList(token) {
  const res = await fetch(`${API}/audit`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Audit konnte nicht geladen werden");
  return res.json();
}
export async function apiAuditVerify(token) {
  const res = await fetch(`${API}/audit/verify`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Prüfung fehlgeschlagen");
  return res.json();
}
export async function apiAuditIncident(token, id) {
  const res = await fetch(`${API}/audit/incident/${id}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Timeline konnte nicht geladen werden");
  return res.json();
}

// Zuweisung
export async function apiAssignIncident(token, id, user_id = null) {
  const qs = new URLSearchParams();
  if (user_id !== null && user_id !== undefined) qs.set("user_id", String(user_id));
  const res = await fetch(`${API}/incidents/${id}/assign?${qs.toString()}`, {
    method: "POST",
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("Zuweisung fehlgeschlagen");
  return res.json();
}

// Export PDF
export async function apiExportIncidentPdf(token, id) {
  const res = await fetch(`${API}/incidents/${id}/export/pdf`, {
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("PDF-Export fehlgeschlagen");
  return await res.blob();
}

// SLA config
export async function apiGetSlaConfig(token) {
  const res = await fetch(`${API}/config/sla`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("SLA konnte nicht geladen werden");
  return res.json();
}
export async function apiSetSlaConfig(token, sla_hours) {
  const res = await fetch(`${API}/config/sla?sla_hours=${encodeURIComponent(sla_hours)}`, {
    method: "POST",
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("SLA konnte nicht gesetzt werden");
  return res.json();
}

// Watchers
export async function apiListWatchers(token, id) {
  const res = await fetch(`${API}/incidents/${id}/watchers`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("Watchers konnten nicht geladen werden");
  return res.json();
}
export async function apiAddWatcher(token, id, user_id) {
  const res = await fetch(`${API}/incidents/${id}/watchers?user_id=${encodeURIComponent(user_id)}`, {
    method: "POST",
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("Watcher konnte nicht hinzugefügt werden");
  return res.json();
}
export async function apiRemoveWatcher(token, id, user_id) {
  const res = await fetch(`${API}/incidents/${id}/watchers/${encodeURIComponent(user_id)}`, {
    method: "DELETE",
    headers: authHeaders(token)
  });
  if (!res.ok) throw new Error("Watcher konnte nicht entfernt werden");
  return res.json();
}

// Bulk
export async function apiBulkStatus(token, ids, status) {
  const res = await fetch(`${API}/incidents/bulk/status?status=${encodeURIComponent(status)}`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) throw new Error("Bulk-Status fehlgeschlagen");
  return res.json();
}
export async function apiBulkAssign(token, ids, user_id) {
  const qs = new URLSearchParams();
  if (user_id !== null && user_id !== undefined) qs.set("user_id", String(user_id));
  const res = await fetch(`${API}/incidents/bulk/assign?${qs.toString()}`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) throw new Error("Bulk-Assign fehlgeschlagen");
  return res.json();
}

export const API_BASE = API;


// --- OIDC (optional) ---
export async function apiOidcLoginUrlPkce(_redirect_uri, _code_challenge) {
  throw new Error("OIDC ist aktuell deaktiviert.");
}

export async function apiOidcToken(_params) {
  throw new Error("OIDC ist aktuell deaktiviert.");
}

export async function apiOidcVerify(_idToken) {
  throw new Error("OIDC ist aktuell deaktiviert.");
}
