import React, { useEffect } from "react";
import { apiOidcLoginUrlPkce } from "../api.js";

async function sha256base64url(input){
  const enc = new TextEncoder();
  const data = enc.encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  let str = "";
  for (let i = 0; i < bytes.byteLength; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomVerifier(length=64){
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~";
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(x => chars[x % chars.length]).join("");
}

export default function SsoStart(){
  useEffect(()=>{
    (async () => {
      const redirect = window.location.origin + "/sso-callback";
      const code_verifier = randomVerifier(64);
      const code_challenge = await sha256base64url(code_verifier);
      sessionStorage.setItem("pkce_code_verifier", code_verifier);
      const x = await apiOidcLoginUrlPkce(redirect, code_challenge);
      window.location.href = x.url;
    })().catch(() => {
      alert("SSO (PKCE) ist nicht konfiguriert.");
      window.location.href = "/login";
    });
  }, []);
  return <div>Weiterleiten…</div>;
}
