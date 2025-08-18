// frontend/pages/Audit.jsx
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Checkbox,
  Toolbar,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useAuth } from "../auth.jsx";
import {
  apiListUsers,
  apiListIncidents,
  apiGetIncident,
  apiListComments,
  apiAddComment,
  apiChangeStatus,
  apiAssignIncident,
  apiExportIncidentPdf,
  apiAuditList,
  apiAuditIncident,
  apiListWatchers,
  apiAddWatcher,
  apiRemoveWatcher,
  apiBulkAssign,
  apiBulkStatus,
  apiGetSlaConfig,
  apiSetSlaConfig,
  API_BASE,
} from "../api.js";

// --- UI-Theming helpers (Popup & Menüs weniger transparent) -----------------
const menuPaperSx = {
  // Quasi deckend – unabhängig vom globalen Theme-Alpha
  bgcolor: (t) =>
    t.palette.mode === "dark" ? "rgba(18,18,18,0.98)" : "rgba(255,255,255,0.98)",
  backgroundImage: "none",
  boxShadow: 6,
};
const selectMenuProps = { PaperProps: { sx: menuPaperSx } };

// API <-> UI Status-Mapping
const API_TO_UI_STATUS = {
  draft: "open",
  submitted: "open",
  reopened: "in progress",
  under_review: "in progress",
  closed: "done",
};
const UI_TO_API_STATUS = {
  open: "submitted",
  "in progress": "under_review",
  done: "closed",
};

// UI-Labels/Farben für Chips
const STATUS_UI = {
  draft: { label: "draft", color: "default" },
  submitted: { label: "open", color: "warning" },
  reopened: { label: "open", color: "warning" },
  under_review: { label: "in progress", color: "info" },
  closed: { label: "done", color: "success" },
};

// Reporter-Anzeige: respektiere „anonym“-Flags konservativ
function displayReporter(inc) {
  const anonFlags = [
    inc?.anonymous,
    inc?.is_anonymous,
    inc?.reporter_anonymous,
    inc?.reporter_is_anonymous,
    inc?.hide_reporter,
    inc?.reporter_hidden,
  ];
  const anonym = anonFlags.some(Boolean);
  if (anonym) return "Anonym";
  return inc?.reporter_username ?? "Anonym";
}

export default function Audit() {
  const { token, me } = useAuth();
  const isAdmin = me?.role === "admin";

  const [tab, setTab] = useState("incidents");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // Filter
  const [filters, setFilters] = useState({
    q: "",
    severity: "",
    category: "",
    status: "",
    date_from: "",
    date_to: "",
  });

  // Daten
  const [rows, setRows] = useState([]);
  const [users, setUsers] = useState([]);
  const [slaHours, setSlaHours] = useState(48);

  // Bulk
  const [sel, setSel] = useState(new Set());

  // Dialog / aktiver Incident
  const [dialogOpen, setDialogOpen] = useState(false);
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(false);

  // Detaildaten
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [timeline, setTimeline] = useState([]);
  const [watchers, setWatchers] = useState([]);

  // Abgeleiteter UI-Status
  const activeUiStatus = useMemo(() => {
    const s = active?.status;
    if (!s) return "";
    return API_TO_UI_STATUS[s] ?? "";
  }, [active?.status]);

  // Helpers
  function normalizeIncident(row) {
    const asStr = (v) =>
      typeof v === "object" ? String(v?.value ?? v ?? "") : String(v ?? "");
    return {
      ...row,
      severity: asStr(row.severity),
      category: asStr(row.category),
      status: asStr(row.status),
    };
  }

  function slaLate(inc) {
    const t = inc.status_changed_at
      ? new Date(inc.status_changed_at).getTime()
      : new Date(inc.reported_at).getTime();
    const hours = (Date.now() - t) / 36e5;
    const isOpen = ["submitted", "reopened", "under_review"].includes(inc.status);
    return isOpen && hours > slaHours;
  }

  // Initial load
  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const u = await apiListUsers(token);
        setUsers(u.filter((x) => ["admin", "reviewer"].includes(x.role)));
        const sla = await apiGetSlaConfig(token).catch(() => ({ sla_hours: 48 }));
        setSlaHours(sla?.sla_hours ?? 48);
        await fetchIncidents();
      } catch (e) {
        setErr(e?.message || "Laden fehlgeschlagen");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function fetchIncidents() {
    const p = { ...filters };
    Object.keys(p).forEach((k) => {
      if (!p[k]) delete p[k];
    });
    const page = await apiListIncidents(token, {
      ...p,
      page: 1,
      page_size: 200,
      sort_by: "reported_at",
      sort_dir: "desc",
    });
    setRows((page.items || []).map(normalizeIncident));
    setSel(new Set());
  }

  function toggleSel(id) {
    const n = new Set(sel);
    n.has(id) ? n.delete(id) : n.add(id);
    setSel(n);
  }
  const allChecked = rows.length > 0 && sel.size === rows.length;

  async function openDialog(id) {
    setBusy(true);
    setDialogOpen(true);
    setErr("");
    try {
      const i = await apiGetIncident(token, id);
      setActive(normalizeIncident(i));

      // Comments & Watcher parallel
      const [c, w] = await Promise.all([
        apiListComments(token, id),
        apiListWatchers(token, id),
      ]);
      setComments(c);
      setWatchers(w);

      // Timeline robust (403 => leer)
      try {
        const t = await apiAuditIncident(token, id);
        setTimeline(Array.isArray(t) ? t : t?.items ?? []);
      } catch {
        setTimeline([]);
      }
    } catch (e) {
      setErr(e?.message || "Incident laden fehlgeschlagen");
      setDialogOpen(false);
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!commentText.trim() || !active?.id) return;
    setBusy(true);
    try {
      await apiAddComment(token, active.id, commentText.trim());
      setCommentText("");
      setComments(await apiListComments(token, active.id));
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(uiValue) {
    if (!active?.id) return;
    const next = UI_TO_API_STATUS[uiValue];
    if (!next) return;
    setBusy(true);
    try {
      const upd = await apiChangeStatus(token, active.id, next);
      setActive(normalizeIncident(upd));
      await fetchIncidents();
    } finally {
      setBusy(false);
    }
  }

  async function assign(userIdOrNull) {
    if (!active?.id) return;
    setBusy(true);
    try {
      const upd = await apiAssignIncident(token, active.id, userIdOrNull);
      setActive(normalizeIncident(upd));
      await fetchIncidents();
    } finally {
      setBusy(false);
    }
  }

  async function addWatch(userId) {
    if (!active?.id) return;
    setWatchers(await apiAddWatcher(token, active.id, userId));
  }

  async function removeWatch(userId) {
    if (!active?.id) return;
    setWatchers(await apiRemoveWatcher(token, active.id, userId));
  }

  // Bulk
  async function bulkStatus(uiValue) {
    const ids = [...sel];
    if (!ids.length) return;
    const next = UI_TO_API_STATUS[uiValue];
    if (!next) return;
    setLoading(true);
    try {
      await apiBulkStatus(token, ids, next);
      await fetchIncidents();
    } finally {
      setLoading(false);
    }
  }

  async function bulkAssign(userId) {
    const ids = [...sel];
    if (!ids.length) return;
    setLoading(true);
    try {
      await apiBulkAssign(token, ids, userId ?? null);
      await fetchIncidents();
    } finally {
      setLoading(false);
    }
  }

  async function saveSla() {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const r = await apiSetSlaConfig(token, slaHours);
      setSlaHours(r.sla_hours);
    } finally {
      setLoading(false);
    }
  }

  async function onExportPdf() {
    if (!active?.id) return;
    try {
      const blob = await apiExportIncidentPdf(token, active.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `incident_${active.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e?.message || "PDF-Export fehlgeschlagen");
    }
  }

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h6">Audit</Typography>

      {/* Tabs */}
      <Stack direction="row" spacing={1}>
        <Button
          variant={tab === "incidents" ? "contained" : "outlined"}
          onClick={() => setTab("incidents")}
        >
          Incidents
        </Button>
        <Button
          variant={tab === "system" ? "contained" : "outlined"}
          onClick={() => setTab("system")}
        >
          System
        </Button>
      </Stack>

      {err && <Alert severity="error">{err}</Alert>}
      {loading && <LinearProgress />}

      {tab === "incidents" && (
        <>
          {/* Filter */}
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1}
              useFlexGap
              flexWrap="wrap"
              alignItems="center"
            >
              <TextField
                size="small"
                label="Suche"
                value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                sx={{ minWidth: 200 }}
              />
              <TextField
                size="small"
                label="Schwere"
                value={filters.severity}
                onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
                sx={{ minWidth: 160 }}
              />
              <TextField
                size="small"
                label="Kategorie"
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                sx={{ minWidth: 180 }}
              />
              <TextField
                size="small"
                label="Status"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                sx={{ minWidth: 180 }}
              />
              <TextField
                size="small"
                type="date"
                label="Von"
                InputLabelProps={{ shrink: true }}
                value={filters.date_from}
                onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
              />
              <TextField
                size="small"
                type="date"
                label="Bis"
                InputLabelProps={{ shrink: true }}
                value={filters.date_to}
                onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
              />

              <Stack direction="row" spacing={1}>
                <Button variant="outlined" onClick={fetchIncidents}>
                  Anwenden
                </Button>
                <Button
                  onClick={() => {
                    setFilters({
                      q: "",
                      severity: "",
                      category: "",
                      status: "",
                      date_from: "",
                      date_to: "",
                    });
                    fetchIncidents();
                  }}
                >
                  Zurücksetzen
                </Button>
              </Stack>

              <Box sx={{ flex: 1 }} />

              <Stack direction="row" spacing={1}>
                <TextField
                  size="small"
                  type="number"
                  label="SLA (h)"
                  value={slaHours}
                  onChange={(e) => setSlaHours(Number(e.target.value) || 0)}
                  sx={{ width: 110 }}
                />
                <Button variant="outlined" disabled={!isAdmin} onClick={saveSla}>
                  SLA speichern
                </Button>
              </Stack>
            </Stack>
          </Paper>

          {/* Bulk Toolbar */}
          <Toolbar disableGutters sx={{ gap: 1 }}>
            <Typography sx={{ mr: 1 }}>Ausgewählt: {sel.size}</Typography>

            <TextField
              select
              size="small"
              label="Bulk Status"
              defaultValue=""
              SelectProps={{ MenuProps: selectMenuProps }}
            >
              <MenuItem value="" disabled>
                –
              </MenuItem>
              <MenuItem value="open" onClick={() => bulkStatus("open")}>
                open
              </MenuItem>
              <MenuItem value="in progress" onClick={() => bulkStatus("in progress")}>
                in progress
              </MenuItem>
              <MenuItem value="done" onClick={() => bulkStatus("done")}>
                done
              </MenuItem>
            </TextField>

            <TextField
              select
              size="small"
              label="Bulk Assign"
              defaultValue=""
              SelectProps={{ MenuProps: selectMenuProps }}
            >
              <MenuItem value="" onClick={() => bulkAssign(null)}>
                (niemand)
              </MenuItem>
              {users.map((u) => (
                <MenuItem key={u.id} value={u.id} onClick={() => bulkAssign(u.id)}>
                  {u.username}
                </MenuItem>
              ))}
            </TextField>
          </Toolbar>

          {/* Tabelle */}
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={allChecked}
                      indeterminate={sel.size > 0 && !allChecked}
                      onChange={(_, c) =>
                        setSel(c ? new Set(rows.map((r) => r.id)) : new Set())
                      }
                    />
                  </TableCell>
                  <TableCell>ID</TableCell>
                  <TableCell>Titel</TableCell>
                  <TableCell>Zeit</TableCell>
                  <TableCell>Schwere</TableCell>
                  <TableCell>Kategorie</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Assignee</TableCell>
                  <TableCell align="center">SLA</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow
                    key={r.id}
                    hover
                    sx={{ cursor: "pointer" }}
                    onClick={() => openDialog(r.id)}
                  >
                    <TableCell
                      padding="checkbox"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={sel.has(r.id)}
                        onChange={() => toggleSel(r.id)}
                      />
                    </TableCell>
                    <TableCell>{r.id}</TableCell>
                    <TableCell>{r.title}</TableCell>
                    <TableCell>
                      {r.reported_at ? new Date(r.reported_at).toLocaleString() : "-"}
                    </TableCell>
                    <TableCell>{r.severity}</TableCell>
                    <TableCell>{r.category}</TableCell>
                    <TableCell>
                      {STATUS_UI[r.status] ? (
                        <Chip
                          size="small"
                          color={STATUS_UI[r.status].color}
                          label={STATUS_UI[r.status].label}
                        />
                      ) : (
                        <Chip size="small" label={r.status} />
                      )}
                    </TableCell>
                    <TableCell>{r.assignee_username ?? "-"}</TableCell>
                    <TableCell align="center">
                      {slaLate(r) ? (
                        <Chip size="small" color="error" label="> SLA" />
                      ) : (
                        <Chip size="small" color="success" label="ok" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} sx={{ opacity: 0.7, fontStyle: "italic" }}>
                      Keine Incidents gefunden.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {tab === "system" && <SystemAudit token={token} />}

      {/* Detail-Popup (weniger transparent) */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        fullWidth
        maxWidth="md"
        BackdropProps={{
          // dunkler, fast blickdicht
          sx: { backgroundColor: "rgba(0,0,0,0.72)" },
        }}
        PaperProps={{
          // volldeckend, kein Glas-Effekt
          sx: {
            bgcolor: (t) =>
              t.palette.mode === "dark"
                ? "rgba(24,24,24,1)"
                : "rgba(255,255,255,1)",
            backgroundImage: "none",
            boxShadow: 8,
          },
        }}
      >
        <DialogTitle>
          Incident #{active?.id ?? "-"}
          <IconButton
            onClick={() => setDialogOpen(false)}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {busy && <LinearProgress />}

          {active && (
            <Box sx={{ display: "grid", gap: 1.5, mt: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip
                  size="small"
                  color={STATUS_UI[active.status]?.color ?? "default"}
                  label={STATUS_UI[active.status]?.label ?? active.status}
                />
                <Chip
                  size="small"
                  label={`Assignee: ${active.assignee_username ?? "-"}`}
                />
                {slaLate(active) && <Chip size="small" color="error" label="> SLA" />}
                <Box sx={{ flex: 1 }} />
                <Button size="small" variant="outlined" onClick={onExportPdf}>
                  PDF exportieren
                </Button>
              </Stack>

              <Divider />
              <Field label="Titel" value={active.title} />
              <Field label="Beschreibung" value={active.description} multiline />
              <Field label="Schweregrad" value={active.severity} />
              <Field label="Kategorie" value={active.category} />
              <Field label="Ort" value={active.location ?? "-"} />
              <Field
                label="Ereignet am"
                value={
                  active.occurred_at
                    ? new Date(active.occurred_at).toLocaleString()
                    : "-"
                }
              />
              <Field
                label="Gemeldet am"
                value={
                  active.reported_at
                    ? new Date(active.reported_at).toLocaleString()
                    : "-"
                }
              />
              <Field label="Reporter" value={displayReporter(active)} />

              {active.attachments?.length > 0 && (
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                    Anhänge
                  </Typography>
                  <Stack spacing={0.5}>
                    {active.attachments.map((fn) => (
                      <a
                        key={fn}
                        href={`${API_BASE}/incidents/download/${encodeURIComponent(
                          fn
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {fn}
                      </a>
                    ))}
                  </Stack>
                </Box>
              )}

              <Divider />
              {/* Status + Assign */}
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  size="small"
                  label="Status"
                  value={activeUiStatus}
                  onChange={(e) => updateStatus(e.target.value)}
                  sx={{ minWidth: 180 }}
                  SelectProps={{ MenuProps: selectMenuProps }}
                >
                  <MenuItem value="open">open</MenuItem>
                  <MenuItem value="in progress">in progress</MenuItem>
                  <MenuItem value="done">done</MenuItem>
                </TextField>

                <TextField
                  select
                  size="small"
                  label="Zuweisen an"
                  value={active.assignee_id ?? ""}
                  onChange={(e) =>
                    assign(e.target.value ? Number(e.target.value) : null)
                  }
                  sx={{ minWidth: 220 }}
                  SelectProps={{ MenuProps: selectMenuProps }}
                >
                  <MenuItem value="">(niemand)</MenuItem>
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.username} ({u.role})
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>

              <Divider />
              {/* Watchers */}
              <Box>
                <Typography variant="subtitle2">Watchers</Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                  {watchers.map((w) => (
                    <Chip
                      key={w.user_id}
                      label={w.username ?? w.user_id}
                      onDelete={() => removeWatch(w.user_id)}
                    />
                  ))}
                </Stack>
                <TextField
                  select
                  size="small"
                  label="Watcher hinzufügen"
                  sx={{ mt: 1, minWidth: 260 }}
                  defaultValue=""
                  SelectProps={{ MenuProps: selectMenuProps }}
                >
                  <MenuItem value="" disabled>
                    –
                  </MenuItem>
                  {users.map((u) => (
                    <MenuItem
                      key={u.id}
                      value={u.id}
                      onClick={() => addWatch(u.id)}
                    >
                      {u.username}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>

              <Divider />
              {/* Kommentare */}
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Kommentare
                </Typography>
                <Stack spacing={1} sx={{ maxHeight: 240, overflow: "auto", pr: 1 }}>
                  {comments.map((c) => (
                    <Paper
                      key={c.id}
                      variant="outlined"
                      sx={{ p: 1.0, borderRadius: 2 }}
                    >
                      <Typography variant="caption" sx={{ opacity: 0.7 }}>
                        {c.author_username ?? "?"} ·{" "}
                        {new Date(c.created_at).toLocaleString()}
                      </Typography>
                      <Typography sx={{ whiteSpace: "pre-wrap" }}>
                        {c.content}
                      </Typography>
                    </Paper>
                  ))}
                  {comments.length === 0 && (
                    <Typography sx={{ opacity: 0.7, fontStyle: "italic" }}>
                      Keine Kommentare
                    </Typography>
                  )}
                </Stack>
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <TextField
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    size="small"
                    label="Kommentar hinzufügen"
                    fullWidth
                    multiline
                    maxRows={4}
                  />
                  <Button
                    variant="contained"
                    onClick={postComment}
                    disabled={!commentText.trim()}
                  >
                    Posten
                  </Button>
                </Stack>
              </Box>

              <Divider />
              {/* Timeline */}
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Timeline
                </Typography>
                <Stack spacing={0.75} sx={{ maxHeight: 220, overflow: "auto", pr: 1 }}>
                  {timeline.map((ev) => (
                    <Stack key={ev.id} direction="row" spacing={1}>
                      <Typography variant="caption" sx={{ width: 160, opacity: 0.7 }}>
                        {new Date(ev.created_at || ev.time).toLocaleString()}
                      </Typography>
                      <Typography variant="caption">{ev.action}</Typography>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>
                        · {ev.details || "-"}
                      </Typography>
                    </Stack>
                  ))}
                  {timeline.length === 0 && (
                    <Typography sx={{ opacity: 0.7, fontStyle: "italic" }}>
                      Timeline nicht verfügbar.
                    </Typography>
                  )}
                </Stack>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Schließen</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function Field({ label, value, multiline = false }) {
  return (
    <Box>
      <Typography variant="caption" sx={{ opacity: 0.7 }}>
        {label}
      </Typography>
      <Typography sx={{ whiteSpace: multiline ? "pre-wrap" : "normal" }}>
        {value}
      </Typography>
    </Box>
  );
}

function SystemAudit({ token }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const a = await apiAuditList(token);
        setRows(a?.items ?? a ?? []);
      } catch (e) {
        setErr(e?.message || "Audit konnte nicht geladen werden");
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  return (
    <>
      {err && <Alert severity="error">{err}</Alert>}
      {loading && <LinearProgress />}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Zeit</TableCell>
              <TableCell>User</TableCell>
              <TableCell>Aktion</TableCell>
              <TableCell>Entität</TableCell>
              <TableCell>Entity-ID</TableCell>
              <TableCell>Details</TableCell>
              <TableCell>Valid</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.id}</TableCell>
                <TableCell>
                  {new Date(r.created_at || r.time).toLocaleString()}
                </TableCell>
                <TableCell>{r.user_id}</TableCell>
                <TableCell>{r.action}</TableCell>
                <TableCell>{r.entity}</TableCell>
                <TableCell>{r.entity_id ?? "-"}</TableCell>
                <TableCell>
                  <code style={{ fontSize: 12 }}>{r.details || "-"}</code>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={r.valid ? "success" : "error"}
                    label={r.valid ? "ok" : "bad"}
                  />
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} sx={{ opacity: 0.7, fontStyle: "italic" }}>
                  Keine Audit-Einträge
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}
