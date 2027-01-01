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
    [...$('faelle').children].forEach((k, i) => { k.setAttribute('aria-pressed', FAELLE[i] === f); k.className = FAELLE[i] === f ? 'knopf' : 'knopf hell'; });
    pruefen();
  }
  $('faelle').append(...FAELLE.map((f) => { const k = text('button', f.name); k.type = 'button'; k.onclick = () => waehlen(f); return k; }));
  $('nachricht').oninput = pruefen;
  waehlen(FAELLE[0]);

  /* Die Anfrage läuft sichtbar durch den Ablauf, danach erscheint das Ergebnis */
  const NS = 'http://www.w3.org/2000/svg', plan = document.querySelector('#ablauf svg'), feld = document.querySelector('.lauf');
  const svg = (art, attr) => { const n = document.createElementNS(NS, art); for (const k in attr) n.setAttribute(k, attr[k]); plan.append(n); return n; };
  const PUNKTE = [[138, 290], [312, 290], [485, 290], [659, 290], [849, 207], [1023, 207], [1196, 207], [1370, 207], [1630, 290], [1839, 373], [2063, 290], [2324, 290], [2514, 290]];
  const linie = PUNKTE.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = PUNKTE[i - 1], m = (a + x) / 2; return `C${m} ${b} ${m} ${y} ${x} ${y}`; }).join('');
  const spur = svg('path', { class: 'spur', d: linie }), lang = spur.getTotalLength();
  const knoten = PUNKTE.map(([x, y]) => svg('rect', { class: 'knoten', x: x - 42, y: y - 42, width: 84, height: 84, rx: 12 }));
  const brief = svg('g', {}); brief.innerHTML = '<rect x="-20" y="-27" width="40" height="54" fill="#fff" stroke="#1d5c3a" stroke-width="5"/><path d="M-10 -12h20M-10 0h20M-10 12h12" stroke="#1d5c3a" stroke-width="4"/>';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lauf = 0;
  const TEXTE = ['Eine Anfrage kommt an.', 'Eine Anfrage kommt an.', 'Ist sie vollständig?', 'Ist sie vollständig?', 'War sie schon einmal da?', 'War sie schon einmal da?', 'War sie schon einmal da?', 'War sie schon einmal da?', 'Muss sofort jemand anrufen?', 'Die KI liest die Angaben heraus.', 'Das Programm prüft die KI.', 'Der Vorgang wird abgelegt.'];
  const stellen = (t) => {
    const p = spur.getPointAtLength(lang * t);
    spur.style.strokeDasharray = `${lang * t} ${lang}`; brief.setAttribute('transform', `translate(${p.x} ${p.y})`);
    knoten.forEach((k, i) => k.classList.toggle('an', p.x >= PUNKTE[i][0] - 6));
    const wo = PUNKTE.findLastIndex(([x]) => p.x >= x - 6); $('schritt').textContent = t === 1 ? 'Die KI sagt 120 m². In der Anfrage steht das nicht.' : TEXTE[wo];
    if (!still && feld.scrollWidth > feld.clientWidth) feld.scrollLeft = p.x / 2660 * feld.scrollWidth - feld.clientWidth / 2;
  };
  function durchlaufen() {
    const meiner = ++lauf, start = performance.now();
    (function schritt(jetzt) {
      if (meiner !== lauf) return;
      const t = Math.min(1, Math.max(0, (jetzt - start) / 3600)); stellen(t);
      if (t < 1) requestAnimationFrame(schritt);
    })(start);
  }
  stellen(still ? 1 : 0);
  if (!still) new IntersectionObserver(([x], o) => { if (x.isIntersecting) { o.disconnect(); durchlaufen(); } }, { threshold: .6 }).observe(feld);

  /* Fenster: Jeder Link auf #name öffnet das Fenster mit dieser id, auch von außen */
  const film = document.querySelector('video');
  for (const d of document.querySelectorAll('dialog')) {
    const zu = text('button', '×', 'knopf hell zu'); zu.type = 'button'; zu.setAttribute('aria-label', 'Schließen'); zu.onclick = () => d.close();
    d.prepend(zu);
    d.addEventListener('click', (e) => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); });
    d.addEventListener('close', () => { if (d.contains(film)) film.pause(); if (location.hash === '#' + d.id) history.replaceState(null, '', location.pathname + location.search); });
  }
  const oeffnen = (name) => {
    const d = document.getElementById(name);
    if (!(d instanceof HTMLDialogElement) || d.open) return false;
    document.querySelectorAll('dialog[open]').forEach((x) => x.close());
    d.showModal(); d.scrollTop = 0;
    if (d.contains(film) && !still) film.play().catch(() => {});
    return true;
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (a && !e.defaultPrevented && oeffnen(a.hash.slice(1))) e.preventDefault();
  });
  addEventListener('hashchange', () => oeffnen(location.hash.slice(1)));
  oeffnen(location.hash.slice(1));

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
