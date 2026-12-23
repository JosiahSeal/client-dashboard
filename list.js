import { rpc, esc, money, day, shortDay, session, signIn } from "./api.js";

const $ = id => document.getElementById(id);
const DAY = 864e5, noon = d => new Date(d.slice(0, 10) + "T12:00");
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = noon(iso(new Date()));
const ago = d => Math.round((today - noon(d)) / DAY);
let who, list = [], editing = null;

const call = (act, p = {}) => rpc("cd_josiah", { act, p }, who);
export function nextMonth(d) {
  const a = noon(d), b = new Date(a.getFullYear(), a.getMonth() + 1, 1, 12);
  b.setDate(Math.min(a.getDate(), new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate()));
  return iso(b);
}
// The newest full week (Monday to Sunday) Google has finished counting on a Friday.
function weekEnd() {
  const d = new Date(today);
  d.setDate(d.getDate() - 5);
  while (d.getDay()) d.setDate(d.getDate() - 1);
  return iso(d);
}

const btn = (act, label, extra = "", main) => `<button class="${main ? "btn" : "link"}" data-act="${act}" ${extra}>${label}</button>`;
const need = (what, why, acts) => `<div class="need"><b>${what}</b>${why ? `<p>${why}</p>` : ""}${acts ? `<div class="acts">${acts}</div>` : ""}</div>`;

function needs(c) {
  const out = [], w = c.latest, away = d => ago(d) >= 21;
  if (!c.paid_through) out.push([0, need("First payment is not in", "", btn("paid", "Mark it paid", "", 1))]);
  else if (ago(c.paid_through) > 0) {
    const late = ago(c.paid_through);
    out.push([0, need(`Payment is ${late} day${late > 1 ? "s" : ""} late`, `It was due ${day(c.paid_through)}. The site comes down only if you say so, 7 days after a written reminder.`, btn("paid", "Mark it paid", "", 1) + btn("remind", "Copy a reminder"))]);
  }
  if (w?.status === "waiting") out.push([1, need("A weekly update needs your OK", `Week ending ${day(w.week_end)}.`,
    `<a class="btn" href="./?draft=${w.id}" target="_blank" rel="noopener">Look at it</a>` + btn("ok", "It's good, put it up", `data-week="${w.id}"`) + btn("back", "Send it back", `data-week="${w.id}"`))]);
  for (const h of ["waiting", "live", "checking"].includes(w?.status) ? w.held : []) out.push([1, need("A number was held back", esc(h.why), h.swing ? btn("clear", "It's right, use it", `data-key="${esc(h.key)}"`) : "")]);
  for (const s of c.stuck) out.push([1, need(esc(s.what), esc(s.why), btn("go_ahead", "Go ahead", `data-kind="${s.kind}" data-id="${s.id}"`) + btn("drop", "Don't do it", `data-kind="${s.kind}" data-id="${s.id}"`))]);
  if (weekEnd() > c.started && (c.live_week || "") < weekEnd() && w?.status !== "waiting" && [6, 0, 1, 2, 3, 4].includes(today.getDay()))
    out.push([2, need("This week's update is not up", `It should show the week ending ${day(weekEnd())}.`)]);
  if (away(c.last_job || c.started)) out.push([3, need(c.last_job ? `No job photos for ${ago(c.last_job)} days` : "No job photos yet", "", btn("photos", "Copy a message asking for some"))]);
  if (away(c.last_opened || c.started)) out.push([3, need(c.last_opened ? `Hasn't opened the page for ${ago(c.last_opened)} days` : "Has never opened the page", "", btn("link", "Copy their link"))]);
  return out.sort((a, b) => a[0] - b[0]);
}

function show() {
  const on = list.filter(c => c.active), rows = on.map(c => [c, needs(c)]);
  rows.sort((a, b) => (a[1][0]?.[0] ?? 9) - (b[1][0]?.[0] ?? 9) || a[0].name.localeCompare(b[0].name));
  const n = rows.filter(r => r[1].length).length;
  $("top").innerHTML = `<h1>${!on.length ? "No clients yet" : n ? `${n} of ${on.length} need${n === 1 ? "s" : ""} you` : "Nobody needs you"}</h1>
    ${on.length ? `<p class="s" style="margin-top:10px">${on.length} client${on.length > 1 ? "s" : ""}, ${money(on.reduce((a, c) => a + Number(c.plan), 0))} a month.</p>` : ""}`;
  $("all").innerHTML = rows.map(([c, ns]) => `<div class="c" data-c="${c.id}"><h2>${esc(c.name)}</h2>
    <p>${c.paid_through ? `Paid through ${day(c.paid_through)}` : `Started ${day(c.started)}`}. ${c.live_week ? `Last update: week ending ${shortDay(c.live_week)}` : "No update up yet"}.</p>
    <p>Photos: ${c.last_job ? shortDay(c.last_job) : "none yet"}. Opened the page: ${c.last_opened ? shortDay(c.last_opened) : "never"}.</p>
    ${ns.map(x => x[1]).join("")}
    <div class="acts"><a class="link" href="./?k=${c.token}&quiet" target="_blank" rel="noopener">See their page</a>${btn("link", "Copy their link")}${ns.some(x => x[1].includes('data-act="paid"')) ? "" : btn("paid", "Mark paid")}${btn("edit", "Change details")}${btn("new_link", "New link")}${btn("off", "Turn off")}</div></div>`).join("")
    + list.filter(c => !c.active).map(c => `<div class="c" data-c="${c.id}"><h2>${esc(c.name)}</h2><p>Turned off. Their page does not open.</p><div class="acts">${btn("on", "Turn back on")}</div></div>`).join("");
}

const say = (t, bad) => { $("say").textContent = t; $("say").classList.toggle("bad", !!bad); };
async function load() { list = await call("list"); show(); }
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); say(done); } catch { prompt("Copy this:", text); }
}
const pageLink = c => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}?k=${c.token}`;

const steps = {
  link: c => copy(pageLink(c), `Copied ${c.name}'s link.`),
  remind: c => copy(`The ${money(c.plan)} for this month hasn't come in yet, it was due ${day(c.paid_through)}. Can you send it over when you get a minute?`, "Reminder copied. Nothing was sent."),
  photos: c => copy(`Got any photos from your last job? You can send them right here and I'll get them on your Google: ${pageLink(c)}`, "Message copied. Nothing was sent."),
  async paid(c) {
    const through = nextMonth(c.paid_through || c.started), got = prompt(`How much came in from ${c.name}? This marks them paid through ${day(through)}.`, c.plan);
    if (got === null) return;
    const amount = Number(got.replace(/[$,\s]/g, ""));
    if (!(amount > 0)) throw new Error("That was not a number. Nothing was marked.");
    if (amount < c.plan) throw new Error(`${money(amount)} is less than their ${money(c.plan)}. Nothing was marked.`);
    await call("paid", { client: c.id, amount, through });
    return `${c.name} is paid through ${day(through)}.`;
  },
  async ok(c, d) { await call("ok", { week: +d.week }); return "It's on their page."; },
  async back(c, d) {
    const note = prompt("What should be fixed?");
    if (!note) return;
    await call("send_back", { week: +d.week, note });
    return "Sent back to the agent.";
  },
  async clear(c, d) { await call("clear", { client: c.id, key: d.key }); return "Okay. The number goes in the next time the agent runs."; },
  async go_ahead(c, d) { await call("go_ahead", { client: c.id, kind: d.kind, id: d.id }); return "The agent will do it on the next run."; },
  async drop(c, d) { await call("drop", { client: c.id, kind: d.kind, id: d.id }); return "Taken off the list."; },
  async new_link(c) {
    if (!confirm(`Give ${c.name} a new link? The old one stops working right away.`)) return;
    await call("new_link", { client: c.id });
    return "New link made. Copy it and send it to them.";
  },
  async off(c) {
    if (!confirm(`Turn ${c.name} off? Their report page stops opening. Their website is not touched.`)) return;
    await call("switch", { client: c.id, on: false });
    return `${c.name} is off.`;
  },
  async on(c) { await call("switch", { client: c.id, on: true }); return `${c.name} is back on.`; },
  edit(c) { fillForm({ ...c.info, name: c.name, paid_through: c.paid_through }, c); },
};

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const c = list.find(x => x.id === b.closest("[data-c]").dataset.c);
  b.disabled = true;
  try { const done = await steps[b.dataset.act](c, b.dataset); if (done) { await load(); say(done); $("say").scrollIntoView({ block: "center" }); } }
  catch (x) { say(x.message, true); $("say").scrollIntoView({ block: "center" }); }
  finally { b.disabled = false; }
});

function fillForm(v, c = null) {
  const f = $("add");
  editing = c;
  f.reset();
  for (const k of ["name", "google_name", "google_id", "town", "review_link", "paid_through"]) f[k].value = v[k] || "";
  f.terms.value = (v.terms || []).join(", ");
  f.directions.checked = !!v.metrics?.includes("directions");
  f.has_site.checked = !!v.has_site;
  f.hidden = false; $("add-open").hidden = true; f.name.focus();
}
$("add-open").addEventListener("click", () => fillForm({}));
$("add-shut").addEventListener("click", () => { $("add").hidden = true; $("add-open").hidden = false; });
$("add").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), terms = f.terms.value.split(",").map(t => t.trim()).filter(Boolean);
  if (terms.length !== 3) return say("Three searches are needed, with commas between them.", true);
  const old = editing?.info || {};
  const info = { ...old, google_name: f.google_name.value.trim(), google_id: f.google_id.value.trim(), town: f.town.value.trim(), terms,
    metrics: f.directions.checked ? ["calls", "directions"] : ["calls"], has_site: f.has_site.checked, review_link: f.review_link.value.trim() || null,
    counting_since: f.has_site.checked ? old.has_site ? old.counting_since : iso(new Date(+today + DAY)) : null };
  try {
    let done;
    if (editing) { await call("edit", { client: editing.id, name, info, paid_through: f.paid_through.value || null }); done = "Saved."; }
    else {
      const r = await call("add", { slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), name, info, paid_through: f.paid_through.value || null });
      done = `${name} is in. Key for the counter on their website: ${r.site_key}`;
    }
    f.hidden = true; $("add-open").hidden = false;
    await load(); say(done); $("say").scrollIntoView({ block: "center" });
  } catch (x) { say(x.message, true); $("say").scrollIntoView({ block: "center" }); }
});

async function open() {
  who = await session();
  $("in").hidden = !!who; $("add-open").hidden = !who;
  if (!who) return;
  await load();
  // An agent can fill the form ahead of time. Josiah still checks it and taps Save.
  const m = location.hash.match(/^#add=(.+)$/);
  if (m) { fillForm(JSON.parse(decodeURIComponent(m[1]))); history.replaceState(null, "", location.pathname); say("The agent filled this in. Check it, then tap Save."); }
}
$("in").addEventListener("submit", async e => {
  e.preventDefault();
  try { await signIn(e.target.email.value, e.target.pass.value); say(""); await open(); } catch (x) { say(x.message, true); }
});
try { await open(); } catch (e) { say(e.message, true); }
