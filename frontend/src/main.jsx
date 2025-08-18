// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";

import {
  createTheme,
  ThemeProvider,
  CssBaseline,
  AppBar,
  Toolbar,
  Button,
  Box,
  Container,
} from "@mui/material";

import { deDE as deCoreDE } from "@mui/material/locale";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { deDE as dePickersDE } from "@mui/x-date-pickers/locales";
import dayjs from "dayjs";
import "dayjs/locale/de";

import { AuthProvider, useAuth } from "./auth.jsx";

import Dashboard from "./pages/Dashboard.jsx";
import Incidents from "./pages/Incidents.jsx";
import Audit from "./pages/Audit.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Admin from "./pages/Admin.jsx";
import SsoStart from "./pages/SsoStart.jsx";
import SsoCallback from "./pages/SsoCallback.jsx";

import Logo from "/assets/logo.png";

dayjs.locale("de");

// solides dunkles Theme; Popups/Dropdowns/Drawer nicht transparent
const theme = createTheme(
  {
    palette: {
      mode: "dark",
      background: { default: "#0f172a", paper: "#111827" },
      primary: { main: "#64d2c3" },
      secondary: { main: "#7aa2ff" },
    },
    shape: { borderRadius: 14 },
    typography: {
      fontSize: 14,
      fontFamily:
        "'Inter', system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
    },
    components: {
      MuiBackdrop: { styleOverrides: { root: { backgroundColor: "rgba(0,0,0,0.65)" } } },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none" },
          outlined: {
            backgroundColor: "#111827",
            border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "0 10px 30px rgba(0,0,0,.35)",
          },
        },
      },
      MuiDialog: { styleOverrides: { paper: { backgroundColor: "#111827" } } },
      MuiDrawer: { styleOverrides: { paper: { backgroundColor: "#111827" } } },
      MuiMenu: { styleOverrides: { paper: { backgroundColor: "#111827" } } },
      MuiPopover: { styleOverrides: { paper: { backgroundColor: "#111827" } } },
      MuiButton: { styleOverrides: { root: { borderRadius: 12, textTransform: "none", fontWeight: 600 } } },
    },
  },
  deCoreDE,
  dePickersDE
);

// Guards
function RequireAuth({ children }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}
function RequireRole({ children, allowed }) {
  const { token, me } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  const role = me?.role || "";
  if (!allowed.includes(role)) return <Navigate to="/incidents" replace />;
  return children;
}

function AppShell() {
  const { token, me } = useAuth();
  const role = me?.role || "";

  function logout() {
    localStorage.clear();
    window.location.href = "/login";
  }

  return (
    <ThemeProvider theme={theme}>
      {/* stabiler Hintergrund */}
      <Box
        sx={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          background: "linear-gradient(180deg, #0b1220 0%, #0f172a 100%)",
        }}
      />
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="de">
        <CssBaseline />
        <AppBar position="static" elevation={1}>
          <Toolbar sx={{ gap: 2 }}>
            <Box
              component="img"
              src={Logo}
              alt="CIRS"
              sx={{ height: 28, width: "auto", mr: 1, borderRadius: 1 }}
            />
            <Box component="span" sx={{ fontWeight: 800, letterSpacing: 0.4 }}>
              CIRS
            </Box>

            <Button color="inherit" component={Link} to="/dashboard">Dashboard</Button>
            <Button color="inherit" component={Link} to="/incidents">Ereignisse</Button>
            {(role === "admin" || role === "reviewer") && (
              <Button color="inherit" component={Link} to="/audit">Audit</Button>
            )}
            {role === "admin" && (
              <Button color="inherit" component={Link} to="/admin">Admin</Button>
            )}

            <Box sx={{ flexGrow: 1 }} />

            {!token ? (
              <>
                <Button color="inherit" component={Link} to="/login">Anmelden</Button>
                <Button color="inherit" component={Link} to="/register">Registrieren</Button>
              </>
            ) : (
              <Button color="inherit" onClick={logout}>Abmelden</Button>
            )}
          </Toolbar>
        </AppBar>

        <Container maxWidth="lg" sx={{ py: 3, position: "relative", zIndex: 1 }}>
          <Routes>
            {/* Public */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/sso-start" element={<SsoStart />} />
            <Route path="/sso-callback" element={<SsoCallback />} />

            {/* Private */}
            <Route path="/" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="/incidents" element={<RequireAuth><Incidents /></RequireAuth>} />
            <Route path="/audit" element={<RequireRole allowed={["admin","reviewer"]}><Audit /></RequireRole>} />
            <Route path="/admin" element={<RequireRole allowed={["admin"]}><Admin /></RequireRole>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Container>
      </LocalizationProvider>
    </ThemeProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);
