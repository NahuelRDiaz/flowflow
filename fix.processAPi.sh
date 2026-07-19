#!/usr/bin/env bash
# Recrea src/lib/processApi.js con el contenido exacto y validado.
# Corré esto parado dentro de frontend-vite/.

set -e

if [ ! -f "package.json" ]; then
  echo "No encuentro package.json en esta carpeta."
  echo "Corré este script parado adentro de frontend-vite/"
  exit 1
fi

cat > src/lib/processApi.js << 'EOF'
import { supabase } from "./supabaseClient";

// ============================================================
// Nota: el login ya NO pasa por Supabase Auth.
// ============================================================
// Ver src/lib/localAuth.js — la contraseña se verifica del lado de
// la app, sin sesión de Supabase de por medio. Por eso las funciones
// de creación acá abajo ya no adjuntan created_by (no hay un usuario
// de Supabase real del cual sacarlo).

// ============================================================
// Clients
// ============================================================

export async function listClients() {
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .order("name", { ascending: true });
  if (error) throw error;
  return data;
}

export async function createClientRecord({ name, contactName, contactEmail, notes }) {
  const { data, error } = await supabase
    .from("clients")
    .insert({
      name,
      contact_name: contactName ?? null,
      contact_email: contactEmail ?? null,
      notes: notes ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateClientRecord(clientId, updates) {
  const { data, error } = await supabase
    .from("clients")
    .update(updates)
    .eq("id", clientId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteClientRecord(clientId) {
  const { error } = await supabase.from("clients").delete().eq("id", clientId);
  if (error) throw error;
}

// ============================================================
// Processes
// ============================================================

export async function listProcessesOverview() {
  const { data, error } = await supabase
    .from("processes_overview")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function listProcessesForClient(clientId) {
  const { data, error } = await supabase
    .from("processes")
    .select("*")
    .eq("client_id", clientId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function createProcess({ clientId, name, description, automationBuildRate }) {
  const { data, error } = await supabase
    .from("processes")
    .insert({
      client_id: clientId,
      name,
      description: description ?? null,
      automation_build_rate: automationBuildRate ?? 45,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProcess(processId, updates) {
  const { data, error } = await supabase
    .from("processes")
    .update(updates)
    .eq("id", processId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProcess(processId) {
  const { error } = await supabase.from("processes").delete().eq("id", processId);
  if (error) throw error;
}

export async function getProcessWithSteps(processId) {
  const [{ data: process, error: processError }, { data: steps, error: stepsError }] =
    await Promise.all([
      supabase.from("processes").select("*, clients(name)").eq("id", processId).single(),
      supabase
        .from("process_steps")
        .select("*")
        .eq("process_id", processId)
        .order("position", { ascending: true }),
    ]);

  if (processError) throw processError;
  if (stepsError) throw stepsError;

  return { process, steps };
}

// ============================================================
// Process steps
// ============================================================

export async function addStep(processId, step) {
  const { data: existing, error: countError } = await supabase
    .from("process_steps")
    .select("position")
    .eq("process_id", processId)
    .order("position", { ascending: false })
    .limit(1);
  if (countError) throw countError;

  const nextPosition = existing?.length ? existing[0].position + 1 : 0;

  const { data, error } = await supabase
    .from("process_steps")
    .insert({
      process_id: processId,
      name: step.name,
      department: step.department ?? "General",
      avg_time_minutes: step.avgTimeMinutes,
      volume_per_month: step.volumePerMonth,
      cost_per_hour: step.costPerHour,
      is_manual: step.isManual ?? true,
      error_rate: (step.errorRatePercent ?? 0) / 100,
      automation_effort: step.automationEffort ?? 3,
      position: nextPosition,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateStep(stepId, updates) {
  const payload = { ...updates };
  if ("errorRatePercent" in payload) {
    payload.error_rate = payload.errorRatePercent / 100;
    delete payload.errorRatePercent;
  }
  const { data, error } = await supabase
    .from("process_steps")
    .update(payload)
    .eq("id", stepId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteStep(stepId) {
  const { error } = await supabase.from("process_steps").delete().eq("id", stepId);
  if (error) throw error;
}

export async function reorderSteps(processId, orderedStepIds) {
  const updates = orderedStepIds.map((id, index) =>
    supabase.from("process_steps").update({ position: index }).eq("id", id)
  );
  const results = await Promise.all(updates);
  const firstError = results.find((r) => r.error)?.error;
  if (firstError) throw firstError;
}

export async function replaceAllSteps(processId, steps) {
  const { error: deleteError } = await supabase
    .from("process_steps")
    .delete()
    .eq("process_id", processId);
  if (deleteError) throw deleteError;

  const rows = steps.map((step, index) => ({
    process_id: processId,
    name: step.name,
    department: step.department ?? "General",
    avg_time_minutes: step.avgTimeMinutes,
    volume_per_month: step.volumePerMonth,
    cost_per_hour: step.costPerHour,
    is_manual: step.isManual ?? true,
    error_rate: (step.errorRatePercent ?? 0) / 100,
    automation_effort: step.automationEffort ?? 3,
    position: index,
  }));

  const { data, error } = await supabase.from("process_steps").insert(rows).select();
  if (error) throw error;
  return data;
}

// ============================================================
// Analysis snapshots
// ============================================================

export async function saveSnapshot(processId, kpis, notes) {
  const { data, error } = await supabase
    .from("analysis_snapshots")
    .insert({
      process_id: processId,
      total_monthly_hours: kpis.totalMonthlyHours,
      total_monthly_cost: kpis.totalMonthlyCost,
      total_annual_savings: kpis.totalAnnualSavings,
      total_build_cost: kpis.totalBuildCost,
      high_priority_steps: kpis.highPriorityStepCount,
      notes: notes ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function listSnapshots(processId) {
  const { data, error } = await supabase
    .from("analysis_snapshots")
    .select("*")
    .eq("process_id", processId)
    .order("snapshot_date", { ascending: true });
  if (error) throw error;
  return data;
}
EOF

echo "processApi.js recreado correctamente."
node --version > /dev/null 2>&1 && echo "Verificando sintaxis..."
node -e "
const fs = require('fs');
const content = fs.readFileSync('src/lib/processApi.js', 'utf-8');
// chequeo bien básico: contar llaves/parentesis balanceados
const opens = (content.match(/\{/g) || []).length;
const closes = (content.match(/\}/g) || []).length;
if (opens !== closes) {
  console.error('ADVERTENCIA: llaves desbalanceadas (' + opens + ' vs ' + closes + ')');
  process.exit(1);
}
console.log('Chequeo básico de sintaxis: OK (' + opens + ' llaves balanceadas)');
"
