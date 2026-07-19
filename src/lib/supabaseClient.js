import { createClient } from "@supabase/supabase-js";

// En Vite las variables de entorno expuestas al navegador van con
// prefijo VITE_ (no NEXT_PUBLIC_ como en Next.js), y se leen desde
// import.meta.env en vez de process.env.
//
// Archivo .env.local en la raíz de frontend-vite/:
//   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
//   VITE_SUPABASE_ANON_KEY=tu-anon-key
//
// Nunca uses la service_role key acá — esa key se guarda solo en
// funciones server-side, nunca se expone al navegador.

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "[supabaseClient] Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. " +
    "Las llamadas a Supabase van a fallar hasta que las configures en .env.local"
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
