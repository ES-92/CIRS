import React from "react";
import { Paper, Stack, Box, Typography, Button } from "@mui/material";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import Sparkline from "./Sparkline.jsx";

export default function IntroCard({ stats, onCreate }) {
  const total30 = stats?.last_30_count ?? "–";
  const openCount = stats?.open_count ?? "–";
  const closedCount = stats?.closed_count ?? "–";
  const series = (stats?.daily || []).map((d) => d.count);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: 3,
        // Glassy + etwas heller als Page-Background:
        backdropFilter: "blur(10px)",
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.10) 100%)",
        borderColor: "rgba(255,255,255,0.16)",
      }}
    >
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={3}
        alignItems={{ xs: "flex-start", md: "center" }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="h5" fontWeight={800} gutterBottom>
            Willkommen im CIRS
          </Typography>
          <Typography sx={{ opacity: 0.85 }}>
            Melden Sie ein Ereignis – schnell, optional anonym und sicher.
            Jede Meldung hilft, Prozesse zu verbessern.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="large"
          onClick={onCreate}
          startIcon={<InsightsOutlinedIcon />}
          sx={{ alignSelf: { xs: "stretch", md: "center" } }}
        >
          Jetzt melden
        </Button>
      </Stack>

      {/* Responsive KPI-Row */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        useFlexGap
        flexWrap="wrap"
      >
        {/* KPI 1: Meldungen (30 Tage) + Sparkline */}
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 240,
            borderRadius: 3,
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.12)",
            backdropFilter: "blur(8px)",
          }}
          variant="outlined"
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
            <InsightsOutlinedIcon />
            <Typography variant="subtitle1" fontWeight={700}>
              Meldungen (30 Tage)
            </Typography>
          </Stack>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
          >
            <Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1 }}>
              {total30}
            </Typography>
            <Box sx={{ width: { xs: "100%", sm: 140 }, opacity: 0.9 }}>
              <Sparkline values={series} width={140} height={32} title="Trend 30 Tage" />
            </Box>
          </Stack>

          <Typography variant="caption" sx={{ opacity: 0.8 }}>
            eingegangene Meldungen
          </Typography>
        </Paper>

        {/* KPI 2: Offen */}
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 200,
            borderRadius: 3,
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.12)",
            backdropFilter: "blur(8px)",
          }}
          variant="outlined"
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
            <TimerOutlinedIcon />
            <Typography variant="subtitle1" fontWeight={700}>
              Offen
            </Typography>
          </Stack>
          <Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1 }}>
            {openCount}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.8 }}>
            eingereicht / in Prüfung / erneut geöffnet
          </Typography>
        </Paper>

        {/* KPI 3: Geschlossen – auf sehr schmalen Screens optional ausblenden */}
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 200,
            borderRadius: 3,
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.12)",
            backdropFilter: "blur(8px)",
            display: { xs: "none", sm: "block" }, // <— bei XS weglassen für mehr Luft
          }}
          variant="outlined"
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
            <CheckCircleOutlineIcon />
            <Typography variant="subtitle1" fontWeight={700}>
              Geschlossen
            </Typography>
          </Stack>
          <Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1 }}>
            {closedCount}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.8 }}>
            erfolgreich abgeschlossen
          </Typography>
        </Paper>
      </Stack>
    </Paper>
  );
}
