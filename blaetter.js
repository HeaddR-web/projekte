// Kopf der Seite: Rechnungen legen sich zum Namen zusammen. Beim Scrollen fliegen sie in das Programm.
{
  const flaeche = document.getElementById('blaetter'), stift = flaeche.getContext('2d');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FARBE = '#1F4E79';
  let B, H, dpr, blaetter = [], zeit = 0, maus = null, sichtbar = true, letzte = 0, laeuft = false;
  // Scrollweg: 0 = Name steht, 1 = Programm steht
  const buehne = flaeche.closest('.buehne'), programm = document.querySelector('.programm'), vorspann = document.querySelector('.vorspann');
  let rollt = false, weg = 0, gemalt = -1, ziel = null;
  const klemme = (x) => Math.max(0, Math.min(1, x)), weich = (x) => x * x * (3 - 2 * x);
  function scrollen() {
    if (!rollt) return;
    weg = klemme(-buehne.getBoundingClientRect().top / ((buehne.offsetHeight - innerHeight) * .85));
    const hoch = weich(klemme((weg - .3) / .55));
    programm.style.transform = `translate(-50%,${(1 - hoch) * 110}svh)`;
    vorspann.style.opacity = klemme(1 - weg * 5); vorspann.style.visibility = weg > .2 ? 'hidden' : '';
    for (const e of programm.querySelectorAll('h2,p')) e.style.opacity = klemme((weg - .74) / .12);
    const f = programm.querySelector('iframe'); ziel = { x: programm.offsetLeft - programm.offsetWidth / 2, w: programm.offsetWidth, y: f.offsetTop + (1 - hoch) * innerHeight * 1.1 };
    anwerfen();
  }
  const zufall = (a, b) => a + Math.random() * (b - a);

  // Vorgezeichnete Blätter: Briefkopf, Anschrift, Posten, Summe. Jede Vorlage etwas anders.
  const vorlagen = Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement('canvas'); c.width = 120; c.height = 170;
    const p = c.getContext('2d');
    p.fillStyle = ['#fff', '#fbfaf6', '#f4f5f6', '#fff', '#f8f4ea', '#eef2f5'][i]; p.fillRect(0, 0, 120, 170);
    p.fillStyle = ['#c4372c', '#1f4e79', '#2d2d2d', '#3d7a4e', '#2d2d2d', '#b3641e'][i]; p.fillRect(i % 2 ? 78 : 12, 12, 30, 12);
    p.fillStyle = '#8b9299'; for (let k = 0; k < 3; k++) p.fillRect(12, 38 + k * 7, 38 - k * 6, 3);
    p.fillStyle = '#4d545b'; p.fillRect(12, 68, 52, 5);
    p.fillStyle = '#a9afb5'; for (let k = 0; k < 4 + i % 3; k++) { p.fillRect(12, 84 + k * 9, 58 - (k * 13 + i * 7) % 22, 3); p.fillRect(90, 84 + k * 9, 18, 3); }
    p.fillStyle = '#2d2d2d'; p.fillRect(70, 144, 38, 6);
    p.strokeStyle = 'rgba(0,0,0,.28)'; p.lineWidth = 3; p.strokeRect(0, 0, 120, 170);
    return c;
  });

  function ziele() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    B = flaeche.clientWidth; H = flaeche.clientHeight; flaeche.width = B * dpr; flaeche.height = H * dpr;
    if (buehne && !rollt) vorspann.style.marginTop = `${Math.max(120, H - vorspann.offsetHeight - 100)}px`;
    const unten = buehne ? vorspann.offsetHeight + 40 : 0;
    const probe = document.createElement('canvas'); probe.width = B; probe.height = H;
    const p = probe.getContext('2d', { willReadFrequently: true });
    const zeilen = flaeche.dataset.zeilen ? flaeche.dataset.zeilen.split('|') : B < 600 && H > B * 1.3 ? ['Kim-', 'Noah', 'Kämpf'] : ['Kim-Noah', 'Kämpf'];
    p.font = '700 100px Archivo';
    const breiteste = Math.max(...zeilen.map((z) => p.measureText(z).width));
    const gr = Math.min((B - Math.max(36, B * .1)) / breiteste * 100, (H - unten) * .84 / (zeilen.length * .95 + .1));
    p.font = `700 ${gr}px Archivo`; p.textAlign = 'center';
    const oben = (H - unten - gr * (zeilen.length * .95 + .1)) / 2;
    zeilen.forEach((z, i) => p.fillText(z, B / 2, oben + gr * (.8 + i * .95)));
    const schritt = Math.max(B < 600 ? 5.6 : 3.4, gr / 25), bild = p.getImageData(0, 0, B, H).data, liste = [];
    // Versetzte Reihen und etwas Streuung, damit die Ränder nicht nach Raster aussehen
    for (let y = schritt / 2, reihe = 0; y < H; y += schritt * .87, reihe++) for (let x = (reihe % 2) * schritt / 2; x < B; x += schritt) {
      const px = x + zufall(-.22, .22) * schritt, py = y + zufall(-.22, .22) * schritt;
      if (bild[((py | 0) * B + (px | 0)) * 4 + 3] > 130) liste.push([px, py]);
    }
    return { liste, schritt };
  }

  function anlegen() {
    const { liste, schritt } = ziele();
    blaetter = liste.map(([zx, zy]) => ({ zx, zy, g: schritt * 1.42, x: zufall(-.1, 1.1) * B, y: zufall(-.2, 1.2) * H, vx: 0, vy: 0,
      dreh: zufall(0, 6.3), kipp: zufall(0, 6.3), tempo: zufall(1.2, 3), tiefe: zufall(.4, 2.6), start: .1 + zx / B * .6 + zufall(0, .3),
      lage: 0, ab: zx / B * .25 + zufall(0, .3), zug: zufall(.05, .95), bogen: zufall(-1, 1), nah: Math.random() ** 3 * (B < 600 ? 5 : 7) + 1, schief: zufall(-.6, .6), v: vorlagen[Math.random() * 6 | 0] }));
    // Große Blätter vorn, die durchs Bild fliegen und unten hinausfallen
    const nah = Math.round(B / 95);
    for (let i = 0; i < nah; i++) blaetter.push({ gross: true, g: Math.min(H * .2, B * .15) * zufall(.6, 1), x: zufall(-.1, 1.1) * B, y: zufall(0, 1) * H, vx: zufall(-150, 150), vy: zufall(-120, 60),
      dreh: zufall(0, 6.3), kipp: zufall(0, 6.3), tempo: zufall(.8, 1.8), lage: 0, v: vorlagen[i % 6] });
    blaetter.sort((a, b) => !!a.gross - !!b.gross);
    zeit = 0;
    if (ruhig) { blaetter = blaetter.filter((b) => !b.gross); blaetter.forEach((b) => { b.x = b.zx; b.y = b.zy; b.lage = 1; }); malen(); } else anwerfen();
  }

  function rechnen(dt) {
    zeit += dt; let bewegt = false;
    for (const b of blaetter) {
      if (b.gross) {
        if (b.y > H + b.g * 1.5) continue;
        bewegt = true; b.vy += 420 * dt; b.vx += Math.sin(b.kipp) * 160 * dt;
      } else if (zeit > b.start) {
        b.vx += (b.zx - b.x) * 36 * dt; b.vy += (b.zy - b.y) * 36 * dt; const d = Math.exp(-7.8 * dt); b.vx *= d; b.vy *= d;
      } else {
        const w = Math.sin(b.y * .006 + zeit * 1.6) + Math.cos(b.x * .005 - zeit * 1.3);
        b.vx += (Math.cos(w * 2.2) * 430 - b.vx) * 2 * dt; b.vy += (Math.sin(w * 2.2) * 330 - b.vy) * 2 * dt;
      }
      if (maus) { const dx = b.x - maus.x, dy = b.y - maus.y, q = Math.hypot(dx, dy); if (q < maus.r) { const k = (1 - q / maus.r) * 5200 * dt / (q + 1); b.vx += dx * k; b.vy += dy * k; } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.dreh += b.tempo * dt; b.kipp += b.tempo * 1.4 * dt;
      if (!b.gross) {
        const ab = Math.hypot(b.zx - b.x, b.zy - b.y);
        b.lage += ((zeit > b.start ? Math.max(0, 1 - ab / 70) : 0) - b.lage) * Math.min(1, 9 * dt);
        if (b.lage < .995 || ab > .3) bewegt = true;
      }
    }
    const neu = weg !== gemalt; gemalt = weg;
    return bewegt || !!maus || neu;
  }

  function malen() {
    stift.setTransform(dpr, 0, 0, dpr, 0, 0); stift.fillStyle = FARBE; stift.fillRect(0, 0, B, H);
    for (const b of blaetter) {
      if (b.gross && b.y > H + b.g * 1.5) continue;
      const t = b.gross || !weg ? 0 : weich(klemme((weg - b.ab) / .42));
      if (t === 1) continue;
      if (t) { fliegen(b, t); continue; }
      const lose = 1 - b.lage, kipp = Math.cos(b.kipp) * lose + b.lage;
      const w = b.gross ? b.g : b.g * (1 + b.tiefe * lose), h = w * (1.42 * lose + 1.2 * b.lage) * kipp;
      const winkel = (b.gross ? b.dreh * .5 : Math.sin(b.dreh) * 1.3 * lose + b.schief * b.lage), c = Math.cos(winkel) * dpr, s = Math.sin(winkel) * dpr;
      const sch = b.gross ? 9 : 1 + 4 * lose;
      stift.setTransform(c, s, -s, c, (b.x + sch * .6) * dpr, (b.y + sch) * dpr); stift.fillStyle = 'rgba(8,24,42,.3)'; stift.fillRect(-w / 2, -h / 2, w, h);
      stift.setTransform(c, s, -s, c, b.x * dpr, b.y * dpr); stift.drawImage(b.v, -w / 2, -h / 2, w, h);
      const dunkel = (1 - Math.abs(kipp)) * .35; if (dunkel > .03) { stift.fillStyle = `rgba(20,34,50,${dunkel})`; stift.fillRect(-w / 2, -h / 2, w, h); }
    }
  }

  // Ein Blatt auf dem Weg vom Namen in das Programm, t läuft von 0 bis 1
  function fliegen(b, t) {
    const mitte = Math.sin(Math.PI * t), kipp = Math.cos(t * 9 * b.bogen) * .6 + .4 * (1 - mitte);
    const x = b.x + (ziel.x + (.5 + (b.zug - .5) * .3) * ziel.w - b.x) * t + b.bogen * mitte * B * .16, y = b.y + (Math.min(ziel.y, H) + 60 - b.y) * t - mitte * H * .16 * (1 - Math.abs(b.bogen));
    const w = b.g * (1 + mitte * b.nah) * (1 - t ** 4 * .6), h = w * (1.2 + .22 * mitte) * (Math.abs(kipp) < .08 ? .08 : kipp), winkel = b.schief + b.bogen * t * 4;
    const c = Math.cos(winkel) * dpr, s = Math.sin(winkel) * dpr;
    if (w > 16) { stift.setTransform(c, s, -s, c, (x + 4 * mitte) * dpr, (y + 7 * mitte) * dpr); stift.fillStyle = 'rgba(8,24,42,.28)'; stift.fillRect(-w / 2, -h / 2, w, h); }
    stift.setTransform(c, s, -s, c, x * dpr, y * dpr); stift.drawImage(b.v, -w / 2, -h / 2, w, h);
  }

  function takt(jetzt) {
    const dt = Math.min(.034, (jetzt - letzte) / 1000 || .016); letzte = jetzt;
    const weiter = rechnen(dt); malen();
    if (weiter && sichtbar) requestAnimationFrame(takt); else laeuft = false;
  }
  function anwerfen() { if (laeuft || ruhig || !sichtbar || flaeche.dataset.hand !== undefined) return; laeuft = true; requestAnimationFrame((t) => { letzte = t; takt(t); }); }

  const stelle = (e, r) => { const k = flaeche.getBoundingClientRect(); maus = { x: e.clientX - k.left, y: e.clientY - k.top, r }; anwerfen(); };
  const kopf = flaeche.parentElement; let aus;
  const spaeterAus = (ms) => { clearTimeout(aus); aus = setTimeout(() => { maus = null; }, ms); };
  kopf.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { stelle(e, 80); spaeterAus(120); } });
  kopf.addEventListener('pointerdown', (e) => { stelle(e, 240); spaeterAus(220); });
  new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; anwerfen(); }).observe(flaeche);
  let alt = innerWidth, neu;
  addEventListener('resize', () => { if (innerWidth === alt) return; alt = innerWidth; clearTimeout(neu); neu = setTimeout(anlegen, 200); });
  // Auf sehr flachen Schirmen (Handy quer) steht das Programm einfach darunter
  if (buehne && !ruhig && innerHeight >= 560) {
    rollt = true;
    document.documentElement.classList.add('rollt');
    addEventListener('scroll', scrollen, { passive: true }); addEventListener('resize', scrollen);
    // Wer mit der Tastatur im Programm landet, soll es auch sehen
    const rahmen = programm.querySelector('iframe'), hin = () => { if (weg < 1) scrollTo({ top: buehne.offsetTop + buehne.offsetHeight - innerHeight, behavior: 'instant' }); };
    const horchen = () => { try { rahmen.contentDocument.addEventListener('focusin', hin); } catch { /* fremder Rahmen */ } };
    rahmen.addEventListener('focus', hin); rahmen.addEventListener('load', horchen); horchen();
  }
  const los = () => { anlegen(); scrollen(); if (flaeche.dataset.hand !== undefined) window.schritt = (dt) => { rechnen(dt); malen(); }; };
  document.fonts.load('700 100px Archivo', 'Kämpf').then(los, los);
}
