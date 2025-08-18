import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Stack,
  Button,
  ButtonGroup,
  IconButton,
  Typography,
  Paper,
  Chip,
  TextField,
  LinearProgress,
  Divider,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";

import KpiCard from "../components/KpiCard.jsx";
import { useAuth } from "../auth.jsx";
import { apiIncidentsSummary, apiListIncidents } from "../api.js";

// ---------- Helpers: robuste Aggregation & Normalisierung ----------

function n(v) {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}

/** Offene Incidents defensiv aus summary.by_status ableiten */
function computeOpen(byStatus = {}) {
  // bekannte Keys
  const keys = Object.keys(byStatus || {});
  const lc = (s) => String(s || "").toLowerCase();

  // bevorzugt die bekannten Backend-Werte
  const preferred = ["submitted", "under_review", "reopened"];
  let sum = 0;
  for (const k of preferred) sum += n(byStatus[k]);

  // fallback: falls das Backend andere Labels liefert
  if (sum === 0 && keys.length) {
    for (const k of keys) {
      const L = lc(k);
      if (
        L === "submitted" ||
        L === "under_review" ||
        L === "reopened" ||
        L === "open" ||
        L === "in_progress" ||
        L === "in progress" ||
        L.includes("review")
      ) {
        sum += n(byStatus[k]);
      }
    }
  }
  return sum;
}

/** Wandelt das Summary-Objekt in KPIs + Breakdown um (defensiv) */
function adaptSummary(summary, days) {
  const byStatus = summary?.by_status || {};
  const byCategory = summary?.by_category || {};
  const bySeverity = summary?.by_severity || {};

  const total = n(summary?.total);
  const open = computeOpen(byStatus);
  const avgPerDay = days > 0 ? Number((total / days).toFixed(2)) : 0;

  // optionale Deltas, nur anzeigen, wenn vorhanden
  const prevTotal = summary?.previous_total;
  const prevOpen = summary?.previous_open;

  const deltaReports =
    typeof prevTotal === "number" && prevTotal >= 0
      ? ((total - prevTotal) / (prevTotal || 1)) * 100
      : undefined;

  const deltaOpen =
    typeof prevOpen === "number" && prevOpen >= 0
      ? ((open - prevOpen) / (prevOpen || 1)) * 100
      : undefined;

  return {
    kpis: {
      reports: total,
      openIncidents: open,
      avgPerDay,
      deltaReports,
      deltaOpen,
    },
    byCategory,
    bySeverity,
  };
}

/** Top-N Einträge aus einem Zähler-Objekt (z.B. by_category) */
function topEntries(countsObj = {}, limit = 5) {
  const entries = Object.entries(countsObj).map(([k, v]) => [k, n(v)]);
  entries.sort((a, b) => b[1] - a[1]);
  return entries.slice(0, limit);
}

/** UI Darstellung für Status-Chip (zuletzt aktiv Liste) */
const STATUS_UI = {
  draft: { label: "draft", color: "default" },
  submitted: { label: "open", color: "warning" },
  reopened: { label: "open", color: "warning" },
  under_review: { label: "in progress", color: "info" },
  closed: { label: "done", color: "success" },
};

// ---------- Page ----------

export default function Dashboard() {
  const { token, me } = useAuth();
  const isReviewer = me?.role === "reviewer" || me?.role === "admin";
  const navigate = useNavigate();

  // Zeitraum
  const [days, setDays] = useState(30);
  const [customDays, setCustomDays] = useState("");

  // Summary & Recents
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [recents, setRecents] = useState([]);
  const [error, setError] = useState("");

  const adapted = useMemo(() => adaptSummary(summary || {}, days), [summary, days]);

  async function loadData(activeDays = days) {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const s = await apiIncidentsSummary(token, activeDays);
      setSummary(s);

      // „Zuletzt aktiv“ (Top 5, sortiert nach reported_at)
      const page = await apiListIncidents(token, {
        page: 1,
        page_size: 5,
        sort_by: "reported_at",
        sort_dir: "desc",
      });
      setRecents(page?.items || []);
    } catch (e) {
      setError(e?.message || "Daten konnten nicht geladen werden");
      // minimale Fallbacks für Dev
      setSummary({
        total: 0,
        days: activeDays,
        by_status: {},
      });
      setRecents([]);
    } finally {
      setLoading(false);
    }
  }

  // initial + bei Token-Wechsel
  useEffect(() => {
    if (token) loadData(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ---------- Actions ----------

  const applyPreset = async (d) => {
    setDays(d);
    setCustomDays("");
    await loadData(d);
  };

  const applyCustomDays = async () => {
    const v = Number(customDays);
    if (Number.isFinite(v) && v > 0) {
      setDays(v);
      await loadData(v);
    }
  };

  const refresh = () => loadData(days);

  // Click-through Ziele
  const gotoOpen = () => navigate("/incidents?status=open");
  const gotoAll = () => navigate("/incidents");
  const gotoReport = () => navigate("/incidents?create=1"); // falls du eine Create-Route hast
  const gotoReviewQueue = () => navigate("/incidents?status=open&review=1");

  // ---------- Render ----------

  return (
    <Box className="p-4">
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h6">Dashboard</Typography>
        <Stack direction="row" spacing={1}>
          {isReviewer ? (
            <Button variant="outlined" onClick={gotoReviewQueue}>
              Review-Queue öffnen
            </Button>
          ) : (
            <Button variant="outlined" onClick={gotoReport}>
              Jetzt melden
            </Button>
          )}
          <IconButton onClick={refresh} aria-label="Aktualisieren">
            <RefreshIcon />
          </IconButton>
        </Stack>
      </Stack>

      {/* Zeitraum-Umschalter */}
      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3, mb: 2 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", md: "center" }}
        >
          <Typography variant="body2" sx={{ minWidth: 120 }}>
            Zeitraum:
          </Typography>
          <ButtonGroup variant="outlined" size="small">
            <Button
              variant={days === 7 ? "contained" : "outlined"}
              onClick={() => applyPreset(7)}
            >
              7 Tage
            </Button>
            <Button
              variant={days === 30 ? "contained" : "outlined"}
              onClick={() => applyPreset(30)}
            >
              30 Tage
            </Button>
            <Button
              variant={days === 90 ? "contained" : "outlined"}
              onClick={() => applyPreset(90)}
            >
              90 Tage
            </Button>
          </ButtonGroup>

          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              size="small"
              type="number"
              label="Eigene Tage"
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyCustomDays()}
              sx={{ width: 130 }}
              inputProps={{ min: 1 }}
            />
            <Button variant="outlined" size="small" onClick={applyCustomDays}>
              Anwenden
            </Button>
          </Stack>
          <Box sx={{ flex: 1 }} />
          <Typography variant="caption" sx={{ opacity: 0.7 }}>
            Basis: letzte {days} Tage
          </Typography>
        </Stack>
      </Paper>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Meldungen gesamt"
          value={adapted.kpis.reports}
          changePct={adapted.kpis.deltaReports}
          loading={loading}
          clickable
          onClick={gotoAll}
        />
        <KpiCard
          label="Offene Meldungen"
          value={adapted.kpis.openIncidents}
          changePct={adapted.kpis.deltaOpen}
          loading={loading}
          clickable
          onClick={gotoOpen}
        />
        <KpiCard
          label="Ø Meldungen/Tag"
          value={adapted.kpis.avgPerDay}
          suffix=" /Tag"
          loading={loading}
        />
      </div>

      {error && (
        <Box sx={{ mt: 2 }}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
            <Typography color="error">{error}</Typography>
          </Paper>
        </Box>
      )}

      {/* Sektion: Top-Kategorien & Severity */}
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mt: 2 }}>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, flex: 1 }}>
          <Typography variant="subtitle1" sx={{ mb: 1 }}>
            Top-Kategorien
          </Typography>
          {loading && <LinearProgress sx={{ mb: 1 }} />}
          {!loading && topEntries(adapted.byCategory, 5).length === 0 && (
            <Typography sx={{ opacity: 0.7, fontStyle: "italic" }}>
              Keine Daten
            </Typography>
          )}
          {!loading &&
            topEntries(adapted.byCategory, 5).map(([label, count]) => (
              <Stack key={label} direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                <Box sx={{ minWidth: 120, opacity: 0.8 }}>{label}</Box>
                <Box sx={{ flex: 1, background: "#f1f5f9", borderRadius: 1, height: 8, overflow: "hidden" }}>
                  {/* Simple Bar (proportional zur größten Kategorie) */}
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        (count / Math.max(1, topEntries(adapted.byCategory, 5)[0]?.[1] || 1)) *
                          100
                      ).toFixed(0)}%`,
                      height: 8,
                      background: "#60a5fa",
                    }}
                  />
                </Box>
                <Box sx={{ minWidth: 40, textAlign: "right" }}>{count}</Box>
              </Stack>
            ))}
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, flex: 1 }}>
          <Typography variant="subtitle1" sx={{ mb: 1 }}>
            Schweregrade
          </Typography>
          {loading && <LinearProgress sx={{ mb: 1 }} />}
          {!loading && topEntries(adapted.bySeverity, 5).length === 0 && (
            <Typography sx={{ opacity: 0.7, fontStyle: "italic" }}>
              Keine Daten
            </Typography>
          )}
          {!loading &&
            topEntries(adapted.bySeverity, 5).map(([label, count]) => (
              <Stack key={label} direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                <Box sx={{ minWidth: 120, opacity: 0.8 }}>{label}</Box>
                <Box sx={{ flex: 1, background: "#f1f5f9", borderRadius: 1, height: 8, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        (count / Math.max(1, topEntries(adapted.bySeverity, 5)[0]?.[1] || 1)) *
                          100
                      ).toFixed(0)}%`,
                      height: 8,
                      background: "#34d399",
                    }}
                  />
                </Box>
                <Box sx={{ minWidth: 40, textAlign: "right" }}>{count}</Box>
              </Stack>
            ))}
        </Paper>
      </Stack>

      {/* Sektion: Zuletzt aktiv */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mt: 2 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
          <Typography variant="subtitle1">Zuletzt aktiv</Typography>
          <Button size="small" onClick={gotoAll}>
            alle anzeigen →
          </Button>
        </Stack>
        {loading && <LinearProgress sx={{ mb: 1 }} />}
        {!loading && recents.length === 0 && (
          <Typography sx={{ opacity: 0.7, fontStyle: "italic" }}>
            Keine aktuellen Meldungen
          </Typography>
        )}

        {!loading &&
          recents.map((r, idx) => (
            <React.Fragment key={r.id ?? idx}>
              <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={1}
                alignItems={{ xs: "flex-start", md: "center" }}
                sx={{ py: 1 }}
              >
                <Box sx={{ minWidth: 60, opacity: 0.7 }}>#{r.id}</Box>
                <Box sx={{ flex: 1 }}>
                  <Typography
                    component="button"
                    onClick={() => navigate(`/incidents?id=${r.id}`)}
                    className="text-left hover:underline"
                    style={{
                      background: "transparent",
                      border: 0,
                      padding: 0,
                      cursor: "pointer",
                      font: "inherit",
                    }}
                  >
                    {r.title || "(ohne Titel)"}
                  </Typography>
                  <Typography variant="caption" sx={{ display: "block", opacity: 0.7 }}>
                    {new Date(r.reported_at).toLocaleString()}
                  </Typography>
                </Box>
                <Box sx={{ minWidth: 160 }}>
                  {STATUS_UI[r.status] ? (
                    <Chip
                      size="small"
                      color={STATUS_UI[r.status].color}
                      label={STATUS_UI[r.status].label}
                    />
                  ) : (
                    <Chip size="small" label={String(r.status || "-")} />
                  )}
                </Box>
                <Box sx={{ minWidth: 160, textAlign: "right", opacity: 0.8 }}>
                  {r.assignee_username ?? "—"}
                </Box>
              </Stack>
              {idx < recents.length - 1 && <Divider />}
            </React.Fragment>
          ))}
      </Paper>
    </Box>
  );
}
