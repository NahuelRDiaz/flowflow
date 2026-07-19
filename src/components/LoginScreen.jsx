import { useState } from "react";
import { checkPassword, setLoggedIn } from "../lib/localAuth";
import { COLORS, fontDisplay, fontBody, BrandMark, inputStyle, labelStyle, primaryButtonStyle } from "../lib/theme";

export default function LoginScreen({ onSuccess }) {
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!password) return;
    try {
      if (checkPassword(password)) {
        setLoggedIn();
        onSuccess();
      } else {
        setErrorMsg("Contraseña incorrecta.");
      }
    } catch (err) {
      setErrorMsg(err.message || "No se pudo verificar la contraseña.");
    }
  }

  return (
    <div style={{
      background: COLORS.bg, color: COLORS.textPrimary, fontFamily: fontBody,
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
    }}>
      <div style={{ width: 320 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 28, justifyContent: "center" }}>
          <BrandMark />
          <span style={{ fontSize: 12, letterSpacing: 2, color: COLORS.accent, fontWeight: 700, textTransform: "uppercase" }}>AIONEX</span>
        </div>

        <h1 style={{ fontSize: 20, fontWeight: 700, textAlign: "center", margin: "0 0 6px", fontFamily: fontDisplay }}>
          ProcessFlow Optimizer
        </h1>
        <p style={{ fontSize: 12.5, color: COLORS.textMuted, textAlign: "center", margin: "0 0 28px" }}>
          Acceso del equipo
        </p>

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>Contraseña</label>
          <input
            type="password"
            autoFocus
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ ...inputStyle, marginBottom: 14 }}
          />
          <button type="submit" style={{ ...primaryButtonStyle, width: "100%" }}>
            Entrar
          </button>
          {errorMsg && (
            <p style={{ fontSize: 12, color: COLORS.coral, marginTop: 10 }}>{errorMsg}</p>
          )}
        </form>
      </div>
    </div>
  );
}
