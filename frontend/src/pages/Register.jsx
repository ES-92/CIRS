import React, { useState } from "react";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import { apiRegister, apiLogin, apiMe } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Alert, Box, Button, Paper, Stack, TextField, Typography, Link } from "@mui/material";

export default function Register(){
  const nav = useNavigate();
  const { setToken, setRole, setUserId } = useAuth();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e){
    e.preventDefault();
    setErr("");
    if(password.length < 6){ setErr("Passwort mindestens 6 Zeichen."); return; }
    if(password !== password2){ setErr("Passwörter stimmen nicht überein."); return; }
    setBusy(true);
    try{
      await apiRegister({ email, username, full_name: fullName, password, role: "reporter" });
      // auto-login
      const tok = await apiLogin(username, password);
      localStorage.setItem("token", tok.access_token);
      setToken(tok.access_token);
      const me = await apiMe(tok.access_token);
      localStorage.setItem("role", me.role);
      localStorage.setItem("userId", String(me.id));
      setRole(me.role); setUserId(me.id);
      nav("/incidents");
    }catch(e){
      setErr(e.message || "Registrierung fehlgeschlagen.");
    }finally{
      setBusy(false);
    }
  }

  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
      <Paper variant="outlined" sx={{ p: 3, width: 420, backdropFilter:"blur(6px)" }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Account erstellen</Typography>
        <Box component="form" onSubmit={onSubmit}>
          <Stack spacing={2}>
            <TextField label="E-Mail *" value={email} onChange={(e)=>setEmail(e.target.value)} />
            <TextField label="Benutzername *" value={username} onChange={(e)=>setUsername(e.target.value)} />
            <TextField label="Vollständiger Name" value={fullName} onChange={(e)=>setFullName(e.target.value)} />
            <TextField label="Passwort *" type="password" value={password} onChange={(e)=>setPassword(e.target.value)} />
            <TextField label="Passwort wiederholen *" type="password" value={password2} onChange={(e)=>setPassword2(e.target.value)} />
            {err && <Alert severity="error">{err}</Alert>}
            <Button type="submit" variant="contained" disabled={busy}>Erstellen & anmelden</Button>
            <Typography variant="caption" sx={{ opacity: .8 }}>
              Bereits einen Account? <Link component={RouterLink} to="/login">Zur Anmeldung</Link>
            </Typography>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}
