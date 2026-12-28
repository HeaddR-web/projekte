{
  const $ = (id) => document.getElementById(id);
  const text = (art, inhalt, klasse) => { const e = document.createElement(art); e.textContent = inhalt; if (klasse) e.className = klasse; return e; };

  /* KI-Prüfung: vorgangBilden kommt unverändert aus dem n8n-Projekt (regeln.js) */
  const a = (wert, fundstelle = null) => ({ wert, fundstelle });
  const FAELLE = [
    { name: 'Fläche erfunden', nachricht: 'Hallo, bitte das Treppenhaus in Kösching streichen, normales Mehrfamilienhaus.',
      ki: { leistung: a('Innenanstrich', 'Treppenhaus in Kösching streichen'), flaeche_qm: a(120, 'normales Mehrfamilienhaus'), ort: a('Kösching', 'in Kösching'), termin: a(null) } },
    { name: 'Ort erfunden', nachricht: 'Bitte 80 qm Raufaser tapezieren, Altbau, dritter Stock ohne Aufzug.',
      ki: { leistung: a('Tapezieren', 'Raufaser tapezieren'), flaeche_qm: a(80, '80 qm'), ort: a('Ingolstadt', 'in Ingolstadt'), termin: a(null) } },
    { name: 'Alles richtig', nachricht: 'Guten Tag, wir möchten unser Wohnzimmer streichen lassen, zusammen 62,5 m² Wandfläche. Die Wohnung ist in Gaimersheim. Am liebsten im März.',
      ki: { leistung: a('Innenanstrich', 'Wohnzimmer streichen'), flaeche_qm: a(62.5, '62,5 m²'), ort: a('Gaimersheim', 'in Gaimersheim'), termin: a('März', 'im März') } },
  ];
  const FELDER = [['leistung', 'Arbeit', (w) => w], ['flaeche_qm', 'Fläche', (w) => `${w.toLocaleString('de-DE')} m²`], ['ort', 'Ort', (w) => w]];
  const FAZIT = { Bereit: 'Alle Angaben stehen im Text. Das Büro kann ein Angebot schreiben.', 'Rückfrage': 'Entwurf für die Rückfrage, das Büro schickt ihn ab:', Anrufen: 'Wasser oder Schimmel erwähnt. Hier soll gleich jemand anrufen.' };
  let fall;
  function pruefen() {
    const nachricht = $('nachricht').value;
    const daten = { 'Eingabe prüfen': { name: 'Anna Probe', email: 'anna@kunde.example', telefon: '', nachricht, anrufen: /wasserschaden|wasserfleck|schimmel|rohrbruch/i.test(nachricht) }, Fingerabdruck: { fingerabdruck: '0'.repeat(64) } };
    const e = vorgangBilden((k) => ({ first: () => ({ json: daten[k] }) }), { first: () => ({ json: { message: { content: JSON.stringify(fall.ki) } } }) })[0].json;
    const ruft = e.status === 'Anrufen';
    $('angaben').replaceChildren(...FELDER.map(([feld, titel, zeigen]) => {
      const ok = e[feld] !== null, tr = document.createElement('tr');
      tr.append(text('td', titel), text('td', zeigen(fall.ki[feld].wert)), text('td', ruft ? 'nicht geprüft' : ok ? 'steht im Text' : 'steht nicht im Text', ruft || ok ? '' : 'fehlt'));
      return tr;
    }));
    $('fazit').textContent = FAZIT[e.status] || 'Zu wenig Angaben. Das sieht sich jemand im Büro an.';
    $('entwurf').textContent = e.entwurf;
  }
  function waehlen(f) {
    fall = f; $('nachricht').value = f.nachricht;
    [...$('faelle').children].forEach((k, i) => { k.setAttribute('aria-pressed', FAELLE[i] === f); k.className = FAELLE[i] === f ? 'haupt' : ''; });
    pruefen();
  }
  $('faelle').append(...FAELLE.map((f) => { const k = text('button', f.name); k.type = 'button'; k.onclick = () => waehlen(f); return k; }));
  $('nachricht').oninput = pruefen;
  waehlen(FAELLE[0]);

  /* Klebezettel: das echte Skript, geladen beim ersten Griff oder wenn schon Zettel kleben */
  let geladen;
  const layer = () => geladen ??= new Promise((gut, schlecht) => {
    const s = document.createElement('script');
    s.src = 'klebezettel.js'; s.dataset.projekt = 'schauseite'; s.onload = gut; s.onerror = schlecht;
    document.body.append(s);
  });
  $('nehmen').onclick = async () => {
    await layer();
    const k = document.getElementById('klebezettel').shadowRoot.querySelector('[data-tun="modus"]');
    if (k.getAttribute('aria-pressed') !== 'true') k.click();
  };
  try { if ((localStorage.getItem('klebezettel:schauseite') || '[]') !== '[]') layer(); } catch { /* Speicher gesperrt */ }
}
