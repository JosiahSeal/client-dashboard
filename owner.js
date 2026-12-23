import { rpc, putPhoto, photoUrl, esc, money, day, shortDay, weekday, monthName, session } from "./api.js";

const $ = id => document.getElementById(id);
const ask = new URLSearchParams(location.search);
const token = window.EXAMPLE_PHOTOS ? "example" : ask.get("k"), draft = ask.get("draft");
let me, photos = [];

const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const gone = x => x === null || x === undefined;
const span = w => {
  const a = shortDay(w.start), b = shortDay(w.end);
  return `${a} to ${a.split(" ")[0] === b.split(" ")[0] ? b.split(" ")[1] : b}`;
};

function top() {
  const w = me.week?.numbers.week, pic = me.work.find(x => x.photos.length);
  const hero = pic ? `<div class="hero" style="background-image:url('${photoUrl(pic.photos[0])}')"><p class="live">${esc(pic.what)}</p><div>` : `<div class="hero plain"><div>`;
  if (!w) return `${hero}<p>${esc(me.name)}</p><div class="big"><span class="w">Your first report is on its way</span></div>
    <p class="s" style="margin-top:10px">Google needs a few days to count each week. Once your first full week is in, it shows here on a Friday.</p></div></div>`;
  const dir = "directions" in w, parts = dir ? [w.calls, w.directions] : [w.calls];
  const all = parts.some(gone) ? null : parts.reduce((a, b) => a + b), old = dir ? [w.calls_before, w.directions_before] : [w.calls_before];
  const before = old.some(gone) ? null : old.reduce((a, b) => a + b);
  const what = dir ? `${all === 1 ? "call or directions" : "calls and directions"}<br>from Google` : `${all === 1 ? "call" : "calls"}<br>from Google`;
  const cell = (n, t) => `<div><b${gone(n) ? ' class="no"' : ""}>${gone(n) ? "Not in yet" : n.toLocaleString("en-US")}</b>${t}</div>`;
  const cells = [];
  if (dir) cells.push(cell(w.calls, "tapped call on Google"), cell(w.directions, "asked Google for directions"));
  if ("quotes" in w) cells.push(cell(w.quotes, "quote requests from your website"));
  return `${hero}<p>${esc(me.name)}, week of ${span(w)}</p><div class="big">${gone(all)
      ? `<span class="w">Google's count is not in yet</span>`
      : `<span${all > 99 ? ' class="l"' : ""}>${all.toLocaleString("en-US")}</span><em>${what}</em>`}</div></div></div>
    <section style="padding-top:8px">${gone(all) || gone(before) ? "" : `<p class="s">The week before was ${before.toLocaleString("en-US")}.</p>`}
    ${cells.length ? `<div class="split">${cells.join("")}</div>` : ""}</section>`;
}

function ranks() {
  const rows = me.week.numbers.ranks, pct = n => (20 - n) / 19 * 100;
  if (!rows.length) return "";
  const first = rows.find(r => r.before_date);
  const weeks = first && Math.round((new Date(me.week.made) - new Date(first.before_date)) / 6048e5);
  const html = rows.map(r => {
    let say, dots = "";
    if (r.status !== "ok") say = "Not in yet";
    else {
      const was = "before" in r, now = r.now ? nth(r.now) : "Not in the top 20 yet";
      say = !was || (!r.now && !r.before) ? now : r.now === r.before ? `${now}, same as before` : `${now}, was ${r.before ? nth(r.before) : "not in the top 20"}`;
      if (r.now && r.before) { const a = pct(r.before), b = pct(r.now); dots += `<i class="${b < a ? "down" : ""}" style="left:${Math.min(a, b)}%;width:${Math.abs(a - b)}%"></i>`; }
      if (r.before) dots += `<s style="left:${pct(r.before)}%"></s>`;
      if (r.now) dots += `<u style="left:${pct(r.now)}%"></u>`;
    }
    return `<div class="r"><p><span>${esc(r.term)} in ${esc(r.town)}</span> <b>${say}</b></p><div class="tr" aria-hidden="true">${dots}</div></div>`;
  }).join("");
  return `<section><h2>Where you show up on Google</h2><p class="s">Your spot on Google Maps when someone searches these.</p>
    <div class="key"><span>This week</span>${first ? `<span>${weeks < 2 ? "Last check" : `About ${weeks} weeks ago`}</span>` : ""}</div>
    <div class="rank">${html}<div class="ends"><span>20th</span><span>1st</span></div></div>
    ${me.week.words?.rank ? `<p class="s" style="margin-top:12px">${esc(me.week.words.rank)}</p>` : ""}</section>`;
}

function months() {
  const m = me.week.numbers.month, names = { calls: "Tapped call", directions: "Asked for directions", quotes: "Asked for a quote" };
  const max = Math.max(1, ...Object.keys(names).flatMap(k => m[k] || []).map(Number));
  const bar = n => gone(n) ? "<div>Not in yet</div>" : `<div style="--w:${n / max * 72}%">${n.toLocaleString("en-US")}</div>`;
  const row = k => m[k] ? `<div class="b">${names[k]}${bar(m[k][0])}${bar(m[k][1])}</div>` : "";
  if (["calls", "directions", "quotes"].every(k => !m[k] || m[k].every(gone))) return "";
  const lastDay = new Date(+m.this.slice(0, 4), +m.this.slice(5), 0).getDate();
  return `<section><h2>${monthName(m.this)} against ${monthName(m.last)}</h2>
    <p class="s">${m.days >= lastDay ? "The full month against the one before." : `First ${m.days} days of each month, so it's a fair match.`}</p>
    <div class="key"><span>${monthName(m.this)}</span><span>${monthName(m.last)}</span></div>
    <div class="bars"><h3>From Google</h3>${row("calls")}${row("directions")}${m.quotes ? `<h3>From your website</h3>${row("quotes")}` : ""}</div></section>`;
}

function did() {
  const list = me.work.length ? `<section><h2>What we did lately</h2><ol>${me.work.map(x => `<li><time datetime="${x.day}">${weekday(x.day)}<br>${shortDay(x.day)}</time><div>${esc(x.what)}${x.small ? `<small>${esc(x.small)}</small>` : ""}${
    x.photos.length ? `<div class="ph">${x.photos.slice(0, 2).map(p => `<img src="${photoUrl(p)}" alt="" loading="lazy">`).join("")}</div>` : ""}</div></li>`).join("")}</ol></section>` : "";
  const r = me.week?.review;
  const rev = r || me.review_link ? `<section><h2>${r?.text ? "Your newest review" : "Your reviews"}</h2>${r?.text ? `<q>${esc(r.text)}</q>` : ""}
    ${r ? `<p class="s" style="margin-top:8px">${r.count} review${r.count === 1 ? "" : "s"} now.${gone(r.count_before) || !r.since ? "" : ` You had ${r.count_before} on ${day(r.since)}.`}</p>` : ""}
    ${me.review_link ? `<button class="btn o" id="share">Send a customer your review link</button><p class="say" id="share-say" role="status"></p>` : ""}</section>` : "";
  return list + rev;
}

function show() {
  $("top").innerHTML = top();
  $("numbers").innerHTML = me.week ? ranks() + months() : "";
  $("did").innerHTML = did();
  $("job-wait").textContent = me.jobs.length ? `We have ${me.jobs.slice(0, 3).join(", ")}${me.jobs.length > 3 ? ` and ${me.jobs.length - 3} more` : ""}. It goes up once we've checked the photos.` : "";
  const sum = me.wins.reduce((a, w) => a + Number(w.amount), 0), n = me.wins.length;
  $("won-sum").innerHTML = n ? `<div class="won"><b>${money(sum)}</b><span class="s">this month, from ${n} job${n > 1 ? "s" : ""} you marked</span></div>${me.plan ? `<p class="s">Your plan is ${money(me.plan)} a month.</p>` : ""}<button class="link" id="won-undo">Take the last one off</button>`
    : `<p class="s">Won a job from someone who found you on Google or your website? Add it, and you'll see what this brings in${me.plan ? ` next to your ${money(me.plan)}` : ""}.</p>`;
  $("next-h").textContent = me.week?.words?.next ? "Coming next week" : "Want something changed?";
  $("next-t").textContent = me.week?.words?.next || "";
  $("ask-wait").textContent = [me.asks.length ? `We're working on: ${me.asks.join("; ")}.` : "", me.minutes ? `${Math.min(60, me.minutes)} of your 60 minutes used this month.` : ""].filter(Boolean).join(" ");
  $("foot").innerHTML = `${me.paid_through ? `<b>Paid through ${day(me.paid_through)}.</b><br>` : ""}Google runs a few days behind, so each week is posted the Friday after it ends.`;
  if (me.example) $("foot").innerHTML = "<b>Want one for your business?</b><br>Message Josiah back and he will set it up.";
  document.title = me.example ? "Example of your weekly report" : `${me.name}: your weekly report`;
  $("rest").hidden = false;
}

const say = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle("bad", !!bad); };

async function act(form, sayId, step, done) {
  const b = form.querySelector(".btn"), label = b.textContent;
  b.disabled = true; say(sayId, "");
  try { await step(b); say(sayId, me.example ? "That's how it works. This is an example, so nothing was sent." : done); return true; }
  catch (e) { say(sayId, e.message, true); return false; }
  finally { b.disabled = false; b.textContent = label; }
}

// A new picture is drawn on the phone, so the location never leaves it.
async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try {
    im.src = url;
    await im.decode();
    const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error()), "image/jpeg", .88));
  } catch { throw new Error(`"${file.name}" did not open. Take it out and try again.`); }
  finally { URL.revokeObjectURL(url); }
}

$("files").addEventListener("change", e => {
  const all = [...e.target.files];
  photos = all.slice(0, 10);
  $("picked").textContent = photos.length ? `${photos.length} photo${photos.length > 1 ? "s" : ""} picked. Tap to change` : "Add photos, up to 10";
  $("thumbs").replaceChildren(...photos.map(f => Object.assign(new Image(), { src: URL.createObjectURL(f), alt: "" })));
  say("job-say", all.length > 10 ? "Only the first 10 will be sent." : "");
});

$("job").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  if (!photos.length) return say("job-say", "Add at least one photo first.", true);
  if (!f.ok.checked) return say("job-say", "Tick the box so we know we may share them.", true);
  const ok = await act(f, "job-say", async b => {
    const small = [];
    for (const p of photos) { b.textContent = `Getting photo ${small.length + 1} ready`; small.push(await shrink(p)); }
    const id = await rpc("cd_owner", { token, act: "job_start", p: { job: f.job.value, town: f.town.value, photos: small.length, ok: true } });
    for (let i = 0; i < small.length; i++) { b.textContent = `Sending ${i + 1} of ${small.length}`; await putPhoto(`${id}/${i + 1}.jpg`, small[i]); }
    me = await rpc("cd_owner", { token, act: "job_done", p: { id } });
  }, "Got them. Thank you.");
  if (ok) { f.reset(); photos = []; $("thumbs").replaceChildren(); $("picked").textContent = "Add photos, up to 10"; show(); }
});

for (const k of ["won", "ask"]) $(k + "-open").addEventListener("click", () => {
  $(k + "-form").hidden = false; $(k + "-open").hidden = true; say(k + "-say", ""); $(k + "-form").elements[0].focus();
});
const shut = k => { $(k + "-form").reset(); $(k + "-form").hidden = true; $(k + "-open").hidden = false; };

$("won-form").addEventListener("submit", async e => {
  e.preventDefault();
  const amount = Number(e.target.amount.value.replace(/[$,\s]/g, ""));
  if (!(amount > 0 && amount < 1e6)) return say("won-say", "Type the amount as a number, like 2500.", true);
  if (await act(e.target, "won-say", async () => { me = await rpc("cd_owner", { token, act: "win", p: { amount } }); }, "Added. Nice work.")) { shut("won"); show(); }
});
$("ask-form").addEventListener("submit", async e => {
  e.preventDefault();
  if (await act(e.target, "ask-say", async () => { me = await rpc("cd_owner", { token, act: "ask", p: { text: e.target.text.value } }); }, "Got it. You'll see it on this page when it's done.")) { shut("ask"); show(); }
});
document.addEventListener("click", async e => {
  if (e.target.id === "won-undo") {
    try { me = await rpc("cd_owner", { token, act: "win_undo", p: { id: me.wins.at(-1).id } }); say("won-say", "Taken off."); show(); } catch (x) { say("won-say", x.message, true); }
  }
  if (e.target.id === "share" && me.example) return say("share-say", "On your own page, this opens a text with your review link in it.");
  if (e.target.id === "share") {
    const text = `Thanks for choosing ${me.name}. Would you leave us a review? ${me.review_link}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say("share-say", "Copied. Paste it in a text to your customer."); } }
    catch (x) { if (x.name !== "AbortError") say("share-say", me.review_link); }
  }
});

try {
  if (draft) {
    const s = await session();
    if (!s) location.href = "list.html";
    me = await rpc("cd_josiah", { act: "draft", p: { week: Number(draft) } }, s);
  } else me = token ? await rpc("cd_page", { token, quiet: ask.has("quiet") }) : null;
  if (me) {
    show();
    if (me.example) { $("flag").hidden = false; $("flag").textContent = "Example page. The business and numbers are made up."; }
    if (draft || ask.has("quiet")) {
      $("flag").hidden = false; $("flag").textContent = draft ? "Not sent yet. Only you can see this." : "You are looking at the client's page.";
      document.querySelectorAll("form .btn,#won-open,#ask-open,#files,#won-undo").forEach(b => { b.disabled = true; });
    }
  } else $("top").innerHTML = `<section><h2>This link is not in use</h2><p class="s">Message Josiah and he will send you a new one.</p></section>`;
} catch (e) {
  $("top").innerHTML = `<section><h2>Your report did not open</h2><p class="s">${esc(e.message)}</p><button class="btn o" onclick="location.reload()">Try again</button></section>`;
}
