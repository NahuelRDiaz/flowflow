export const COLORS = {
  bg: "#0A0E13",
  surface: "#12181F",
  surfaceRaised: "#1A222B",
  border: "#232E38",
  accent: "#00E5D8",
  accentDim: "rgba(0,229,216,0.14)",
  amber: "#F2C94C",
  amberDim: "rgba(242,201,76,0.14)",
  coral: "#FF6B6B",
  coralDim: "rgba(255,107,107,0.14)",
  textPrimary: "#EAF2F4",
  textMuted: "#7E8E97",
};

export const fontDisplay = "'Space Grotesk', ui-sans-serif";
export const fontBody = "'IBM Plex Sans','Segoe UI',ui-sans-serif";

export function NodeDivider() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "28px 0 20px" }}>
      <div style={{ width: 6, height: 6, borderRadius: "50%", background: COLORS.accent }} />
      <div style={{ flex: 1, height: 1, background: COLORS.border }} />
      <div style={{ width: 6, height: 6, borderRadius: "50%", background: COLORS.border }} />
      <div style={{ width: 40, height: 1, background: COLORS.border }} />
      <div style={{ width: 6, height: 6, borderRadius: "50%", background: COLORS.border }} />
    </div>
  );
}

export function BrandMark({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20">
      <circle cx="10" cy="3" r="2.4" fill={COLORS.accent} />
      <circle cx="3" cy="16" r="2.4" fill={COLORS.accent} opacity="0.55" />
      <circle cx="17" cy="16" r="2.4" fill={COLORS.accent} opacity="0.55" />
      <circle cx="10" cy="12" r="2.4" fill={COLORS.accent} />
      <line x1="10" y1="3" x2="10" y2="12" stroke={COLORS.accent} strokeWidth="1" opacity="0.5" />
      <line x1="3" y1="16" x2="10" y2="12" stroke={COLORS.accent} strokeWidth="1" opacity="0.5" />
      <line x1="17" y1="16" x2="10" y2="12" stroke={COLORS.accent} strokeWidth="1" opacity="0.5" />
    </svg>
  );
}

export const inputStyle = {
  background: COLORS.surfaceRaised,
  border: `1px solid ${COLORS.border}`,
  borderRadius: 6,
  color: COLORS.textPrimary,
  fontSize: 12.5,
  padding: "7px 9px",
  outline: "none",
  width: "100%",
};

export const labelStyle = {
  fontSize: 10.5,
  color: COLORS.textMuted,
  marginBottom: 4,
  display: "block",
  textTransform: "uppercase",
  letterSpacing: 0.4,
};

export const primaryButtonStyle = {
  background: COLORS.accentDim,
  border: `1px solid ${COLORS.accent}55`,
  color: COLORS.accent,
  borderRadius: 6,
  padding: "9px 14px",
  fontSize: 12.5,
  fontWeight: 600,
  cursor: "pointer",
};

export const ghostButtonStyle = {
  background: "none",
  border: `1px solid ${COLORS.border}`,
  color: COLORS.textMuted,
  borderRadius: 6,
  padding: "9px 14px",
  fontSize: 12.5,
  cursor: "pointer",
};
