// Congela python-report/report_generator.py en un binario standalone
// con PyInstaller. Se corre ANTES de electron-builder — el binario
// resultante se empaqueta vía "extraResources" en package.json.
//
// Por qué un script Node y no un comando directo en package.json:
// el nombre del ejecutable de Python varía entre sistemas (python3 en
// Linux/Mac, python en Windows, a veces py -3) — este script prueba
// las variantes más comunes en vez de asumir una sola.

const { spawnSync } = require("child_process");
const path = require("path");

const REPORT_DIR = path.join(__dirname);

const candidates =
  process.platform === "win32"
    ? [["python", ["-m", "PyInstaller"]], ["py", ["-3", "-m", "PyInstaller"]]]
    : [["python3", ["-m", "PyInstaller"]], ["python", ["-m", "PyInstaller"]]];

const pyinstallerArgs = [
  "--onefile",
  "--name", "report_generator",
  "--distpath", "dist",
  "--workpath", "build",
  "--specpath", ".",
  "report_generator.py",
];

let success = false;

for (const [cmd, baseArgs] of candidates) {
  console.log(`[build:python] Probando con "${cmd}"...`);
  const result = spawnSync(cmd, [...baseArgs, ...pyinstallerArgs], {
    cwd: REPORT_DIR,
    stdio: "inherit",
  });
  if (result.error) {
    console.log(`[build:python] "${cmd}" no está disponible, probando siguiente opción.`);
    continue;
  }
  if (result.status === 0) {
    success = true;
    break;
  }
}

if (!success) {
  console.error(
    "\n[build:python] No se pudo congelar report_generator.py.\n" +
    "Verificá que tengas Python 3 instalado y PyInstaller disponible:\n" +
    "  pip install -r python-report/requirements.txt\n"
  );
  process.exit(1);
}

console.log("[build:python] Binario generado en python-report/dist/");
