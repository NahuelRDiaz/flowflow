# ProcessFlow Optimizer — migrado a Vite

Reemplazamos Next.js por Vite. Motivo: el export estático de Next 14
tiraba un `Unsupported Server Component type: {...}` durante el
prerender que no se resolvió ni con Node actualizado ni con reinstalación
limpia — es un bug conocido y esquivo de la combinación Server
Components + `output: export`. Vite no tiene ese problema porque no hay
Server Components ni prerenderizado en absoluto: todo es JavaScript de
cliente puro, se bundlea y listo.

Probé el pipeline completo antes de entregarlo:
- `vite build` → compiló 2347 módulos sin errores, sin necesitar
  credenciales de Supabase (a diferencia de Next, acá el código de
  Supabase solo se ejecuta en el navegador, nunca durante el build).
- `electron-builder --linux` → generó el `.AppImage` (114MB, más liviano
  que el de Next).
- `electron-builder --win` → generó el `.exe` también, sin errores.

## Qué cambia respecto a la versión Next.js

| Antes (Next.js) | Ahora (Vite) |
|---|---|
| `app/page.jsx`, `app/layout.jsx` | `src/App.jsx`, `index.html` + `src/main.jsx` |
| `electron/main.js` | `desktop/main.js` |
| Carpeta de build: `out/` | Carpeta de build: `dist/` |
| Instaladores en: `dist/` | Instaladores en: `release/` (cambié el nombre para no chocar con el `dist/` de Vite) |
| Env vars: `NEXT_PUBLIC_*` en `process.env` | Env vars: `VITE_*` en `import.meta.env` |
| `next.config.js` | `vite.config.js` |

## Estructura completa
