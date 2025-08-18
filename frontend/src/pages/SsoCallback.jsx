import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiOidcToken, apiMe } from "../api.js";
import { useAuth } from "../auth.jsx";

function parseQuery(){
  const p = new URLSearchParams(window.location.search);
  return { code: p.get("code"), state: p.get("state") };
}

export default function SsoCallback(){
  const nav = useNavigate();
  const { setToken, setRole, setUserId } = useAuth();
  useEffect(()=>{
    const { code } = parseQuery();
    if(!code){ nav("/login"); return; }
    const code_verifier = sessionStorage.getItem("pkce_code_verifier");
    if(!code_verifier){ nav("/login"); return; }
    const redirect_uri = window.location.origin + "/sso-callback";
    apiOidcToken(code, redirect_uri, code_verifier).then(async (tok) => {
      sessionStorage.removeItem("pkce_code_verifier");
      localStorage.setItem("token", tok.access_token);
      setToken(tok.access_token);
      const me = await apiMe(tok.access_token);
      localStorage.setItem("role", me.role);
      localStorage.setItem("userId", String(me.id));
      setRole(me.role); setUserId(me.id);
      nav("/incidents");
    }).catch(() => {
      sessionStorage.removeItem("pkce_code_verifier");
      nav("/login");
    });
  }, []);
  return <div>SSO Anmeldung…</div>;
}
