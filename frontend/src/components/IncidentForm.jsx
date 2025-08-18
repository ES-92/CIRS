import React, { useMemo, useState } from "react";
import Grid from "@mui/material/Grid2";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Alert,
  LinearProgress,
  Autocomplete
} from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import dayjs from "dayjs";

export const CATEGORIES = [
  { label: "Klinisch", value: "clinical" },
  { label: "Technisch", value: "technical" },
  { label: "Kommunikation", value: "communication" },
  { label: "Sonstiges", value: "other" }
];

export const SEVERITIES = [
  { label: "Beinahe-Fehler", value: "near_miss" },
  { label: "Gering", value: "minor" },
  { label: "Mittel", value: "major" },
  { label: "Schwer", value: "severe" },
  { label: "Kritisch", value: "critical" }
];

// Vorschlagsliste für Ort/Station (nur Frontend)
const DEFAULT_LOCATIONS = [
  "Notaufnahme",
  "OP",
  "Intensivstation",
  "Station A1",
  "Station B2",
  "Radiologie",
  "Labor",
  "Ambulanz",
  "Kreißsaal",
  "Cafeteria"
];

// Dropdown-Menu-Styles
const selectMenuProps = {
  MenuProps: { PaperProps: { sx: { bgcolor: "background.paper", backdropFilter: "none" } } }
};

export default function IncidentForm({ onSubmit, busy = false }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [occurred, setOccurred] = useState(dayjs());
  const [category, setCategory] = useState("clinical");
  const [severity, setSeverity] = useState("minor");
  const [location, setLocation] = useState("");
  const [isAnon, setIsAnon] = useState(true); // standardmäßig anonym
  const [harm, setHarm] = useState(null);
  const [files, setFiles] = useState([]);
  const [err, setErr] = useState("");

  // Vorschläge für Ort/Station aus localStorage + Defaults
  const [locationOptions, setLocationOptions] = useState(() => {
    const saved = JSON.parse(localStorage.getItem("cirs.locations") || "[]");
    return Array.from(new Set([...saved, ...DEFAULT_LOCATIONS]));
  });

  function rememberLocation(loc) {
    if (!loc?.trim()) return;
    const key = "cirs.locations";
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    const next = [loc.trim(), ...saved.filter((x) => x !== loc.trim())].slice(0, 30);
    localStorage.setItem(key, JSON.stringify(next));
    setLocationOptions(Array.from(new Set([...next, ...DEFAULT_LOCATIONS])));
  }

  const valid = useMemo(
    () => title.trim().length >= 5 && desc.trim().length >= 10,
    [title, desc]
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setErr("");
    if (!valid) {
      setErr("Bitte Titel (≥5 Zeichen) und Beschreibung (≥10 Zeichen) ausfüllen.");
      return;
    }
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("description", desc.trim());
      fd.append("occurred_at", occurred.toISOString());
      fd.append("category", category);
      fd.append("severity", severity);
      if (location.trim()) fd.append("location", location.trim());
      fd.append("is_anonymous", String(isAnon));
      if (harm !== null) fd.append("patient_harm", String(harm));
      for (const f of files) fd.append("files", f);

      await onSubmit(fd);

      // Ort für künftige Vorschläge speichern
      rememberLocation(location);

      // Reset nur bei Erfolg
      setTitle("");
      setDesc("");
      setLocation("");
      setIsAnon(true);
      setHarm(null);
      setFiles([]);
      setOccurred(dayjs());
    } catch (e) {
      setErr(e?.message || "Unbekannter Fehler beim Senden.");
    }
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate>
      {busy && <LinearProgress sx={{ mb: 2 }} />}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12 }}>
          <TextField
            label="Titel *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            fullWidth
            inputProps={{ maxLength: 180 }}
            helperText={`${title.length}/180`}
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <TextField
            label="Beschreibung *"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            fullWidth
            multiline
            minRows={4}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <DateTimePicker
            label="Aufgetreten am *"
            value={occurred}
            onChange={(v) => setOccurred(v || dayjs())}
            slotProps={{ textField: { fullWidth: true } }}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            select
            label="Kategorie *"
            fullWidth
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            SelectProps={selectMenuProps}
          >
            {CATEGORIES.map((c) => (
              <MenuItem key={c.value} value={c.value}>
                {c.label}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            select
            label="Schweregrad *"
            fullWidth
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            SelectProps={selectMenuProps}
          >
            {SEVERITIES.map((s) => (
              <MenuItem key={s.value} value={s.value}>
                {s.label}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Autocomplete
            freeSolo
            options={locationOptions}
            value={location || ""}
            onInputChange={(_, value) => setLocation(value)}
            onChange={(_, value) => setLocation(value || "")}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Ort/Station (optional)"
                placeholder="z. B. Station A1"
                fullWidth
                size="small"
              />
            )}
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Stack direction="row" spacing={2} alignItems="center" useFlexGap flexWrap="wrap">
            <FormControlLabel
              control={<Checkbox checked={isAnon} onChange={(e) => setIsAnon(e.target.checked)} />}
              label="Anonym melden"
            />

            <TextField
              select
              label="Patientenschaden"
              value={harm === null ? "" : String(harm)}
              onChange={(e) => setHarm(e.target.value === "" ? null : e.target.value === "true")}
              sx={{ width: 220 }}
              SelectProps={selectMenuProps}
            >
              <MenuItem value="">Unbekannt/keine Angabe</MenuItem>
              <MenuItem value="true">Ja</MenuItem>
              <MenuItem value="false">Nein</MenuItem>
            </TextField>

            <Button variant="outlined" component="label">
              Dateien anhängen
              <input hidden type="file" multiple onChange={(e) => setFiles([...e.target.files])} />
            </Button>
            {files.length > 0 && (
              <Box sx={{ opacity: 0.7, fontSize: 13 }}>{files.length} Datei(en) ausgewählt</Box>
            )}
          </Stack>
        </Grid>

        {err && (
          <Grid size={{ xs: 12 }}>
            <Alert severity="error">{err}</Alert>
          </Grid>
        )}

        <Grid size={{ xs: 12 }}>
          <Stack direction="row" spacing={2} justifyContent="flex-end">
            <Button type="submit" variant="contained" disabled={busy || !valid}>
              Ereignis melden
            </Button>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}
