import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Crítico para Electron: sin esto, Vite genera rutas absolutas
  // (/assets/...) que funcionan en un navegador con servidor, pero
  // rompen cuando Electron carga el HTML directo desde el disco
  // (file://...) — con base relativa, las rutas quedan como ./assets/...
  base: "./",
  build: {
    outDir: "dist",
  },
});
