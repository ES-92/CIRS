import React, { useEffect, useMemo, useState } from "react";
import {
  Box, Chip, Divider, MenuItem, Paper, Stack, TextField, Typography, Button, Alert
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import OutboxIcon from "@mui/icons-material/Outbox";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import { apiAddComment, apiChangeStatus, apiDownloadAttachment, apiGetIncident, apiListComments, apiSubmitIncident } from "../api.js";
import { useAuth } from "../main.jsx";

const STATUS_LABELS = {
  draft: "Entwurf",
  submitted: "Eingereicht",
  under_review: "In Prüfung",
  closed: "Geschlossen",
  reopened: "Wieder geöffnet",
};

const STATUS_TRANSITIONS = {
  submitted: ["under_review", "closed", "reopened"],
  under_review: ["closed", "reopened"],
  reopened: ["under_review", "closed"]
};

function SeverityChip({ value }) {
  const map = {
    near_miss: { label: "Beinahe", color: "default" },
    minor: { label: "Gering", color: "success" },
    major: { label: "Mittel", color: "warning" },
    severe: { label: "Schwer", color: "error" },
    critical: { label: "Kritisch", color: "error" },
  };
  const m = map[value] || { label: value, color: "default" };
  return <Chip label={m.label} color={m.color} size="small" />;
}

export default function IncidentDetail({ id, onChanged }){
  const { token, role, userId } = useAuth();
  const [item, setItem] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [statusNew, setStatusNew] = useState("");
  const [err, setErr] = useState("");

  async function load(){
    const it = await apiGetIncident(token, id);
    setItem(it);
    const cm = await apiListComments(token, id);
    setComments(cm);
    setStatusNew("");
  }

  useEffect(()=>{ if(id && token){ load(); } }, [id, token]);

  const allowedStatuses = useMemo(()=>{
    if(!item) return [];
    return STATUS_TRANSITIONS[item.status] || [];
  }, [item]);

  async function handlePdf(){
    try{
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:8000"}/incidents/${id}/export/pdf`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `incident_${id}.pdf`; a.click();
      URL.revokeObjectURL(url);
    }catch(e){
      setErr(e.message || "PDF-Export fehlgeschlagen.");
    }
  }

  const canSubmit = useMemo(()=>{
    if(!item) return false;
    return role === "reporter" && item.status === "draft" && item.reporter_id === userId;
  }, [item, role, userId]);

  async function handleSubmit(){
    try{
      await apiSubmitIncident(token, id);
      await load();
      onChanged?.();
    }catch(e){
      setErr(e.message || "Einreichen fehlgeschlagen.");
    }
  }

  async function handleAddComment(){
    setErr("");
    if(!newComment.trim()) return;
    try{
      await apiAddComment(token, id, newComment.trim());
      setNewComment("");
      await load();
      onChanged?.();
    }catch(e){
      setErr(e.message || "Kommentar konnte nicht gespeichert werden.");
    }
  }

  async function handleChangeStatus(){
    if(!statusNew) return;
    try{
      await apiChangeStatus(token, id, statusNew);
      await load();
      onChanged?.();
    }catch(e){
      setErr(e.message || "Statuswechsel fehlgeschlagen.");
    }
  }

  async function handleDownload(name){
    try{
      const blob = await apiDownloadAttachment(token, name);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
    }catch(e){
      setErr(e.message || "Download fehlgeschlagen.");
    }
  }

  if(!item) return <Paper variant="outlined" sx={{p:2}}>Lade…</Paper>;

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="start" spacing={2}>
        <Box>
          <Typography variant="h6" gutterBottom>{item.title}</Typography>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <SeverityChip value={item.severity} />
            <Chip size="small" label={STATUS_LABELS[item.status] || item.status} />
            {item.is_anonymous ? <Chip size="small" label="anonym" /> : null}
          </Stack>
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{item.description}</Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          {canSubmit && (
            <Button variant="contained" startIcon={<OutboxIcon/>} onClick={handleSubmit}>
              Einreichen
            </Button>
          )}
          <Button variant="outlined" startIcon={<PictureAsPdfIcon/>} onClick={handlePdf}>
            Als PDF
          </Button>
        </Stack>
      </Stack>

      <Divider sx={{ my: 2 }} />

      <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
        <Chip label={`Aufgetreten: ${new Date(item.occurred_at).toLocaleString()}`} size="small" />
        {item.location && <Chip label={`Ort: ${item.location}`} size="small" />}
        {item.reporter_username && <Chip label={`Melder: ${item.reporter_username}`} size="small" />}
      </Stack>

      {item.attachments?.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2">Anhänge</Typography>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {item.attachments.map(name => (
              <Button key={name} size="small" variant="outlined" startIcon={<DownloadIcon/>} onClick={()=>handleDownload(name)}>
                {name}
              </Button>
            ))}
          </Stack>
        </Box>
      )}

      <Divider sx={{ my: 2 }} />

      {(role === "admin" || role === "reviewer") && allowedStatuses.length > 0 && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <TextField
            select size="small" label="Status ändern"
            sx={{ width: 240 }}
            value={statusNew}
            onChange={(e)=>setStatusNew(e.target.value)}
          >
            {allowedStatuses.map(s => <MenuItem key={s} value={s}>{STATUS_LABELS[s] || s}</MenuItem>)}
          </TextField>
          <Button variant="contained" onClick={handleChangeStatus} disabled={!statusNew}>
            Übernehmen
          </Button>
        </Stack>
      )}

      <Typography variant="subtitle2" sx={{ mt: 1 }}>Kommentare</Typography>
      <Stack spacing={1} sx={{ mt: 1 }}>
        {comments.map(c => (
          <Paper key={c.id} variant="outlined" sx={{ p: 1.2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip label={c.author_username || c.author_id} size="small" />
              <Typography variant="caption" sx={{ opacity: 0.7 }}>
                {new Date(c.created_at).toLocaleString()}
              </Typography>
            </Stack>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", mt: .5 }}>{c.content}</Typography>
          </Paper>
        ))}
        {comments.length === 0 && <Typography variant="body2" sx={{opacity:.7}}>Keine Kommentare.</Typography>}
      </Stack>

      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
        <TextField
          placeholder="Kommentar hinzufügen…"
          fullWidth
          value={newComment}
          onChange={(e)=>setNewComment(e.target.value)}
          size="small"
        />
        <Button variant="contained" onClick={handleAddComment} disabled={!newComment.trim()}>
          Senden
        </Button>
      </Stack>

      {err && <Alert sx={{ mt: 2 }} severity="error">{err}</Alert>}
    </Paper>
  );
}
