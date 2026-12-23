// Talks to the database. On this Mac it talks to dev/server.py instead.
const here = ["localhost", "127.0.0.1"].includes(location.hostname);
export const LOCAL = here;
export const URL_ = here ? location.origin : "https://uzxsvvfutxfpegrwzlkl.supabase.co";
// The publishable key, made to be seen. The locks are in the database. It goes in apikey only, never as a Bearer.
export const KEY = here ? "local" : "sb_publishable_SH21OYTAmsWeLUSMZ_lbww_78aJD0sH";

export async function rpc(name, args, bearer) {
  let r;
  try {
    r = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
      method: "POST", body: JSON.stringify(args),
      headers: { apikey: KEY, ...(bearer && { Authorization: `Bearer ${bearer}` }), "Content-Type": "application/json" },
    });
  } catch { throw new Error("No connection. Try again in a minute."); }
  const t = await r.text(), out = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error(out?.message || "That did not go through. Try again.");
  return out;
}

export async function putPhoto(path, blob) {
  const r = await fetch(`${URL_}/storage/v1/object/job-photos/${path}`, {
    method: "POST", body: blob, headers: { apikey: KEY, "Content-Type": "image/jpeg" },
  });
  if (!r.ok) throw new Error("A photo did not go through. Try again.");
}

export const photoUrl = p => `${URL_}/storage/v1/object/public/client-photos/${String(p).split("/").map(encodeURIComponent).join("/")}`;
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const money = n => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const at = d => new Date(d.slice(0, 10) + "T12:00");
export const day = d => at(d).toLocaleDateString("en-US", { month: "long", day: "numeric" });
export const shortDay = d => at(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const weekday = d => at(d).toLocaleDateString("en-US", { weekday: "short" });
export const monthName = m => at(m + "-01").toLocaleDateString("en-US", { month: "long" });

// Josiah's sign-in, the one user he adds in Supabase.
let client;
async function supa() {
  client ??= (await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm")).createClient(URL_, KEY);
  return client;
}
export async function session() {
  if (LOCAL) return "local-ceo";
  return (await (await supa()).auth.getSession()).data.session?.access_token || null;
}
export async function signIn(email, password) {
  const { error } = await (await supa()).auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}
