const { contextBridge, ipcRenderer } = require("electron");

// Superficie mínima expuesta al React — nada de fs/child_process directo.
// El renderer solo puede pedir "generá este reporte con estos datos",
// toda la lógica de rutas/spawn del binario vive en main.js.
contextBridge.exposeInMainWorld("electronAPI", {
  generateReport: (variant, payload) => ipcRenderer.invoke("generate-report", { variant, payload }),
});
