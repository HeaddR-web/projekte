/*
 * Klebezettel: Anmerkungen direkt auf einer Website.
 *
 *   <script src="klebezettel.js" data-projekt="kuerzel" defer></script>
 *
 * Alles bleibt im Browser (localStorage), nichts geht an einen Server.
 */
(function () {
  "use strict";

  const EIGEN = document.currentScript;
  const PROJEKT = (EIGEN && EIGEN.dataset.projekt) || "demo";
  const SCHLUESSEL = "klebezettel:" + PROJEKT;
  const SEITE = location.pathname;

  // Im privaten Modus oder in einem gesperrten Rahmen wirft localStorage. Dann gelten die
  // Zettel nur bis zum Neuladen, die Seite läuft trotzdem.
  const fluechtig = {};
  const Speicher = {
    lesen(k) { try { return localStorage.getItem(k); } catch (e) { return fluechtig[k] || null; } },
    schreiben(k, v) { fluechtig[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* siehe oben */ } }
  };

  let modus = "aus";        // "aus" oder "setzen"
  let notizen = [];
  let offen = null;         // gerade geöffnete Notiz-Id
  let verfasser = Speicher.lesen("klebezettel:name") || "";

  /* ---------------------------------------------------------------- Verankerung
   * Der schwierigste Teil. Gespeichert wird nicht "Pixel 840/312", das wäre nach der
   * nächsten Textänderung falsch, sondern eine Beschreibung der Stelle aus drei Teilen:
   * Weg zum Element, Versatz darin als Anteil, und eine Textprobe als Notanker.
   */

  function wahlBauen(el) {
    const teile = [];
    while (el && el.nodeType === 1 && el !== document.body) {
      if (el.id) { teile.unshift("#" + CSS.escape(el.id)); return teile.join(" > "); }
      let stueck = el.tagName.toLowerCase();
      const eltern = el.parentElement;
      if (eltern) {
        const gleiche = Array.prototype.filter.call(
          eltern.children, (k) => k.tagName === el.tagName);
        if (gleiche.length > 1) stueck += ":nth-of-type(" + (gleiche.indexOf(el) + 1) + ")";
      }
      teile.unshift(stueck);
      el = eltern;
    }
    return "body > " + teile.join(" > ");
  }

  const probeVon = (el) =>
    (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60);

  // Notanker: das TIEFSTE Element, dessen Text mit der Probe beginnt. Vorfahren stehen in
  // der Dokumentreihenfolge vor ihren Kindern, also gewinnt der letzte Treffer.
  function ueberProbe(probe) {
    if (!probe) return null;
    let treffer = null;
    document.querySelectorAll("body *").forEach((k) => {
      if (k.closest("#klebezettel")) return;
      if ((k.textContent || "").trim().replace(/\s+/g, " ").indexOf(probe) === 0) treffer = k;
    });
    return treffer;
  }

  /* Der Weg allein reicht nicht: Schiebt jemand einen Abschnitt davor, zeigt derselbe Weg auf
   * ein anderes Element. Deshalb muss auch der Text passen. Passt er nirgends mehr, wurde er
   * wohl geändert: Der Zettel bleibt am alten Platz, wird aber als unsicher markiert. */
  function stelleFinden(n) {
    let el = null;
    try { el = document.querySelector(n.wahl); } catch (e) { /* kaputter Weg, egal */ }
    if (el && el.closest("#klebezettel")) el = null;
    if (el && probeVon(el) === n.probe) return { el: el };
    const wieder = ueberProbe(n.probe);
    if (wieder) { n.wahl = wahlBauen(wieder); return { el: wieder, geheilt: true }; }
    if (el) return { el: el, unsicher: true };
    return null;                       // verwaist, geht NICHT verloren, kommt in die Liste
  }

  /* ---------------------------------------------------------------- Oberfläche */

  const wirt = document.createElement("div");
  wirt.id = "klebezettel";
  const schatten = wirt.attachShadow({ mode: "open" });
  document.body.appendChild(wirt);

  schatten.innerHTML = `
<style>
  :host{ all:initial; position:absolute; top:0; left:0; width:0; height:0; z-index:2147483000; }
  *{ box-sizing:border-box; margin:0; padding:0;
     font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }

  /* Das Werkzeug darf dem Entwurf nicht die Schau stehlen. Deshalb Tinte und Messing
     statt einer Signalfarbe: das steht auf jeder Kundenseite, ohne mit deren Marke zu
     konkurrieren, egal ob die Seite hell oder dunkel ist. */
  .stifte{ position:absolute; top:0; left:0; pointer-events:none; }

  .stift{
    position:absolute; pointer-events:auto; transform:translate(-50%,-50%);
    width:28px; height:28px; border-radius:50% 50% 50% 3px;
    background:#17191F; color:#fff; border:2px solid #fff;
    box-shadow:0 3px 10px rgba(0,0,0,.4);
    font-size:12.5px; font-weight:700; line-height:1;
    display:flex; align-items:center; justify-content:center; cursor:pointer;
    transition:transform .12s ease;
  }
  .stift:hover{ transform:translate(-50%,-50%) scale(1.12); }
  .stift:focus-visible{ outline:3px solid #8A6A2F; outline-offset:2px; box-shadow:0 0 0 2px #fff; }
  .stift.unsicher{ border-style:dashed; background:#9C4335; }
  .stift.erledigt{ background:#7B7E86; opacity:.5; }

  .leiste{
    position:fixed; right:18px; bottom:18px; display:flex; gap:8px; align-items:center;
    pointer-events:auto;
  }
  button{
    font-size:13px; font-weight:600; padding:9px 14px; border-radius:7px; cursor:pointer;
    border:1px solid rgba(255,255,255,.16); background:#17191F; color:#F2F0EA;
    box-shadow:0 4px 16px rgba(0,0,0,.28);
    transition:background-color .14s ease, transform .07s ease;
  }
  button:hover{ background:#24272F; }
  button:active{ transform:translateY(1px) scale(.985); }
  button:focus-visible{ outline:2px solid #8A6A2F; outline-offset:2px; box-shadow:0 0 0 2px #fff; }
  button.an{ background:#9C7A3F; border-color:#9C7A3F; color:#14161A; }
  button.leise{ background:#F2F0EA; color:#17191F; border-color:rgba(0,0,0,.14); }
  button.leise:hover{ background:#fff; }
  .zahl{
    min-width:20px; height:20px; padding:0 6px; border-radius:10px; background:#9C7A3F;
    color:#14161A; font-size:11.5px; font-weight:700;
    display:inline-flex; align-items:center; justify-content:center; margin-left:6px;
  }

  .kreuz{ position:fixed; inset:0; cursor:crosshair; pointer-events:none; display:none; }
  .kreuz.an{ display:block; }

  .blase, .tafel{
    background:#fff; color:#17191F; border:1px solid rgba(0,0,0,.12); border-radius:10px;
    box-shadow:0 14px 44px rgba(0,0,0,.3); pointer-events:auto;
  }
  .blase{ position:absolute; width:300px; padding:12px; }
  .blase h3{ font-size:12px; font-weight:700; letter-spacing:.04em; text-transform:uppercase;
             color:#6C6E76; margin-bottom:8px; }
  .zeile{ padding:8px 0; border-top:1px solid rgba(0,0,0,.08); font-size:13.5px; line-height:1.5; }
  .zeile:first-of-type{ border-top:0; }
  .wer{ font-weight:700; font-size:12px; }
  .wann{ color:#8A8C93; font-weight:400; font-size:11.5px; margin-left:6px; }
  input, textarea{
    width:100%; font-size:13.5px; padding:8px 9px; margin-top:8px;
    border:1px solid rgba(0,0,0,.18); border-radius:6px; background:#FBFAF7; color:#17191F;
  }
  textarea{ min-height:74px; resize:vertical; }
  input:focus, textarea:focus{ outline:2px solid #9C7A3F; outline-offset:1px; border-color:#9C7A3F; }
  .knopfreihe{ display:flex; gap:7px; margin-top:9px; align-items:center; }
  .knopfreihe .weg{ margin-left:auto; }

  .tafel{
    position:fixed; right:18px; bottom:70px; width:320px; max-height:62vh;
    display:none; flex-direction:column; overflow:hidden;
  }
  .tafel.an{ display:flex; }
  .tafel header{ padding:12px 14px; border-bottom:1px solid rgba(0,0,0,.1);
                 font-size:13px; font-weight:700; }
  .tafel .rolle{ overflow:auto; padding:4px 14px 12px; }
  .posten{ padding:10px 0; border-bottom:1px solid rgba(0,0,0,.07); cursor:pointer; font-size:13px; }
  .posten:hover{ color:#9C7A3F; }
  .posten .kopf{ display:flex; gap:8px; align-items:baseline; }
  .posten .nr{ font-weight:700; font-variant-numeric:tabular-nums; }
  .gruppe{ font-size:11px; font-weight:700; letter-spacing:.05em; text-transform:uppercase;
           color:#9C4335; padding:12px 0 2px; }
  .fuss{ padding:9px 14px; border-top:1px solid rgba(0,0,0,.1); font-size:11.5px; color:#8A8C93; }

  @media (prefers-reduced-motion:reduce){ *{ transition:none !important; } }
</style>
<div class="kreuz"></div>
<div class="stifte"></div>
<div class="tafel">
  <header>Anmerkungen</header>
  <div class="rolle"></div>
  <div class="fuss">Alles liegt nur in diesem Browser.</div>
</div>
<div class="leiste">
  <button class="leise" data-tun="tafel">Liste<span class="zahl">0</span></button>
  <button data-tun="modus">Anmerkung schreiben</button>
</div>`;

  const $ = (w) => schatten.querySelector(w);
  const stifte = $(".stifte"), tafel = $(".tafel"), rolle = $(".rolle"), kreuz = $(".kreuz");
  const knopfModus = schatten.querySelector('[data-tun="modus"]');
  const knopfTafel = schatten.querySelector('[data-tun="tafel"]');

  /* ---------------------------------------------------------------- Zeichnen */

  function datum(zeit) {
    const d = new Date(zeit);
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) +
           ", " + d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  }

  const sicher = (t) => { const d = document.createElement("div"); d.textContent = t; return d.innerHTML; };

  let gezeichnet = [];        // was zuletzt wo hing, Grundlage für die Wache weiter unten

  function zeichnen() {
    // Neu gezeichnet wird auch, während jemand schreibt. Der Entwurf und eine angefangene
    // Antwort müssen das überleben.
    const angefangen = stifte.querySelector(".blase:not(.entwurf) textarea");
    const antwort = angefangen ? { id: angefangen.dataset.id, text: angefangen.value } : null;
    stifte.querySelectorAll(".stift, .blase:not(.entwurf)").forEach((k) => k.remove());
    const verwaist = [];
    gezeichnet = [];
    let nr = 0;
    const geheilte = [];

    notizen.filter((n) => n.seite === SEITE).forEach((n) => {
      nr++;
      n.nr = nr;
      const fund = stelleFinden(n);
      if (!fund) { verwaist.push(n); return; }
      if (fund.geheilt) geheilte.push(n);
      const r = fund.el.getBoundingClientRect();
      const x = r.left + window.scrollX + n.vx * r.width;
      const y = r.top + window.scrollY + n.vy * r.height;
      gezeichnet.push({
        el: fund.el,
        rl: r.left + window.scrollX, rt: r.top + window.scrollY, rw: r.width, rh: r.height
      });

      const s = document.createElement("button");
      s.className = "stift" + (n.status === "erledigt" ? " erledigt" : "") +
        (fund.unsicher ? " unsicher" : "");
      s.style.left = x + "px";
      s.style.top = y + "px";
      s.textContent = nr;
      s.title = fund.unsicher ? "Der Text an dieser Stelle hat sich geändert" : n.beitraege[0].text;
      s.setAttribute("aria-label", "Anmerkung " + nr + " öffnen");
      s.onclick = (e) => { e.stopPropagation(); offen = (offen === n.id ? null : n.id); zeichnen(); };
      stifte.appendChild(s);

      if (offen === n.id) {
        const b = blaseBauen(n, x, y);
        stifte.appendChild(b);
        if (antwort && antwort.id === String(n.id) && antwort.text) {
          b.querySelector("textarea").value = antwort.text;
          b.querySelector("textarea").focus();
        }
      }
    });

    listeZeichnen(verwaist);
    const zahl = notizen.filter((n) => n.status !== "erledigt").length;
    knopfTafel.querySelector(".zahl").textContent = zahl;
    // Der Notanker hat gegriffen und die Wahl korrigiert. Das gehört festgehalten,
    // sonst muss beim nächsten Aufruf wieder die ganze Seite durchsucht werden.
    geheilte.forEach((n) => Lager.anker(n));
  }

  function blaseBauen(n, x, y) {
    const b = document.createElement("div");
    b.className = "blase";
    b.style.left = Math.max(8, Math.min(x + 22, document.documentElement.scrollWidth - 316)) + "px";
    b.style.top = (y + 18) + "px";
    b.innerHTML =
      "<h3>Anmerkung " + n.nr + "</h3>" +
      n.beitraege.map((p) =>
        '<div class="zeile"><span class="wer">' + sicher(p.wer) + "</span>" +
        '<span class="wann">' + datum(p.wann) + "</span><br>" + sicher(p.text) + "</div>").join("") +
      '<textarea placeholder="Antworten"></textarea>' +
      '<div class="knopfreihe">' +
        "<button data-tun=\"antwort\">Absenden</button>" +
        '<button class="leise" data-tun="erledigt">' +
          (n.status === "erledigt" ? "Wieder öffnen" : "Erledigt") + "</button>" +
        '<button class="leise weg" data-tun="zu">Schließen</button>' +
      "</div>";
    b.querySelector("textarea").dataset.id = n.id;
    b.onclick = (e) => e.stopPropagation();
    b.querySelector('[data-tun="zu"]').onclick = () => { offen = null; zeichnen(); };
    b.querySelector('[data-tun="erledigt"]').onclick = () => {
      const neu = n.status === "erledigt" ? "offen" : "erledigt";
      Lager.status(n, neu).then(() => { n.status = neu; zeichnen(); }).catch(meckern);
    };
    b.querySelector('[data-tun="antwort"]').onclick = () => {
      const feld = b.querySelector("textarea"), t = feld.value.trim();
      if (!t) return;
      feld.value = "";
      const wer = verfasser || "Studio";
      Lager.antwort(n, wer, t).then(() => {
        n.beitraege.push({ wer: wer, text: t, wann: new Date().toISOString() });
        zeichnen();
      }).catch(meckern);
    };
    return b;
  }

  function listeZeichnen(verwaist) {
    const meine = notizen.filter((n) => n.seite === SEITE);
    if (!meine.length) {
      rolle.innerHTML = '<div class="posten">Noch nichts angemerkt.</div>';
      return;
    }
    const zeile = (n) =>
      '<div class="posten" data-id="' + n.id + '"><div class="kopf">' +
      '<span class="nr">' + n.nr + "</span><span>" +
      sicher(n.beitraege[0].text.slice(0, 90)) + "</span></div></div>";

    const heil = meine.filter((n) => verwaist.indexOf(n) === -1);
    rolle.innerHTML = heil.map(zeile).join("") +
      (verwaist.length
        ? '<div class="gruppe">Stelle nicht mehr gefunden</div>' + verwaist.map(zeile).join("")
        : "");
    rolle.querySelectorAll(".posten[data-id]").forEach((p) => {
      p.onclick = () => {
        const n = notizen.find((k) => String(k.id) === p.dataset.id);
        offen = n.id; zeichnen();
        const s = Array.prototype.find.call(stifte.querySelectorAll(".stift"),
          (k) => k.textContent === String(n.nr));
        if (s) window.scrollTo({ top: parseFloat(s.style.top) - window.innerHeight / 2,
                                 behavior: "smooth" });
      };
    });
  }

  /* ---------------------------------------------------------------- Neu setzen */

  function entwurfOeffnen(el, klickX, klickY) {
    const r = el.getBoundingClientRect();
    const vx = r.width ? (klickX - r.left) / r.width : .5;
    const vy = r.height ? (klickY - r.top) / r.height : .5;
    const x = klickX + window.scrollX, y = klickY + window.scrollY;

    stifte.querySelectorAll(".blase").forEach((k) => k.remove());
    const b = document.createElement("div");
    b.className = "blase entwurf";
    b.style.left = Math.max(8, Math.min(x + 12, document.documentElement.scrollWidth - 316)) + "px";
    b.style.top = (y + 12) + "px";
    b.innerHTML = "<h3>Neue Anmerkung</h3>" +
      (verfasser ? "" : '<input placeholder="Ihr Name" autocomplete="name">') +
      '<textarea placeholder="Was passt hier nicht?"></textarea>' +
      '<div class="knopfreihe"><button data-tun="ok">Anheften</button>' +
      '<button class="leise weg" data-tun="ab">Abbrechen</button></div>';
    b.onclick = (e) => e.stopPropagation();
    b.querySelector('[data-tun="ab"]').onclick = () => { b.remove(); modusSetzen("aus"); };
    b.querySelector('[data-tun="ok"]').onclick = () => {
      const text = b.querySelector("textarea").value.trim();
      const feld = b.querySelector("input");
      if (feld && feld.value.trim()) {
        verfasser = feld.value.trim();
        Speicher.schreiben("klebezettel:name", verfasser);
      }
      if (!text) { b.querySelector("textarea").focus(); return; }
      const n = {
        seite: SEITE, wahl: wahlBauen(el), probe: probeVon(el),
        vx: vx, vy: vy, breite: window.innerWidth, status: "offen",
        beitraege: [{ wer: verfasser || "Gast", text: text, wann: new Date().toISOString() }]
      };
      const knopf = b.querySelector('[data-tun="ok"]');
      knopf.disabled = true; knopf.textContent = "Wird angeheftet";
      Lager.neu(n).then((id) => {
        n.id = id; notizen.push(n);
        b.remove(); modusSetzen("aus"); zeichnen();
        knopfModus.focus({ preventScroll: true });
      }).catch((e) => {
        knopf.disabled = false; knopf.textContent = "Anheften";
        meckern(e);
      });
    };
    stifte.appendChild(b);
    (b.querySelector("input") || b.querySelector("textarea")).focus();
  }

  function fangen(e) {
    if (modus !== "setzen") return;
    if (e.target && e.target.closest && e.target.closest("#klebezettel, [data-klebezettel-aus]")) return;
    e.preventDefault(); e.stopPropagation();
    const el = document.elementFromPoint(e.clientX, e.clientY) || document.body;
    entwurfOeffnen(el, e.clientX, e.clientY);
  }

  function modusSetzen(neu) {
    modus = neu;
    kreuz.classList.toggle("an", neu === "setzen");
    knopfModus.classList.toggle("an", neu === "setzen");
    knopfModus.textContent = neu === "setzen" ? "Abbrechen" : "Anmerkung schreiben";
    knopfModus.setAttribute("aria-pressed", String(neu === "setzen"));
  }

  knopfModus.onclick = () => modusSetzen(modus === "setzen" ? "aus" : "setzen");
  knopfTafel.onclick = () => tafel.classList.toggle("an");
  document.addEventListener("click", fangen, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (modus === "setzen") { stifte.querySelectorAll(".blase").forEach((k) => k.remove()); modusSetzen("aus"); }
    else if (offen !== null) { offen = null; zeichnen(); }
  });

  /* Punkte müssen mitwandern, wenn sich unter ihnen etwas bewegt: Fenster verkleinert,
   * Bild nachgeladen, Schrift getauscht, Akkordeon aufgeklappt.
   *
   * Die Ereignisse allein reichen dafür nicht. resize und ResizeObserver hängen am
   * Rendering-Takt, und der steht still, solange die Seite im Hintergrund liegt. Beim
   * Test in einem verborgenen Fenster ist deshalb keines von beiden gekommen. Also beides
   * zusammen: die Ereignisse als schnelle Reaktion, dazu ein langsamer Wecker, der auch
   * dann läuft, wenn nicht gezeichnet wird, und der beim Zurückkommen einmal nachsieht.
   *
   * Verglichen wird der Kasten des Ankers mit dem, aus dem der Punkt berechnet wurde. Nur
   * bei echter Abweichung wird neu gezeichnet, im Ruhezustand kostet das nichts. */
  let takt = null;
  const neuRechnen = () => { clearTimeout(takt); takt = setTimeout(zeichnen, 80); };

  function nachsehen() {
    if (!gezeichnet.length) return;
    const kaputt = gezeichnet.some((g) => {
      if (!g.el.isConnected) return true;
      const r = g.el.getBoundingClientRect();
      return Math.abs(r.left + window.scrollX - g.rl) > 1
          || Math.abs(r.top + window.scrollY - g.rt) > 1
          || Math.abs(r.width - g.rw) > 1
          || Math.abs(r.height - g.rh) > 1;
    });
    if (kaputt) zeichnen();
  }

  window.addEventListener("resize", neuRechnen);
  window.addEventListener("load", neuRechnen);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") neuRechnen();
  });
  if (window.ResizeObserver) new ResizeObserver(neuRechnen).observe(document.body);
  setInterval(nachsehen, 400);

  /* ---------------------------------------------------------------- Lager
   * Die einzige Stelle, die weiß, wo die Anmerkungen liegen.
   */

  function meckern(e) {
    console.error("Klebezettel: nicht gespeichert.", e);
  }

  const Lager = {
    alle() {
      try { return JSON.parse(Speicher.lesen(SCHLUESSEL) || "[]"); }
      catch (e) { return []; }
    },
    schreiben(l) { Speicher.schreiben(SCHLUESSEL, JSON.stringify(l)); },
    laden() { return Promise.resolve(this.alle()); },
    neu(n) {
      const l = this.alle();
      n.id = Date.now();
      l.push(n); this.schreiben(l);
      return Promise.resolve(n.id);
    },
    antwort(n, wer, text) {
      const l = this.alle(), t = l.find((k) => k.id === n.id);
      if (t) { t.beitraege.push({ wer: wer, text: text, wann: new Date().toISOString() }); this.schreiben(l); }
      return Promise.resolve();
    },
    status(n, status) {
      const l = this.alle(), t = l.find((k) => k.id === n.id);
      if (t) { t.status = status; this.schreiben(l); }
      return Promise.resolve();
    },
    anker(n) {
      const l = this.alle(), t = l.find((k) => k.id === n.id);
      if (t) { t.wahl = n.wahl; this.schreiben(l); }
      return Promise.resolve();
    }
  };

  Lager.laden().then((l) => { notizen = l; zeichnen(); }).catch((e) => {
    notizen = [];
    zeichnen();
    console.warn("Klebezettel: Anmerkungen nicht ladbar.", e);
  });
})();
