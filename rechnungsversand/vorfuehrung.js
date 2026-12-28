// Ersetzt den lokalen Dienst des Programms: beantwortet dessen Anfragen aus der Aufnahme.
// Die Oberfläche (index.html) ist unverändert die aus rechnungs-versand.
(function () {
  const A = window.AUFNAHME, S = structuredClone(A.stand), vorschau = structuredClone(A.vorschau);
  let uhr = null;
  const jetzt = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
  const nein = (text) => { throw new Error(text); };

  function kundeAnlegen({ zeile, kunde }) {
    if (zeile || kunde.nr !== '399') nein('In der Vorführung lässt sich nur der neue Kunde anlegen.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kunde.mail)) nein('Bitte eine gültige E-Mail-Adresse eintragen, zum Beispiel auto@neubeginn.example');
    S.kunden = structuredClone(A.neu.kunden);
    Object.assign(S.kunden.liste.find((k) => k.nr === '399'), { mail: kunde.mail, anrede: kunde.anrede });
    const r = structuredClone(A.neu.rechnung), v = structuredClone(A.neu.vorschau);
    const anrede = kunde.anrede || r.anrede;
    v.text = v.text.replace(r.anrede, anrede); v.standard.text = v.standard.text.replace(r.anrede, anrede);
    r.mails = v.an = [kunde.mail]; r.anrede = anrede;
    S.rechnungen = S.rechnungen.map((x) => (x.id === r.id ? r : x)); vorschau[r.id] = v;
  }

  function senden({ ids, passwort, test }) {
    if (!passwort) nein('Bitte ein Passwort eintippen, in der Vorführung geht jedes.');
    if (S.lauf.aktiv) nein('Es läuft schon ein Versand.');
    const liste = S.rechnungen.filter((r) => ids.includes(r.id));
    S.lauf = { aktiv: true, test, gesamt: liste.length, erledigt: 0, ergebnisse: [], fehler: '', ende: '', pause_bis: 0 };
    uhr = setInterval(() => {
      const r = liste[S.lauf.erledigt];
      const e = test ? { datei: r.datei, status: 'gesendet', meldung: '', empfaenger: S.einstellungen.adresse, mit_erechnung: true }
        : structuredClone(A.ergebnisse[r.datei] || { datei: r.datei, status: 'gesendet', meldung: '', mit_erechnung: true });
      if (!test) e.empfaenger = r.mails.join(', ');
      S.lauf.ergebnisse.push(e); S.lauf.erledigt++;
      if (!test) {
        const zeit = jetzt();
        r.status = (A.nachher[r.id].protokoll || {}).status ? A.nachher[r.id].status : 'gesendet';
        r.protokoll = { zeit, status: e.status, meldung: e.meldung, empfaenger: e.empfaenger };
        r.fehler = A.nachher[r.id].protokoll ? A.nachher[r.id].fehler : [];
        S.verlauf.unshift({ id: r.id, zeit, status: e.status, rechnungsnummer: r.rechnungsnummer.replace(/^0+/, ''), datum: r.datum, kundennummer: r.kundennummer, kundenname: r.kundenname, empfaenger: e.empfaenger, betrag: r.betrag, datei: r.datei, meldung: e.meldung });
      }
      if (S.lauf.erledigt === S.lauf.gesamt) { S.lauf.aktiv = false; S.lauf.ende = jetzt(); clearInterval(uhr); }
    }, 900);
  }

  const WEGE = {
    '/api/stand': () => S,
    '/api/vorschau': ({ id }) => vorschau[id],
    '/api/senden': (d) => { senden(d); return { ok: true }; },
    '/api/kunde': (d) => { kundeAnlegen(d); return { ok: true }; },
    '/api/einlesen': () => ({ ok: true }),
  };
  window.fetch = async (weg, opt = {}) => {
    const antwort = (status, j) => new Response(JSON.stringify(j), { status, headers: { 'Content-Type': 'application/json' } });
    await new Promise((r) => setTimeout(r, 120));
    try {
      const w = WEGE[String(weg)] || (() => nein('Das ist in der Vorführung abgeschaltet.'));
      return antwort(200, w(typeof opt.body === 'string' ? JSON.parse(opt.body) : {}));
    } catch (e) { return antwort(400, { fehler: e.message }); }
  };
})();
