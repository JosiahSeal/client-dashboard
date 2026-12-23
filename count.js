// Goes on a client's website: <script src="https://…/count.js" data-key="SITE KEY" defer></script>
// Adds one to today's count when a quote request has really been sent. Nothing about the visitor is kept.
// The quote form runs this after it was sent:  document.dispatchEvent(new Event("jv:quote"))
(() => {
  const key = document.currentScript.dataset.key;
  const base = "https://uzxsvvfutxfpegrwzlkl.supabase.co", anon = "sb_publishable_SH21OYTAmsWeLUSMZ_lbww_78aJD0sH";
  let last = 0;
  document.addEventListener("jv:quote", () => {
    if (Date.now() - last < 60000) return;
    last = Date.now();
    fetch(base + "/rest/v1/rpc/cd_count", { method: "POST", keepalive: true, body: JSON.stringify({ site_key: key }),
      headers: { apikey: anon, "Content-Type": "application/json" } }).catch(() => {});
  });
})();
