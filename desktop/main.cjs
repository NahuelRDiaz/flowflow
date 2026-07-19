const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFile } = require("child_process");

function getIconPath() {
  // En desarrollo, el ícono vive en build/icon.png dentro del código
  // fuente. Empaquetado, esa carpeta NO viaja adentro del .exe/.AppImage
  // salvo que la copiemos explícitamente vía "extraResources" — por eso
  // acá se busca en dos lugares distintos según el modo.
  const devPath = path.join(__dirname, "..", "build", "icon.png");
  const packagedPath = path.join(process.resourcesPath, "icon.png");
  return app.isPackaged ? packagedPath : devPath;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#0A0E13", // evita flash blanco al abrir
    icon: getIconPath(),
    title: "ProcessFlow Optimizer",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  // Carga el build estático generado por Vite (carpeta dist/)
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));

  // Descomentar durante desarrollo para ver la consola del navegador:
  // win.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// ============================================================
// Generación de reportes PDF vía el binario Python empaquetado
// ============================================================

function getReportBinaryPath() {
  const binaryName = process.platform === "win32" ? "report_generator.exe" : "report_generator";
  // En desarrollo (npm run electron:dev) el binario vive en python-report/dist/.
  // Empaquetado, electron-builder lo copia a resources/python-report/ vía
  // "extraResources" (ver package.json).
  const devPath = path.join(__dirname, "..", "python-report", "dist", binaryName);
  const packagedPath = path.join(process.resourcesPath, "python-report", binaryName);
  return app.isPackaged ? packagedPath : devPath;
}

ipcMain.handle("generate-report", async (_event, { variant, payload }) => {
  if (variant !== "internal" && variant !== "client") {
    return { success: false, error: "Tipo de reporte inválido." };
  }

  const binaryPath = getReportBinaryPath();
  if (!fs.existsSync(binaryPath)) {
    return {
      success: false,
      error:
        "No se encontró el generador de reportes (report_generator). " +
        "Si estás en desarrollo, corré 'npm run build:python' primero.",
    };
  }

  // Diálogo nativo de guardado — el usuario elige dónde queda el PDF,
  // igual que cualquier "Descargar" de una app de escritorio.
  const isInternal = variant === "internal";
  const safeName = (payload.process_name || "proceso").replace(/[^a-z0-9]+/gi, "_");
  const defaultName = `${isInternal ? "AIONEX_interno" : "Reporte"}_${safeName}.pdf`;

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: "Guardar reporte PDF",
    defaultPath: defaultName,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (canceled || !filePath) {
    return { success: false, canceled: true };
  }

  // El payload se pasa por un archivo JSON temporal — más robusto que
  // pasarlo por argv (sin límites de longitud, sin escaping raro).
  const tmpInputPath = path.join(os.tmpdir(), `processflow-report-${Date.now()}.json`);
  fs.writeFileSync(tmpInputPath, JSON.stringify({ variant, ...payload }), "utf-8");

  return new Promise((resolve) => {
    execFile(binaryPath, [tmpInputPath, filePath], (error, _stdout, stderr) => {
      fs.unlink(tmpInputPath, () => {}); // limpieza, no bloquea la respuesta si falla

      if (error) {
        resolve({ success: false, error: stderr?.trim() || error.message });
        return;
      }

      shell.openPath(filePath); // abre el PDF con el visor por defecto del sistema
      resolve({ success: true, path: filePath });
    });
  });
});
