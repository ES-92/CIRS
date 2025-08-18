import React from "react";
import Grid from "@mui/material/Grid2";
import { Box, Button, MenuItem, Stack, TextField } from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import dayjs from "dayjs";
import { CATEGORIES, SEVERITIES } from "./IncidentForm.jsx";

const STATUSES = [
  { label: "Entwurf", value: "draft" },
  { label: "Eingereicht", value: "submitted" },
  { label: "In Prüfung", value: "under_review" },
  { label: "Geschlossen", value: "closed" },
  { label: "Wieder geöffnet", value: "reopened" },
];

export default function Filters({ value, onChange, onApply }){
  const { q, category, severity, status, date_from, date_to, sort_by, sort_dir } = value;
  return (
    <Box>
      <Grid container spacing={1} alignItems="center">
        <Grid size={{ xs: 12, md: 3 }}>
          <TextField
            placeholder="Suche…"
            value={q || ""}
            onChange={(e)=>onChange({...value, q: e.target.value})}
            size="small"
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, md: 2 }}>
          <TextField
            select size="small" fullWidth label="Kategorie"
            value={category || ""}
            onChange={(e)=>onChange({...value, category: e.target.value || undefined})}
          >
            <MenuItem value=""><em>alle</em></MenuItem>
            {CATEGORIES.map(c => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, md: 2 }}>
          <TextField
            select size="small" fullWidth label="Schwere"
            value={severity || ""}
            onChange={(e)=>onChange({...value, severity: e.target.value || undefined})}
          >
            <MenuItem value=""><em>alle</em></MenuItem>
            {SEVERITIES.map(s => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, md: 2 }}>
          <TextField
            select size="small" fullWidth label="Status"
            value={status || ""}
            onChange={(e)=>onChange({...value, status: e.target.value || undefined})}
          >
            <MenuItem value=""><em>alle</em></MenuItem>
            {STATUSES.map(s => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, md: 3 }}>
          <Stack direction="row" spacing={1}>
            <DateTimePicker
              label="Von"
              value={date_from ? dayjs(date_from) : null}
              onChange={(v)=>onChange({...value, date_from: v ? v.toISOString() : undefined})}
              slotProps={{ textField: { size:"small", fullWidth: true } }}
            />
            <DateTimePicker
              label="Bis"
              value={date_to ? dayjs(date_to) : null}
              onChange={(v)=>onChange({...value, date_to: v ? v.toISOString() : undefined})}
              slotProps={{ textField: { size:"small", fullWidth: true } }}
            />
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, md: 3 }}>
          <Stack direction="row" spacing={1}>
            <TextField
              select size="small" label="Sortieren nach" sx={{ minWidth: 180 }}
              value={sort_by || "reported_at"}
              onChange={(e)=>onChange({...value, sort_by: e.target.value})}
            >
              <MenuItem value="reported_at">Gemeldet am</MenuItem>
              <MenuItem value="occurred_at">Aufgetreten am</MenuItem>
              <MenuItem value="severity">Schwere</MenuItem>
              <MenuItem value="status">Status</MenuItem>
              <MenuItem value="category">Kategorie</MenuItem>
              <MenuItem value="id">ID</MenuItem>
              <MenuItem value="title">Titel</MenuItem>
            </TextField>
            <TextField
              select size="small" label="Richtung" sx={{ minWidth: 140 }}
              value={sort_dir || "desc"}
              onChange={(e)=>onChange({...value, sort_dir: e.target.value})}
            >
              <MenuItem value="desc">Absteigend</MenuItem>
              <MenuItem value="asc">Aufsteigend</MenuItem>
            </TextField>
          </Stack>
        </Grid>
      </Grid>
      <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1 }}>
        <Button variant="outlined" onClick={()=>onChange({})}>Zurücksetzen</Button>
        <Button variant="contained" onClick={onApply}>Anwenden</Button>
      </Stack>
    </Box>
  );
}
