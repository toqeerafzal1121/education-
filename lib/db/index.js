export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getAuthMode() {
  return isSupabaseConfigured() ? "supabase" : "guest";
}

export async function signInGuest() {
  if (typeof window === "undefined") return { mode: "guest" };
  localStorage.setItem("padhai_auth_mode", "guest");
  window.dispatchEvent(new Event("padhai-auth"));
  return { mode: "guest", user: { id: "guest", email: "guest@padhai.local" } };
}

export async function signOutLocal() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("padhai_auth_mode");
  window.dispatchEvent(new Event("padhai-auth"));
}
