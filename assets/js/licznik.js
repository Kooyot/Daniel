/* Licznik wejść i kliknięć. Wysyła do Centrum tylko: która strona, co kliknięto i skąd ktoś przyszedł
   (np. „instagram”). Bez ciasteczek, bez zapisu na urządzeniu i bez niczego, co pozwala rozpoznać osobę;
   na serwerze zostają same sumy z dnia. Ten sam plik jest w aplikacji (opengym-daniel/frontend/public). */
(function () {
  "use strict";
  var me = document.currentScript;
  var to = (me && me.getAttribute("data-to")) || "/licznik";
  if (!/^https?:$/.test(location.protocol)) return;

  // odświeżenie strony i „wstecz” to nie jest nowe wejście
  var nav = (window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {};
  var fresh = nav.type !== "reload" && nav.type !== "back_forward";
  var q = new URLSearchParams(location.search);
  var src = (q.get("z") || q.get("utm_source") || "").slice(0, 60);
  var from = (document.referrer || "").split("/")[2] || "";

  function send(what, name) {
    var body = JSON.stringify({ p: location.pathname, e: what, n: name || "", s: src, r: from });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(to, new Blob([body], { type: "application/json" }))) return;
      fetch(to, { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* licznik nigdy nie przeszkadza stronie */ }
  }

  // krok formularza liczy się raz na otwarcie strony
  var done = {};
  function step(what, name) { if (done[what + name]) return; done[what + name] = 1; send(what, name); }
  window.licznik = step;

  function nameOf(a) {
    var given = a.getAttribute("data-licznik"); if (given) return given;
    var href = a.getAttribute("href") || "";
    if (/^#./.test(href)) return href.slice(1);
    if (/^mailto:/i.test(href)) return "mail";
    if (/^(tel|sms):/i.test(href)) return "phone";
    if (!/^(https?:|\/|\.)/i.test(href) && a.tagName === "A" && !href) return null;
    if (a.tagName !== "A") return null;
    var u = a.hostname.replace(/^www\./, "");
    if (/(^|\.)ig\.me$/.test(u) || /instagram\.com$/.test(u) && /^\/direct/.test(a.pathname)) return "dm";
    var nets = { instagram: /(^|\.)instagram\.com$/, tiktok: /(^|\.)tiktok\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/, facebook: /(^|\.)(facebook\.com|fb\.me|fb\.com)$/, booksy: /(^|\.)booksy\.com$/ };
    for (var k in nets) if (nets[k].test(u)) return k;
    if (/#\/zgloszenie/.test(a.hash)) return "zgloszenie";
    if (u === location.hostname.replace(/^www\./, "")) return /^\/linki/.test(a.pathname) ? "linki" : /^\/poradniki/.test(a.pathname) ? "poradniki" : a.pathname === location.pathname ? null : "strona";
    return /danielstaszak\.pl$/.test(u) ? "strona" : "other";
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a, [data-licznik]");
    var name = a && nameOf(a);
    if (name) send("click", name);
  }, true);

  if (!fresh) return;
  send("view");
  // „został na stronie” = miał ją przed oczami co najmniej 15 sekund
  var sec = 0, t = setInterval(function () {
    if (document.visibilityState === "visible" && ++sec >= 15) { clearInterval(t); send("stay"); }
  }, 1000);
})();
