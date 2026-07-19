// Misma fórmula que process_optimizer.py y que el prototipo React
// original — centralizada acá para que el dashboard y cualquier
// otro consumidor (ej. un futuro export a PDF) usen exactamente
// el mismo cálculo y no se desincronicen.

const BUILD_HOURS = { 1: 6, 2: 12, 3: 24, 4: 40, 5: 70 };

// step viene de la DB (Supabase), con snake_case y error_rate en
// fracción 0-1. Esta función es la única que necesita saber eso.
export function computeStep(step, buildRate = 45) {
  const minutes = Number(step.avg_time_minutes);
  const volume = Number(step.volume_per_month);
  const costHr = Number(step.cost_per_hour);
  const errorFraction = Number(step.error_rate); // 0-1
  const effort = Number(step.automation_effort);
  const manual = Boolean(step.is_manual);

  const monthlyHours = (minutes * volume) / 60;
  const monthlyCost = monthlyHours * costHr;

  const volumeFactor = Math.min(volume / 200, 1);
  const manualFactor = manual ? 1 : 0.3;
  const errorFactor = Math.min(errorFraction * 3, 1);
  const timeFactor = Math.min(monthlyHours / 40, 1);

  const rawScore = volumeFactor * 30 + manualFactor * 25 + errorFactor * 20 + timeFactor * 25;
  const effortPenalty = (effort - 1) * 4;
  const score = Math.max(Math.round((rawScore - effortPenalty) * 10) / 10, 0);

  const buildHours = BUILD_HOURS[effort] || 24;
  const buildCost = buildHours * buildRate;
  const monthlySavings = monthlyCost * 0.8;
  const annualSavings = Math.round(monthlySavings * 12);
  const payback = monthlySavings > 0 ? Math.round((buildCost / monthlySavings) * 10) / 10 : null;

  const tier = score >= 65 ? "Alta" : score >= 40 ? "Media" : "Baja";

  return {
    ...step,
    monthlyHours,
    monthlyCost,
    score,
    buildCost,
    annualSavings,
    payback,
    tier,
    errorPercent: Math.round(errorFraction * 1000) / 10,
  };
}

export function aggregateKpis(computedSteps) {
  const totalMonthlyHours = computedSteps.reduce((a, s) => a + s.monthlyHours, 0);
  const totalMonthlyCost = computedSteps.reduce((a, s) => a + s.monthlyCost, 0);
  const totalAnnualSavings = computedSteps.reduce((a, s) => a + s.annualSavings, 0);
  const totalBuildCost = computedSteps.reduce((a, s) => a + s.buildCost, 0);
  const highPriorityStepCount = computedSteps.filter((s) => s.tier === "Alta").length;

  return {
    totalMonthlyHours,
    totalMonthlyCost,
    totalAnnualSavings,
    totalBuildCost,
    netAnnualBenefit: totalAnnualSavings - totalBuildCost,
    highPriorityStepCount,
  };
}

export const DEMO_STEPS = [
  { name: "Carga de datos del cliente en CRM", department: "Ventas", avg_time_minutes: 15, volume_per_month: 180, cost_per_hour: 12, is_manual: true, error_rate: 0.08, automation_effort: 2 },
  { name: "Verificación de documentación", department: "Legal", avg_time_minutes: 25, volume_per_month: 150, cost_per_hour: 18, is_manual: true, error_rate: 0.12, automation_effort: 3 },
  { name: "Envío de contrato para firma", department: "Ventas", avg_time_minutes: 10, volume_per_month: 150, cost_per_hour: 12, is_manual: true, error_rate: 0.05, automation_effort: 1 },
  { name: "Alta en sistema de facturación", department: "Finanzas", avg_time_minutes: 20, volume_per_month: 140, cost_per_hour: 15, is_manual: true, error_rate: 0.10, automation_effort: 2 },
  { name: "Configuración de acceso a plataforma", department: "Soporte", avg_time_minutes: 30, volume_per_month: 130, cost_per_hour: 14, is_manual: false, error_rate: 0.03, automation_effort: 3 },
  { name: "Reconciliación de pago inicial", department: "Finanzas", avg_time_minutes: 18, volume_per_month: 140, cost_per_hour: 16, is_manual: true, error_rate: 0.15, automation_effort: 4 },
  { name: "Reunión de kickoff con cliente", department: "Customer Success", avg_time_minutes: 45, volume_per_month: 120, cost_per_hour: 20, is_manual: false, error_rate: 0.01, automation_effort: 5 },
  { name: "Actualización de estado en tablero interno", department: "Operaciones", avg_time_minutes: 5, volume_per_month: 200, cost_per_hour: 10, is_manual: true, error_rate: 0.20, automation_effort: 1 },
];
