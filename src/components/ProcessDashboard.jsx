import { useEffect, useMemo, useState, useCallback } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Plus, Trash2, Upload, ArrowLeft, Save, Clock, DollarSign, TrendingUp, Sparkles,
  Pencil, Check, X, FileText, FileDown,
} from "lucide-react";
import {
  getProcessWithSteps, addStep, deleteStep, replaceAllSteps, saveSnapshot,
  updateProcess, deleteProcess,
} from "../lib/processApi";
import { computeStep, aggregateKpis } from "../lib/scoring";
import { parseProcessCsvFile } from "../lib/csv";
import {
  COLORS, fontDisplay, fontBody, NodeDivider, BrandMark,
  inputStyle, labelStyle, primaryButtonStyle, ghostButtonStyle,
} from "../lib/theme";

function KpiCard({ label, value, icon: Icon, accent }) {
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "16px 18px", flex: 1, minWidth: 150 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <Icon size={14} color={accent ? COLORS.accent : COLORS.textMuted} />
        <span style={{ fontSize: 11, color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 0.6 }}>{label}</span>
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: accent ? COLORS.accent : COLORS.textPrimary, fontFamily: fontDisplay }}>
        {value}
      </div>
    </div>
  );
}

const EMPTY_FORM = { name: "", department: "General", avgTimeMinutes: 15, volumePerMonth: 100, costPerHour: 15, isManual: true, errorRatePercent: 5, automationEffort: 3 };

const secondaryButtonStyle = {
  background: COLORS.surfaceRaised, border: `1px solid ${COLORS.border}`, color: COLORS.textPrimary,
  borderRadius: 6, padding: "9px 14px", fontSize: 12.5, fontWeight: 600, cursor: "pointer",
  display: "flex", alignItems: "center", gap: 6,
};

export default function ProcessDashboard({ processId, onBack }) {
  const [process, setProcess] = useState(null);
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(null); // null | "internal" | "client"

  const [editingName, setEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { process, steps } = await getProcessWithSteps(processId);
      setProcess(process);
      setSteps(steps);
    } catch (err) {
      setError(err.message || "No se pudo cargar el proceso.");
    } finally {
      setLoading(false);
    }
  }, [processId]);

  useEffect(() => { load(); }, [load]);

  const buildRate = process?.automation_build_rate ?? 45;
  const computed = useMemo(() => steps.map((s) => computeStep(s, buildRate)), [steps, buildRate]);
  const sortedByScore = useMemo(() => [...computed].sort((a, b) => b.score - a.score), [computed]);
  const topRecs = sortedByScore.filter((s) => s.tier === "Alta").slice(0, 5);
  const kpis = useMemo(() => aggregateKpis(computed), [computed]);

  const barData = [...computed].sort((a, b) => b.monthlyHours - a.monthlyHours)
    .map((s) => ({ name: s.name.length > 18 ? s.name.slice(0, 18) + "…" : s.name, horas: Math.round(s.monthlyHours * 10) / 10 }));

  const scatterData = computed.map((s) => ({
    effort: s.automation_effort, score: s.score, cost: s.monthlyCost, name: s.name,
    tierColor: s.tier === "Alta" ? COLORS.accent : s.tier === "Media" ? COLORS.amber : COLORS.textMuted,
  }));

  const deptTotals = {};
  computed.forEach((s) => { deptTotals[s.department] = (deptTotals[s.department] || 0) + s.monthlyCost; });
  const pieData = Object.entries(deptTotals).map(([name, value]) => ({ name, value: Math.round(value) }));
  const pieColors = [COLORS.accent, COLORS.amber, "#7B8CDE", COLORS.coral, "#5EC9A3", COLORS.textMuted];

  async function handleAddStep() {
    if (!form.name.trim()) return;
    try {
      const created = await addStep(processId, { ...form, name: form.name.trim() });
      setSteps((prev) => [...prev, created]);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.message || "No se pudo agregar el paso.");
    }
  }

  async function handleRemoveStep(stepId) {
    const prevSteps = steps;
    setSteps((prev) => prev.filter((s) => s.id !== stepId)); // optimista
    try {
      await deleteStep(stepId);
    } catch (err) {
      setSteps(prevSteps); // revertir si falla
      setError(err.message || "No se pudo eliminar el paso.");
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const parsed = await parseProcessCsvFile(file);
      const inserted = await replaceAllSteps(processId, parsed);
      setSteps(inserted);
    } catch (err) {
      setError(err.message || "No se pudo importar el CSV.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleSaveSnapshot() {
    setSavingSnapshot(true);
    setSnapshotSaved(false);
    try {
      await saveSnapshot(processId, kpis);
      setSnapshotSaved(true);
      setTimeout(() => setSnapshotSaved(false), 3000);
    } catch (err) {
      setError(err.message || "No se pudo guardar el snapshot.");
    } finally {
      setSavingSnapshot(false);
    }
  }

  function startEditName() {
    setEditNameValue(process?.name || "");
    setEditingName(true);
  }

  async function handleSaveName() {
    if (!editNameValue.trim()) {
      setEditingName(false);
      return;
    }
    try {
      const updated = await updateProcess(processId, { name: editNameValue.trim() });
      setProcess((prev) => ({ ...prev, name: updated.name }));
      setEditingName(false);
    } catch (err) {
      setError(err.message || "No se pudo renombrar el proceso.");
    }
  }

  async function handleDeleteProcess() {
    const confirmed = window.confirm(
      `¿Eliminar el proceso "${process?.name}" y todos sus pasos? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;
    try {
      await deleteProcess(processId);
      onBack();
    } catch (err) {
      setError(err.message || "No se pudo eliminar el proceso.");
    }
  }

  async function handleGeneratePdf(variant) {
    if (!window.electronAPI) {
      setError("Generar PDF solo está disponible en la app de escritorio, no corriendo en un navegador suelto.");
      return;
    }
    setGeneratingPdf(variant);
    setError("");
    setNotice("");
    try {
      const result = await window.electronAPI.generateReport(variant, {
        process_name: process?.name,
        client_name: process?.clients?.name,
        kpis,
        steps: computed,
      });
      if (result.canceled) {
        // el usuario cerró el diálogo de guardado — no es un error
      } else if (!result.success) {
        setError(result.error || "No se pudo generar el PDF.");
      } else {
        setNotice(`PDF guardado en: ${result.path}`);
        setTimeout(() => setNotice(""), 5000);
      }
    } catch (err) {
      setError(err.message || "No se pudo generar el PDF.");
    } finally {
      setGeneratingPdf(null);
    }
  }

  if (loading) {
    return (
      <div style={{ background: COLORS.bg, color: COLORS.textMuted, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fontBody, fontSize: 13 }}>
        Cargando proceso…
      </div>
    );
  }

  return (
    <div style={{ background: COLORS.bg, color: COLORS.textPrimary, fontFamily: fontBody, minHeight: "100vh", padding: "36px 28px 80px" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>

        <button onClick={onBack} style={{ ...ghostButtonStyle, fontSize: 11.5, padding: "6px 10px", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 20 }}>
          <ArrowLeft size={13} /> Clientes y procesos
        </button>

        {error && (
          <div style={{ background: COLORS.coralDim, border: `1px solid ${COLORS.coral}55`, color: COLORS.coral, borderRadius: 8, padding: "10px 14px", fontSize: 12.5, marginBottom: 16 }}>
            {error}
          </div>
        )}
        {notice && (
          <div style={{ background: COLORS.accentDim, border: `1px solid ${COLORS.accent}55`, color: COLORS.accent, borderRadius: 8, padding: "10px 14px", fontSize: 12.5, marginBottom: 16 }}>
            {notice}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 20 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <BrandMark size={18} />
              <span style={{ fontSize: 11, letterSpacing: 2, color: COLORS.accent, fontWeight: 700, textTransform: "uppercase" }}>AIONEX</span>
            </div>

            {editingName ? (
              <div style={{ display: "flex", gap: 6, alignItems: "center", maxWidth: 480 }}>
                <input
                  autoFocus
                  value={editNameValue}
                  onChange={(e) => setEditNameValue(e.target.value)}
                  style={{ ...inputStyle, fontSize: 18, fontWeight: 700 }}
                  onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                />
                <button onClick={handleSaveName} style={{ background: "none", border: "none", color: COLORS.accent, cursor: "pointer" }} title="Guardar">
                  <Check size={18} />
                </button>
                <button onClick={() => setEditingName(false)} style={{ background: "none", border: "none", color: COLORS.textMuted, cursor: "pointer" }} title="Cancelar">
                  <X size={18} />
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, fontFamily: fontDisplay }}>{process?.name}</h1>
                <button onClick={startEditName} style={{ background: "none", border: "none", color: COLORS.textMuted, cursor: "pointer", padding: 2 }} title="Renombrar proceso">
                  <Pencil size={14} />
                </button>
                <button onClick={handleDeleteProcess} style={{ background: "none", border: "none", color: COLORS.coral, cursor: "pointer", padding: 2 }} title="Eliminar proceso">
                  <Trash2 size={14} />
                </button>
              </div>
            )}
            <p style={{ fontSize: 13, color: COLORS.textMuted, margin: "4px 0 0" }}>{process?.clients?.name}</p>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button onClick={handleSaveSnapshot} disabled={savingSnapshot} style={{ ...primaryButtonStyle, display: "flex", alignItems: "center", gap: 6, opacity: savingSnapshot ? 0.6 : 1 }}>
              <Save size={13} /> {savingSnapshot ? "Guardando…" : snapshotSaved ? "Guardado ✓" : "Guardar snapshot"}
            </button>
            <button onClick={() => handleGeneratePdf("internal")} disabled={generatingPdf !== null} style={{ ...secondaryButtonStyle, opacity: generatingPdf ? 0.6 : 1 }}>
              <FileText size={13} /> {generatingPdf === "internal" ? "Generando…" : "PDF interno (AIONEX)"}
            </button>
            <button onClick={() => handleGeneratePdf("client")} disabled={generatingPdf !== null} style={{ ...secondaryButtonStyle, opacity: generatingPdf ? 0.6 : 1 }}>
              <FileDown size={13} /> {generatingPdf === "client" ? "Generando…" : "PDF para cliente"}
            </button>
          </div>
        </div>

        <NodeDivider />

        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <KpiCard label="Horas / mes" value={`${kpis.totalMonthlyHours.toFixed(0)} h`} icon={Clock} />
          <KpiCard label="Costo operativo / mes" value={`$${kpis.totalMonthlyCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}`} icon={DollarSign} />
          <KpiCard label="Ahorro proyectado / año" value={`$${kpis.totalAnnualSavings.toLocaleString()}`} icon={TrendingUp} accent />
          <KpiCard label="Beneficio neto año 1" value={`$${kpis.netAnnualBenefit.toLocaleString()}`} icon={Sparkles} accent />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 24, marginTop: 28, alignItems: "start" }}>

          <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Pasos del proceso</span>
              <label title="Reemplazar todo con un CSV" style={{ background: "none", border: `1px solid ${COLORS.border}`, borderRadius: 6, color: COLORS.textMuted, padding: "4px 7px", cursor: "pointer", display: "flex", alignItems: "center" }}>
                <Upload size={12} />
                <input type="file" accept=".csv" onChange={handleCsvUpload} style={{ display: "none" }} />
              </label>
            </div>

            <div style={{ maxHeight: 260, overflowY: "auto", marginBottom: 16, display: "flex", flexDirection: "column", gap: 6 }}>
              {steps.map((s) => (
                <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: COLORS.surfaceRaised, borderRadius: 6, padding: "7px 9px" }}>
                  <span style={{ fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 200 }}>{s.name}</span>
                  <button onClick={() => handleRemoveStep(s.id)} style={{ background: "none", border: "none", color: COLORS.textMuted, cursor: "pointer", padding: 2 }}>
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {steps.length === 0 && <p style={{ fontSize: 11.5, color: COLORS.textMuted }}>No hay pasos cargados todavía.</p>}
            </div>

            <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 14 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: 0.5 }}>Agregar paso</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                <input style={inputStyle} placeholder="Nombre del paso" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input style={inputStyle} placeholder="Área / departamento" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
                <div style={{ display: "flex", gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Minutos</label>
                    <input type="number" style={inputStyle} value={form.avgTimeMinutes} onChange={(e) => setForm({ ...form, avgTimeMinutes: +e.target.value })} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Vol / mes</label>
                    <input type="number" style={inputStyle} value={form.volumePerMonth} onChange={(e) => setForm({ ...form, volumePerMonth: +e.target.value })} />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Costo/hr USD</label>
                    <input type="number" style={inputStyle} value={form.costPerHour} onChange={(e) => setForm({ ...form, costPerHour: +e.target.value })} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Error %</label>
                    <input type="number" style={inputStyle} value={form.errorRatePercent} onChange={(e) => setForm({ ...form, errorRatePercent: +e.target.value })} />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Esfuerzo (1-5)</label>
                    <input type="number" min="1" max="5" style={inputStyle} value={form.automationEffort} onChange={(e) => setForm({ ...form, automationEffort: +e.target.value })} />
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: COLORS.textMuted, paddingBottom: 8 }}>
                    <input type="checkbox" checked={form.isManual} onChange={(e) => setForm({ ...form, isManual: e.target.checked })} />
                    Manual
                  </label>
                </div>
                <button onClick={handleAddStep} style={{ ...primaryButtonStyle, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                  <Plus size={13} /> Agregar paso
                </button>
              </div>
            </div>
          </div>

          <div>
            <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18, marginBottom: 20 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>TIEMPO MENSUAL POR PASO</span>
              <div style={{ height: Math.max(200, computed.length * 34), marginTop: 10 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.border} horizontal={false} />
                    <XAxis type="number" tick={{ fill: COLORS.textMuted, fontSize: 10.5 }} axisLine={{ stroke: COLORS.border }} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={150} tick={{ fill: COLORS.textPrimary, fontSize: 10.5 }} axisLine={{ stroke: COLORS.border }} tickLine={false} />
                    <Tooltip contentStyle={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.border}`, borderRadius: 6, fontSize: 12 }} labelStyle={{ color: COLORS.textPrimary }} formatter={(v) => [`${v} h`, "Horas/mes"]} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    <Bar dataKey="horas" fill={COLORS.accent} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>MATRIZ DE PRIORIZACIÓN</span>
                <div style={{ height: 260, marginTop: 10 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 0 }}>
                      <CartesianGrid stroke={COLORS.border} />
                      <XAxis type="number" dataKey="effort" name="Esfuerzo" domain={[0.5, 5.5]} tick={{ fill: COLORS.textMuted, fontSize: 10.5 }} axisLine={{ stroke: COLORS.border }} tickLine={false} />
                      <YAxis type="number" dataKey="score" name="Score" domain={[0, 100]} tick={{ fill: COLORS.textMuted, fontSize: 10.5 }} axisLine={{ stroke: COLORS.border }} tickLine={false} />
                      <ZAxis type="number" dataKey="cost" range={[60, 400]} />
                      <Tooltip content={({ payload }) => {
                        if (!payload || !payload.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.border}`, borderRadius: 6, padding: 8, fontSize: 11 }}>
                            <div style={{ color: COLORS.textPrimary, marginBottom: 3 }}>{d.name}</div>
                            <div style={{ color: COLORS.textMuted }}>Score {d.score} · Esfuerzo {d.effort}</div>
                          </div>
                        );
                      }} />
                      <Scatter data={scatterData}>
                        {scatterData.map((d, i) => <Cell key={i} fill={d.tierColor} fillOpacity={0.85} />)}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>COSTO MENSUAL POR ÁREA</span>
                <div style={{ height: 260, marginTop: 10 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                        {pieData.map((_, i) => <Cell key={i} fill={pieColors[i % pieColors.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.border}`, borderRadius: 6, fontSize: 11.5 }} formatter={(v) => [`$${v.toLocaleString()}`, ""]} />
                      <Legend wrapperStyle={{ fontSize: 10.5, color: COLORS.textMuted }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <NodeDivider />

            <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18, overflowX: "auto" }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>DETALLE POR PASO</span>
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12, fontSize: 12 }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                    {["Paso", "Área", "Hrs/mes", "Costo/mes", "Prioridad", "Score", "Ahorro/año"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "8px 10px", color: COLORS.textMuted, fontWeight: 500, fontSize: 10.5, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedByScore.map((s) => {
                    const tierColor = s.tier === "Alta" ? COLORS.accent : s.tier === "Media" ? COLORS.amber : COLORS.textMuted;
                    return (
                      <tr key={s.id} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                        <td style={{ padding: "8px 10px" }}>{s.name}</td>
                        <td style={{ padding: "8px 10px", color: COLORS.textMuted }}>{s.department}</td>
                        <td style={{ padding: "8px 10px" }}>{s.monthlyHours.toFixed(1)}h</td>
                        <td style={{ padding: "8px 10px" }}>${s.monthlyCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                        <td style={{ padding: "8px 10px" }}>
                          <span style={{ fontSize: 10.5, padding: "2px 8px", borderRadius: 10, background: `${tierColor}22`, color: tierColor, border: `1px solid ${tierColor}55` }}>{s.tier}</span>
                        </td>
                        <td style={{ padding: "8px 10px" }}>{s.score}/100</td>
                        <td style={{ padding: "8px 10px", color: COLORS.accent }}>${s.annualSavings.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {topRecs.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>TOP RECOMENDACIONES</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                  {topRecs.map((s, i) => (
                    <div key={s.id} style={{ display: "flex", gap: 14, background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 14 }}>
                      <div style={{ fontSize: 20, fontWeight: 800, color: COLORS.accent, minWidth: 30, fontFamily: fontDisplay }}>{String(i + 1).padStart(2, "0")}</div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{s.name}</div>
                        <div style={{ fontSize: 11, color: COLORS.textMuted, margin: "3px 0 6px" }}>{s.department} · Score {s.score}/100 · Payback {s.payback ?? "N/A"} meses</div>
                        <div style={{ fontSize: 12 }}>
                          Libera <strong style={{ color: COLORS.textPrimary }}>{s.monthlyHours.toFixed(1)} h/mes</strong>, ahorro proyectado{" "}
                          <strong style={{ color: COLORS.accent }}>${s.annualSavings.toLocaleString()}/año</strong>.
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
