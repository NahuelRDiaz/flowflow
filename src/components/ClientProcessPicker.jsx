import { useEffect, useState } from "react";
import { Pencil, Trash2, Check, X } from "lucide-react";
import {
  listClients, createClientRecord, updateClientRecord, deleteClientRecord,
  listProcessesForClient, createProcess, updateProcess, deleteProcess,
  replaceAllSteps,
} from "../lib/processApi";
import { DEMO_STEPS } from "../lib/scoring";
import { parseProcessCsvFile } from "../lib/csv";
import { signOut as localSignOut } from "../lib/localAuth";
import {
  COLORS, fontDisplay, fontBody, BrandMark, NodeDivider,
  inputStyle, labelStyle, primaryButtonStyle, ghostButtonStyle,
} from "../lib/theme";

const iconButtonStyle = {
  background: "none", border: "none", cursor: "pointer", padding: 4,
  display: "flex", alignItems: "center", justifyContent: "center",
};

export default function ClientProcessPicker({ onProcessSelected, onLogout }) {
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [processes, setProcesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingProcesses, setLoadingProcesses] = useState(false);
  const [error, setError] = useState("");

  const [newClientName, setNewClientName] = useState("");
  const [showNewClient, setShowNewClient] = useState(false);

  const [newProcessName, setNewProcessName] = useState("");
  const [showNewProcess, setShowNewProcess] = useState(false);
  const [seedMode, setSeedMode] = useState("empty"); // "empty" | "demo" | "csv"
  const [csvFile, setCsvFile] = useState(null);
  const [creatingProcess, setCreatingProcess] = useState(false);

  // Edición inline de nombre de cliente
  const [editingClient, setEditingClient] = useState(false);
  const [editClientValue, setEditClientValue] = useState("");

  // Edición inline de nombre de proceso (por id)
  const [editingProcessId, setEditingProcessId] = useState(null);
  const [editProcessValue, setEditProcessValue] = useState("");

  useEffect(() => {
    refreshClients();
  }, []);

  async function refreshClients() {
    setLoading(true);
    setError("");
    try {
      const data = await listClients();
      setClients(data);
      if (data.length && !selectedClientId) {
        setSelectedClientId(data[0].id);
      }
    } catch (err) {
      setError(err.message || "No se pudieron cargar los clientes.");
    } finally {
      setLoading(false);
    }
  }

  function refreshProcesses() {
    if (!selectedClientId) return;
    setLoadingProcesses(true);
    listProcessesForClient(selectedClientId)
      .then(setProcesses)
      .catch((err) => setError(err.message || "No se pudieron cargar los procesos."))
      .finally(() => setLoadingProcesses(false));
  }

  useEffect(() => {
    if (!selectedClientId) {
      setProcesses([]);
      return;
    }
    refreshProcesses();
  }, [selectedClientId]);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  async function handleCreateClient(e) {
    e.preventDefault();
    if (!newClientName.trim()) return;
    try {
      const client = await createClientRecord({ name: newClientName.trim() });
      setNewClientName("");
      setShowNewClient(false);
      await refreshClients();
      setSelectedClientId(client.id);
    } catch (err) {
      setError(err.message || "No se pudo crear el cliente.");
    }
  }

  function startEditClient() {
    if (!selectedClient) return;
    setEditClientValue(selectedClient.name);
    setEditingClient(true);
  }

  async function handleSaveClientName() {
    if (!editClientValue.trim() || !selectedClientId) {
      setEditingClient(false);
      return;
    }
    try {
      await updateClientRecord(selectedClientId, { name: editClientValue.trim() });
      await refreshClients();
      setEditingClient(false);
    } catch (err) {
      setError(err.message || "No se pudo renombrar el cliente.");
    }
  }

  async function handleDeleteClient() {
    if (!selectedClient) return;
    const confirmed = window.confirm(
      `¿Eliminar "${selectedClient.name}" y TODOS sus procesos y pasos asociados? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;
    try {
      await deleteClientRecord(selectedClientId);
      setSelectedClientId(null);
      await refreshClients();
    } catch (err) {
      setError(err.message || "No se pudo eliminar el cliente.");
    }
  }

  function startEditProcess(p) {
    setEditingProcessId(p.id);
    setEditProcessValue(p.name);
  }

  async function handleSaveProcessName(processId) {
    if (!editProcessValue.trim()) {
      setEditingProcessId(null);
      return;
    }
    try {
      await updateProcess(processId, { name: editProcessValue.trim() });
      refreshProcesses();
      setEditingProcessId(null);
    } catch (err) {
      setError(err.message || "No se pudo renombrar el proceso.");
    }
  }

  async function handleDeleteProcess(p) {
    const confirmed = window.confirm(
      `¿Eliminar el proceso "${p.name}" y todos sus pasos? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;
    try {
      await deleteProcess(p.id);
      refreshProcesses();
    } catch (err) {
      setError(err.message || "No se pudo eliminar el proceso.");
    }
  }

  async function handleCreateProcess(e) {
    e.preventDefault();
    if (!newProcessName.trim() || !selectedClientId) return;
    if (seedMode === "csv" && !csvFile) {
      setError("Elegiste cargar un CSV pero no seleccionaste ningún archivo.");
      return;
    }
    setCreatingProcess(true);
    setError("");
    try {
      const process = await createProcess({ clientId: selectedClientId, name: newProcessName.trim() });

      if (seedMode === "demo") {
        await replaceAllSteps(process.id, DEMO_STEPS.map((s) => ({
          name: s.name,
          department: s.department,
          avgTimeMinutes: s.avg_time_minutes,
          volumePerMonth: s.volume_per_month,
          costPerHour: s.cost_per_hour,
          isManual: s.is_manual,
          errorRatePercent: s.error_rate * 100,
          automationEffort: s.automation_effort,
        })));
      } else if (seedMode === "csv" && csvFile) {
        const parsed = await parseProcessCsvFile(csvFile);
        await replaceAllSteps(process.id, parsed);
      }
      // seedMode === "empty" → no se insertan pasos, se agregan a mano en el dashboard

      onProcessSelected(process.id);
    } catch (err) {
      setError(err.message || "No se pudo crear el proceso.");
      setCreatingProcess(false);
    }
  }

  return (
    <div style={{ background: COLORS.bg, color: COLORS.textPrimary, fontFamily: fontBody, minHeight: "100vh", padding: "36px 28px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <BrandMark />
            <span style={{ fontSize: 11, letterSpacing: 2, color: COLORS.accent, fontWeight: 700, textTransform: "uppercase" }}>AIONEX</span>
          </div>
          <button onClick={() => { localSignOut(); onLogout?.(); }} style={{ ...ghostButtonStyle, fontSize: 11.5, padding: "6px 10px" }}>Cerrar sesión</button>
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "18px 0 4px", fontFamily: fontDisplay }}>Elegí un proceso para analizar</h1>
        <p style={{ fontSize: 13, color: COLORS.textMuted, margin: "0 0 10px" }}>
          Seleccioná un cliente y un proceso existente, o creá uno nuevo.
        </p>

        {error && (
          <div style={{ background: COLORS.coralDim, border: `1px solid ${COLORS.coral}55`, color: COLORS.coral, borderRadius: 8, padding: "10px 14px", fontSize: 12.5, marginTop: 14 }}>
            {error}
          </div>
        )}

        <NodeDivider />

        {loading ? (
          <p style={{ fontSize: 13, color: COLORS.textMuted }}>Cargando clientes…</p>
        ) : (
          <>
            {/* Cliente */}
            <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18, marginBottom: 18 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>CLIENTE</span>

              {clients.length > 0 ? (
                editingClient ? (
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <input
                      autoFocus
                      value={editClientValue}
                      onChange={(e) => setEditClientValue(e.target.value)}
                      style={inputStyle}
                      onKeyDown={(e) => e.key === "Enter" && handleSaveClientName()}
                    />
                    <button onClick={handleSaveClientName} style={{ ...iconButtonStyle, color: COLORS.accent }} title="Guardar">
                      <Check size={16} />
                    </button>
                    <button onClick={() => setEditingClient(false)} style={{ ...iconButtonStyle, color: COLORS.textMuted }} title="Cancelar">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 10 }}>
                    <select
                      value={selectedClientId ?? ""}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                      style={{ ...inputStyle, flex: 1 }}
                    >
                      {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <button onClick={startEditClient} style={{ ...iconButtonStyle, color: COLORS.textMuted }} title="Renombrar cliente">
                      <Pencil size={14} />
                    </button>
                    <button onClick={handleDeleteClient} style={{ ...iconButtonStyle, color: COLORS.coral }} title="Eliminar cliente">
                      <Trash2 size={14} />
                    </button>
                  </div>
                )
              ) : (
                <p style={{ fontSize: 12.5, color: COLORS.textMuted, marginTop: 10 }}>Todavía no hay clientes cargados.</p>
              )}

              {showNewClient ? (
                <form onSubmit={handleCreateClient} style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <input
                    autoFocus
                    placeholder="Nombre del cliente"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    style={inputStyle}
                  />
                  <button type="submit" style={primaryButtonStyle}>Crear</button>
                </form>
              ) : (
                <button onClick={() => setShowNewClient(true)} style={{ ...ghostButtonStyle, marginTop: 12, fontSize: 11.5 }}>
                  + Nuevo cliente
                </button>
              )}
            </div>

            {/* Proceso */}
            {selectedClientId && (
              <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 18 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted }}>PROCESO</span>

                {loadingProcesses ? (
                  <p style={{ fontSize: 12.5, color: COLORS.textMuted, marginTop: 10 }}>Cargando procesos…</p>
                ) : processes.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                    {processes.map((p) => (
                      <div key={p.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {editingProcessId === p.id ? (
                          <>
                            <input
                              autoFocus
                              value={editProcessValue}
                              onChange={(e) => setEditProcessValue(e.target.value)}
                              style={{ ...inputStyle, flex: 1 }}
                              onKeyDown={(e) => e.key === "Enter" && handleSaveProcessName(p.id)}
                            />
                            <button onClick={() => handleSaveProcessName(p.id)} style={{ ...iconButtonStyle, color: COLORS.accent }} title="Guardar">
                              <Check size={16} />
                            </button>
                            <button onClick={() => setEditingProcessId(null)} style={{ ...iconButtonStyle, color: COLORS.textMuted }} title="Cancelar">
                              <X size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => onProcessSelected(p.id)}
                              style={{
                                flex: 1, textAlign: "left", background: COLORS.surfaceRaised, border: `1px solid ${COLORS.border}`,
                                borderRadius: 8, padding: "10px 12px", color: COLORS.textPrimary, fontSize: 13, cursor: "pointer",
                              }}
                            >
                              {p.name}
                              <span style={{ display: "block", fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
                                Actualizado {new Date(p.updated_at).toLocaleDateString()}
                              </span>
                            </button>
                            <button onClick={() => startEditProcess(p)} style={{ ...iconButtonStyle, color: COLORS.textMuted }} title="Renombrar proceso">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => handleDeleteProcess(p)} style={{ ...iconButtonStyle, color: COLORS.coral }} title="Eliminar proceso">
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: 12.5, color: COLORS.textMuted, marginTop: 10 }}>Este cliente todavía no tiene procesos.</p>
                )}

                {showNewProcess ? (
                  <form onSubmit={handleCreateProcess} style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                    <input
                      autoFocus
                      placeholder="Nombre del proceso (ej: Onboarding de clientes)"
                      value={newProcessName}
                      onChange={(e) => setNewProcessName(e.target.value)}
                      style={inputStyle}
                    />

                    <div>
                      <span style={labelStyle}>Cómo querés empezar</span>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                        <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, cursor: "pointer" }}>
                          <input type="radio" name="seedMode" checked={seedMode === "empty"} onChange={() => setSeedMode("empty")} />
                          Vacío — voy a cargar los pasos a mano
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, cursor: "pointer" }}>
                          <input type="radio" name="seedMode" checked={seedMode === "csv"} onChange={() => setSeedMode("csv")} />
                          Subir un CSV con los pasos del proceso
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, cursor: "pointer" }}>
                          <input type="radio" name="seedMode" checked={seedMode === "demo"} onChange={() => setSeedMode("demo")} />
                          Datos de ejemplo (para explorar la herramienta)
                        </label>
                      </div>
                    </div>

                    {seedMode === "csv" && (
                      <div>
                        <input
                          type="file"
                          accept=".csv"
                          onChange={(e) => setCsvFile(e.target.files[0] || null)}
                          style={{ ...inputStyle, padding: "6px" }}
                        />
                        <p style={{ fontSize: 10.5, color: COLORS.textMuted, margin: "6px 0 0" }}>
                          Columnas esperadas: step_name, department, avg_time_minutes, volume_per_month,
                          cost_per_hour, is_manual, error_rate, automation_effort
                        </p>
                      </div>
                    )}

                    <button type="submit" disabled={creatingProcess} style={{ ...primaryButtonStyle, opacity: creatingProcess ? 0.6 : 1 }}>
                      {creatingProcess ? "Creando…" : "Crear y abrir proceso"}
                    </button>
                  </form>
                ) : (
                  <button onClick={() => setShowNewProcess(true)} style={{ ...ghostButtonStyle, marginTop: 14, fontSize: 11.5 }}>
                    + Nuevo proceso
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
