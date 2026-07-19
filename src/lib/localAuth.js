// Login simple: la contraseña se compara directo en el código de la
// app, sin pasar por Supabase Auth en absoluto.
//
// Trade-off de seguridad, a propósito y aceptado para un equipo interno
// chico: VITE_APP_PASSWORD queda incrustada en el JavaScript compilado
// de la app (dist/assets/*.js) — cualquiera que abra ese archivo con un
// editor de texto puede encontrarla. No es un secreto fuerte. Para un
// equipo de 3 personas usando esto internamente es un riesgo aceptado;
// si esto alguna vez se comparte fuera del equipo, hay que reconsiderar
// este enfoque.

const STORAGE_KEY = "processflow_logged_in";

export function checkPassword(password) {
  const expected = import.meta.env.VITE_APP_PASSWORD;
  if (!expected) {
    throw new Error(
      "Falta VITE_APP_PASSWORD en .env.local — sin esto la app no tiene con qué comparar."
    );
  }
  return password === expected;
}

export function isLoggedIn() {
  return localStorage.getItem(STORAGE_KEY) === "true";
}

export function setLoggedIn() {
  localStorage.setItem(STORAGE_KEY, "true");
}

export function signOut() {
  localStorage.removeItem(STORAGE_KEY);
}
