import React, { useEffect, useState } from "react";
import { useAuth } from "../auth.jsx";
import {
  Alert,
  Box,
  Button,
  Chip,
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
  Snackbar
} from "@mui/material";
import {
  apiListUsers,
  apiCreateUser,
  apiUpdateUserRole,
  API_BASE
} from "../api.js";

export default function Admin() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState("");
  const [snack, setSnack] = useState("");

  // Form state
  const [form, setForm] = useState({
    email: "",
    username: "",
    full_name: "",
    password: "",
    role: "reporter"
  });

  async function load() {
    try {
      const data = await apiListUsers(token);
      setUsers(data);
    } catch (e) {
      setErr(e.message || "Benutzer konnten nicht geladen werden");
    }
  }

  useEffect(() => {
    if (token) load();
  }, [token]);

  async function handleCreate() {
    setErr("");
    try {
      await apiCreateUser(token, form);
      setSnack("Benutzer angelegt.");
      setForm({ email: "", username: "", full_name: "", password: "", role: "reporter" });
      await load();
    } catch (e) {
      setErr(e.message || "Fehler beim Anlegen");
    }
  }

  async function handleRoleChange(id, role) {
    setErr("");
    try {
      await apiUpdateUserRole(token, id, role);
      setSnack("Rolle aktualisiert.");
      await load();
    } catch (e) {
      setErr(e.message || "Rolle konnte nicht geändert werden");
    }
  }

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Typography variant="h6">Administration</Typography>

      {/* Create User */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
        <Typography variant="subtitle1" sx={{ mb: 1.5 }} fontWeight={700}>
          Benutzer anlegen
        </Typography>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} useFlexGap flexWrap="wrap">
          <TextField label="E-Mail" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})} sx={{ minWidth: 220 }} />
          <TextField label="Benutzername" value={form.username} onChange={(e)=>setForm({...form,username:e.target.value})} sx={{ minWidth: 180 }} />
          <TextField label="Name" value={form.full_name} onChange={(e)=>setForm({...form,full_name:e.target.value})} sx={{ minWidth: 220 }} />
          <TextField label="Passwort" type="password" value={form.password} onChange={(e)=>setForm({...form,password:e.target.value})} sx={{ minWidth: 180 }} />
          <TextField
            select
            label="Rolle"
            value={form.role}
            onChange={(e)=>setForm({...form, role:e.target.value})}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="reporter">reporter</MenuItem>
            <MenuItem value="reviewer">reviewer</MenuItem>
            <MenuItem value="admin">admin</MenuItem>
          </TextField>
          <Button variant="contained" onClick={handleCreate} disabled={!form.email || !form.username || !form.password}>
            Anlegen
          </Button>
        </Stack>
        {err && <Alert sx={{ mt: 2 }} severity="error">{err}</Alert>}
      </Paper>

      {/* Users Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Benutzername</TableCell>
              <TableCell>E-Mail</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Rolle</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map(u => (
              <TableRow key={u.id}>
                <TableCell>{u.id}</TableCell>
                <TableCell>{u.username}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.full_name || "-"}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip size="small" label={u.role} />
                    <TextField
                      select
                      size="small"
                      value={u.role}
                      onChange={(e)=>handleRoleChange(u.id, e.target.value)}
                      sx={{ minWidth: 140 }}
                    >
                      <MenuItem value="reporter">reporter</MenuItem>
                      <MenuItem value="reviewer">reviewer</MenuItem>
                      <MenuItem value="admin">admin</MenuItem>
                    </TextField>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {users.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} sx={{ opacity: 0.7, fontStyle: "italic" }}>
                  Keine Benutzer gefunden.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Box sx={{ mt: 1 }}>
        <Button href={`${API_BASE}/incidents/export/csv`} target="_blank" variant="outlined">
          Ereignisse als CSV exportieren
        </Button>
      </Box>

      <Snackbar
        open={!!snack}
        autoHideDuration={2500}
        onClose={() => setSnack("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setSnack("")} severity="success" variant="filled" sx={{ width: "100%" }}>
          {snack}
        </Alert>
      </Snackbar>
    </Box>
  );
}
