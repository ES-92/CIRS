import React, { useState } from "react";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { Alert, Box, Button, Paper, Stack, TextField, Typography, Link } from "@mui/material";

export default function Login() {
  const nav = useNavigate();
  const { login } = useAuth(); // <-- neuer Helper
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    try {
      await login(username, password);   // setzt Token; /auth/me lädt sich automatisch
      nav("/incidents", { replace: true });
    } catch (e) {
      setErr(e?.message || "Anmeldung fehlgeschlagen.");
    }
  }

  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
      <Paper variant="outlined" sx={{ p: 3, width: 360 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Anmelden</Typography>
        <Box component="form" onSubmit={onSubmit}>
          <Stack spacing={2}>
            <TextField label="Benutzername" value={username} onChange={(e)=>setUsername(e.target.value)} />
            <TextField label="Passwort" type="password" value={password} onChange={(e)=>setPassword(e.target.value)} />
            {err && <Alert severity="error">{err}</Alert>}
            <Button type="submit" variant="contained">Anmelden</Button>
            <Typography variant="caption" sx={{ opacity: 0.7 }}>
              Entwicklungsstandard: admin / admin
            </Typography>
            <Button variant="outlined" onClick={() => window.location.href='/sso-start'}>
              Mit SSO (Keycloak) anmelden
            </Button>
            <Typography variant="caption" sx={{ opacity: 0.8 }}>
              Noch kein Konto? <Link component={RouterLink} to="/register">Account erstellen</Link>
            </Typography>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}
