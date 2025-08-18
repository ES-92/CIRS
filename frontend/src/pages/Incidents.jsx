import React, { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  LinearProgress
} from "@mui/material";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import BugReportOutlinedIcon from "@mui/icons-material/BugReportOutlined";
import { useNavigate } from "react-router-dom";

import IntroCard from "../components/IntroCard.jsx";
import IncidentForm from "../components/IncidentForm.jsx";
import { useAuth } from "../auth.jsx";
import { apiCreateIncident, apiIncidentsSummary, apiGetStats } from "../api.js";

/** Kleine KPI-Card */
function KpiCard({ icon, label, value, helper }) {
  const Icon = icon;
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        flex: 1,
        minWidth: 220,
        borderRadius: 3,
        backdropFilter: "blur(8px)",
        background: "rgba(255,255,255,0.06)",
        borderColor: "rgba(255,255,255,0.12)"
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
        <Icon />
        <Typography variant="subtitle1" fontWeight={700}>
          {label}
        </Typography>
      </Stack>
      <Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1 }}>
        {value}
      </Typography>
      {helper && (
        <Typography variant="caption" sx={{ opacity: 0.8 }}>
          {helper}
        </Typography>
      )}
    </Paper>
  );
}

export default function Incidents() {
  const nav = useNavigate();
  const { token } = useAuth();

  // Dialog & Busy
  const [openCreate, setOpenCreate] = useState(false);
  const [busy, setBusy] = useState(false);

  // Snackbar
  const [snackOpen, setSnackOpen] = useState(false);
  const [snackMsg, setSnackMsg] = useState("");
  const [snackSeverity, setSnackSeverity] = useState("success");

  // KPIs / Summary & Stats
  const [summary, setSummary] = useState(null);
  const [stats, setStats] = useState(null);
  const [loadingKpi, setLoadingKpi] = useState(false);

  // Guard
  useEffect(() => {
    if (!token) nav("/login");
  }, [token, nav]);

  async function loadKpis() {
    if (!token) return;
    setLoadingKpi(true);
    try {
      const [sum, s] = await Promise.all([
        apiIncidentsSummary(token, 30),
        apiGetStats(token)
      ]);
      setSummary(sum);
      setStats(s);
    } catch (e) {
      // optional: snackbar
      // setSnackMsg("Konnte KPI-Daten nicht laden.");
      // setSnackSeverity("error");
      // setSnackOpen(true);
    } finally {
      setLoadingKpi(false);
    }
  }

  useEffect(() => {
    loadKpis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleCreate(fd) {
    setBusy(true);
    try {
      await apiCreateIncident(token, fd);
      setOpenCreate(false);
      setSnackMsg("Meldung erfolgreich gespeichert.");
      setSnackSeverity("success");
      setSnackOpen(true);
      await loadKpis();
    } catch (e) {
      setSnackMsg(e?.message || "Fehler beim Erstellen der Meldung.");
      setSnackSeverity("error");
      setSnackOpen(true);
    } finally {
      setBusy(false);
    }
  }

  const total = summary?.total ?? "–";
  const openCount = summary
    ? (summary.by_status?.submitted ?? 0) +
      (summary.by_status?.under_review ?? 0) +
      (summary.by_status?.reopened ?? 0)
    : "–";
  const topSeverity = summary
    ? Object.entries(summary.by_severity || {})
        .sort((a, b) => b[1] - a[1])[0]?.[0] ?? "–"
    : "–";

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      {/* Intro + Sparkline-KPIs + CTA */}
      <IntroCard stats={stats} onCreate={() => setOpenCreate(true)} />

      {/* Kompakte KPI-Row */}
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} useFlexGap flexWrap="wrap">
        <KpiCard
          icon={InsightsOutlinedIcon}
          label="Meldungen gesamt"
          value={loadingKpi ? "…" : total}
          helper="letzte 30 Tage"
        />
        <KpiCard
          icon={TimerOutlinedIcon}
          label="Offene Meldungen"
          value={loadingKpi ? "…" : openCount}
          helper="eingereicht / in Prüfung / erneut geöffnet"
        />
        <KpiCard
          icon={BugReportOutlinedIcon}
          label="Häufigster Schweregrad"
          value={loadingKpi ? "…" : topSeverity}
          helper={summary ? `${summary.days}-Tage-Fenster` : ""}
        />
      </Stack>

      {/* Dialog: Meldung erstellen */}
      <Dialog
        open={openCreate}
        onClose={() => !busy && setOpenCreate(false)}
        maxWidth="md"
        fullWidth
        BackdropProps={{ sx: { backgroundColor: "rgba(0,0,0,0.6)" } }}
        PaperProps={{
        sx: {
        bgcolor: "rgba(24,24,27,0.9)",   // nahezu deckend
        backgroundImage: "none",
        backdropFilter: "none",
        borderRadius: 3,
        boxShadow: 12
          }
        }}





      >
        <DialogTitle>Neues Ereignis melden</DialogTitle>
        <DialogContent dividers>
          <IncidentForm onSubmit={handleCreate} busy={busy} />
          {busy && <LinearProgress sx={{ mt: 2 }} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCreate(false)} disabled={busy}>
            Abbrechen
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackOpen}
        autoHideDuration={3000}
        onClose={() => setSnackOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnackOpen(false)}
          severity={snackSeverity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snackMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
