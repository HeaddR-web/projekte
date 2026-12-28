// Erzeugt von bauen.mjs aus knoten/vorgang-bilden.js (anfrage-eingang-n8n). Nicht von Hand ändern.
function vorgangBilden($, $input) {
// Macht aus Anfrage und KI-Antwort einen Vorgang. Was die KI nicht belegen kann, zählt als offen.
const anfrage = $('Eingabe prüfen').first().json;
const vorgang = $('Fingerabdruck').first().json.fingerabdruck.slice(0, 12);

const glatt = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
const nachricht = glatt(anfrage.nachricht);

const steht = (feld) =>
  feld && typeof feld.fundstelle === 'string' && glatt(feld.fundstelle).length >= 3 &&
  nachricht.includes(glatt(feld.fundstelle));

const LEISTUNGEN = ['Innenanstrich', 'Fassade', 'Tapezieren', 'Lackieren'];

function leseLeistung(feld) {
  return steht(feld) && LEISTUNGEN.includes(feld.wert) ? feld.wert : null;
}

function leseOrt(feld) {
  if (!steht(feld) || typeof feld.wert !== 'string') return null;
  const ort = feld.wert.replace(/\s+/g, ' ').trim();
  return /\p{L}{2}/u.test(ort) && glatt(feld.fundstelle).includes(glatt(ort)) ? ort : null;
}

function leseTermin(feld) {
  return steht(feld) && feld.wert ? feld.fundstelle.replace(/\s+/g, ' ').trim() : null;
}

// Die Fläche entscheidet über den Preis. Deshalb liest sie das Programm noch einmal selbst.
// Mehrere Flächen oder "je 20 m²" müsste jemand zusammenrechnen: dann lieber nachfragen.
function leseFlaeche(feld) {
  if (!feld || typeof feld.wert !== 'number') return null;
  const treffer = [...nachricht.matchAll(
    /(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?\s*(?:m²|m2|qm|quadratmeter)/g)];
  if (treffer.length !== 1) return null;
  const [, ganz, rest] = treffer[0];
  const davor = nachricht.slice(0, treffer[0].index);
  if (/(?:\bje|\bjeweils|\bpro \p{L}+|\bà|\bbis|\boder|\d\s*[-–x])\s*(?:ca\.?|etwa|rund)?\s*$/u.test(davor)) return null;
  const wert = Number(`${ganz.replaceAll('.', '')}.${rest ?? 0}`);
  return wert === feld.wert && wert >= 1 && wert <= 5000 ? wert : null;
}

const ergebnis = {
  vorgang,
  status: 'Von Hand',
  grund: '',
  name: anfrage.name,
  email: anfrage.email,
  telefon: anfrage.telefon,
  nachricht: anfrage.nachricht,
  leistung: null,
  flaeche_qm: null,
  ort: null,
  termin: null,
  offen: '',
  entwurf: '',
};
const fertig = () => [{ json: ergebnis }];

if (anfrage.anrufen) {
  ergebnis.status = 'Anrufen';
  ergebnis.grund = 'Wasser oder Schimmel erwähnt';
  return fertig();
}

let ki;
try {
  ki = JSON.parse($input.first().json.message.content);
} catch {
  ki = null;
}
if (!ki || typeof ki !== 'object') {
  ergebnis.grund = 'KI nicht erreichbar oder Antwort unlesbar';
  return fertig();
}

ergebnis.leistung = leseLeistung(ki.leistung);
ergebnis.flaeche_qm = leseFlaeche(ki.flaeche_qm);
ergebnis.ort = leseOrt(ki.ort);
ergebnis.termin = leseTermin(ki.termin);

if (!ergebnis.leistung && !ergebnis.flaeche_qm) {
  ergebnis.grund = 'Keine Malerarbeit erkannt';
  return fertig();
}

const FRAGEN = {
  leistung: 'Was genau soll gemacht werden (streichen, tapezieren, lackieren, Fassade)?',
  flaeche_qm: 'Wie viele Quadratmeter sind es insgesamt? Eine grobe Messung reicht.',
  ort: 'In welchem Ort liegt das Objekt?',
};
const NAMEN = { leistung: 'Leistung', flaeche_qm: 'Fläche', ort: 'Ort' };
const offen = Object.keys(FRAGEN).filter((k) => ergebnis[k] === null);

if (offen.length === 0) {
  ergebnis.status = 'Bereit';
  ergebnis.grund = 'Alle Pflichtangaben belegt';
  return fertig();
}

ergebnis.status = 'Rückfrage';
ergebnis.offen = offen.map((k) => NAMEN[k]).join(', ');
ergebnis.grund = `Es fehlt: ${ergebnis.offen}`;
ergebnis.entwurf = [
  `Guten Tag ${anfrage.name},`,
  '',
  'vielen Dank für Ihre Anfrage. Für ein Angebot brauchen wir noch:',
  '',
  ...offen.map((k) => `- ${FRAGEN[k]}`),
  '',
  'Viele Grüße',
  'Malerbetrieb Muster',
].join('\n');
return fertig();
}
