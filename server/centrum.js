"use strict";
// Przekazuje zgłoszenia ze strony do aplikacji trenera (Centrum → Zgłoszenia), ten sam serwer.
// Panel strony zostaje bez zmian i ma pierwszeństwo: gdy aplikacja milczy, próbujemy co 10 minut.

const DAY = 24 * 3600 * 1000;
const OLD = 90 * DAY;

class Centrum {
  constructor(store, env) {
    this.store = store;
    this.url = env.CENTRUM_URL === undefined ? "https://trener.danielstaszak.pl" : env.CENTRUM_URL;
    this.origin = env.CENTRUM_ORIGIN || "https://danielstaszak.pl";
    this.busy = null;
  }

  waiting() {
    return this.store.list().reverse().filter((s) => !s.centrum && ["new", "progress"].includes(s.status) && Date.now() - Date.parse(s.createdAt) < OLD);
  }

  async send(s) {
    const r = await fetch(this.url + "/api/leads", {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", Origin: this.origin },
      body: JSON.stringify({
        name: s.name.slice(0, 60), email: s.email, phone: s.phone.replace(/^\(/, ""), goal: s.formTitle,
        message: s.answers.map((a) => a.label + ": " + a.value).join("\n").slice(0, 2000),
        source: s.ad ? "reklama (strona)" : "strona",
        asked: true, // osoba sama poprosiła o kontakt w formularzu na stronie
      }),
    });
    // 400 = aplikacja nie przyjmie tego nigdy; reszta (limit, przerwa) może się udać później
    if (!r.ok && r.status !== 400) throw new Error("HTTP " + r.status);
    await this.store.update(s.id, (x) => { x.centrum = r.ok ? "ok" : "odrzucone"; });
  }

  flush() {
    if (!this.url) return Promise.resolve();
    this.busy = this.busy || (async () => {
      for (const s of this.waiting()) await this.send(s);
    })().catch((err) => console.error("[centrum]", err.message)).finally(() => { this.busy = null; });
    return this.busy;
  }

  start() {
    setTimeout(() => this.flush(), 5000).unref();
    setInterval(() => this.flush(), 10 * 60 * 1000).unref();
  }
}

module.exports = { Centrum };
