// Parseo simple de CSV a la forma que esperan addStep/replaceAllSteps
// en processApi.js. Compartido para que el picker (al crear un proceso)
// y el dashboard (al reemplazar pasos) no dupliquen esta lógica.
//
// Limitación conocida: split por coma simple, no soporta comas dentro
// de comillas. Suficiente para el uso esperado (exportar desde Excel/
// Sheets sin texto libre con comas en los nombres de pasos).

export function parseProcessCsvFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target.result;
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        if (lines.length < 2) {
          reject(new Error("El CSV no tiene filas de datos."));
          return;
        }
        const headers = lines[0].split(",").map((h) => h.trim());
        const rows = lines.slice(1).map((line, i) => {
          const cells = line.split(",").map((c) => c.trim());
          const row = {};
          headers.forEach((h, idx) => { row[h] = cells[idx]; });

          const errorRateRaw = parseFloat(row.error_rate) || 0;
          return {
            name: row.step_name || `Paso ${i + 1}`,
            department: row.department || "General",
            avgTimeMinutes: parseFloat(row.avg_time_minutes) || 10,
            volumePerMonth: parseFloat(row.volume_per_month) || 50,
            costPerHour: parseFloat(row.cost_per_hour) || 15,
            isManual: /true|1|si|sí/i.test(row.is_manual ?? "true"),
            // acepta tanto 0.08 (fracción) como 8 (porcentaje) en el CSV
            errorRatePercent: errorRateRaw > 1 ? errorRateRaw : errorRateRaw * 100,
            automationEffort: parseInt(row.automation_effort) || 3,
          };
        });
        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsText(file);
  });
}
