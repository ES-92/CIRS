// src/auth.jsx
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiLogin, apiMe } from "./api.js";

// Kompatibler Context: enthält sowohl neue Felder (me) als auch alte (role, setRole, userId, setUserId)
export const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  // Basis-States
  const [token, _setToken] = useState(localStorage.getItem("token") || "");
  const [me, setMe] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("me") || "null");
    } catch {
      return null;
    }
  });

  // Legacy-Kompatibilität (Login.jsx greift darauf zu)
  const role = me?.role || localStorage.getItem("role") || "";
  const userId = me?.id ?? Number(localStorage.getItem("userId") || "0");

  function setRole(r) {
    setMe((prev) => {
      const next = { ...(prev || {}), role: r };
      localStorage.setItem("me", JSON.stringify(next));
      localStorage.setItem("role", r || "");
      return next;
    });
  }
  function setUserId(id) {
    setMe((prev) => {
      const next = { ...(prev || {}), id: id ? Number(id) : 0 };
      localStorage.setItem("me", JSON.stringify(next));
      localStorage.setItem("userId", String(next.id || 0));
      return next;
    });
  }

  function setTokenCompat(t) {
    _setToken(t || "");
    if (t) localStorage.setItem("token", t);
    else localStorage.removeItem("token");
  }

  // Me nach Tokenwechsel laden
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) {
        setMe(null);
        localStorage.removeItem("me");
        localStorage.removeItem("role");
        localStorage.removeItem("userId");
        return;
      }
      try {
        const m = await apiMe(token);
        if (!cancelled) {
          setMe(m);
          localStorage.setItem("me", JSON.stringify(m));
          localStorage.setItem("role", m?.role || "");
          localStorage.setItem("userId", String(m?.id || 0));
        }
      } catch {
        if (!cancelled) {
          // Token ungültig -> alles leeren
          setTokenCompat("");
          setMe(null);
          localStorage.removeItem("me");
          localStorage.removeItem("role");
          localStorage.removeItem("userId");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  // Bequeme Login/Logout-Methoden (dein Login.jsx kann weiterhin direkt setToken/setRole nutzen)
  async function login(username, password) {
    const res = await apiLogin(username, password); // { access_token? token? }
    const t = res?.access_token || res?.token || res; // robust
    if (!t || typeof t !== "string") throw new Error("Login-Antwort ohne Token");
    setTokenCompat(t);
    // me wird im useEffect geladen
    return t;
    // Tipp: Dein Login.jsx kann danach z.B. navigate("/dashboard") machen.
  }

  function logout() {
    setTokenCompat("");
    setMe(null);
    localStorage.clear();
  }

  const value = useMemo(
    () => ({
      // neu
      token, setToken: setTokenCompat, me, setMe, login, logout,
      // legacy-kompatibel
      role, setRole, userId, setUserId,
    }),
    [token, me, role, userId]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) {
    throw new Error("useAuth muss innerhalb von <AuthProvider> verwendet werden.");
  }
  return ctx;
}
