/* =====================================================================
   01 – GRUNDLAGEN
   Mathe-Helfer, Zufall, Rauschen, Einstellungen und Speicherstand.
   Alle Dateien sind normale <script>-Dateien ohne Build-Schritt. Sie teilen
   sich einen gemeinsamen Namensraum und werden der Reihe nach geladen.
   ===================================================================== */
'use strict';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const OBEN = new V3(0, 1, 0);

const klemme = (x, a, b) => (x < a ? a : x > b ? b : x);
const mische = (a, b, t) => a + (b - a) * t;
/** Weicher Übergang 0→1 zwischen a und b (wie smoothstep in GLSL). */
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Bildraten-unabhängiges Annähern: gleicher Eindruck bei 30 und 120 fps. */
const daempfe = (ist, soll, rate, dt) => ist + (soll - ist) * (1 - Math.exp(-rate * dt));
/** Kürzester Winkelunterschied, Ergebnis in -PI..PI. */
const winkelDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** Zufallsgenerator mit Startwert (mulberry32): gleiche Saat = gleiche Welt. */
function zufall(saat) {
  let s = saat >>> 0;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.zw = (a, b) => a + (b - a) * r();              // Zahl zwischen a und b
  r.aus = (liste) => liste[Math.floor(r() * liste.length)];
  return r;
}

/** 2D-Wertrauschen, geglättet; Ergebnis ungefähr -1..1. */
function rausch2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const h = (a, b) => {
    let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return mische(mische(h(xi, yi), h(xi + 1, yi), u), mische(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
const fbm = (x, y) => rausch2(x, y) * .55 + rausch2(x * 2.1 + 7, y * 2.1 - 3) * .28 + rausch2(x * 4.3 - 5, y * 4.3 + 9) * .17;

/* ---------- Einstellungen ------------------------------------------- */
const IST_TOUCH = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');

const Speicher = {
  // localStorage kann fehlen oder gesperrt sein (privates Fenster), deshalb immer mit try/catch.
  lies(name, ersatz) {
    try { const t = localStorage.getItem('kobel.' + name); return t ? JSON.parse(t) : ersatz; } catch (e) { return ersatz; }
  },
  schreib(name, wert) {
    try { localStorage.setItem('kobel.' + name, JSON.stringify(wert)); } catch (e) { /* dann eben ohne */ }
  },
  loesch(name) { try { localStorage.removeItem('kobel.' + name); } catch (e) { /* egal */ } }
};

const Einst = Object.assign({
  ton: .8,            // Geräusche 0..1
  musik: .5,          // Musik 0..1
  maus: 1,            // Kamera-Empfindlichkeit
  grafik: IST_TOUCH ? 'mittel' : 'hoch',   // niedrig | mittel | hoch
  linkshand: false,   // Touch-Tasten gespiegelt
  invertiert: false,  // Kamera hoch/runter umgekehrt
  friedlich: false    // ohne Fuchs, Katze und Habicht
}, Speicher.lies('einstellungen', {}));
const speichereEinst = () => Speicher.schreib('einstellungen', Einst);

/** Was die Grafikstufen bedeuten. */
const GRAFIK = {
  niedrig: { gras: 3500, schatten: 1024, pixel: 1,   schalen: 6,  laub: .6,  bodenlaub: 1200 },
  mittel:  { gras: 9000, schatten: 1536, pixel: 1.5, schalen: 9, laub: .85, bodenlaub: 3000 },
  hoch:    { gras: 22000, schatten: 2048, pixel: 2,  schalen: 14, laub: 1,   bodenlaub: 5000 }
};
let Stufe = GRAFIK[Einst.grafik] || GRAFIK.mittel;

/* Werte, die viele Shader gemeinsam lesen. Einmal ändern wirkt überall. */
const Uni = {
  uZeit:    { value: 0 },
  uSchnee:  { value: 0 },              // 0 = Herbst, 1 = verschneit
  uFruehling: { value: 0 },            // 0 = Herbstlaub, 1 = frisches Grün
  uWind:    { value: 1 },
  uSpieler: { value: new V3() },
  uKamera:  { value: new V3() },
  uSonne:   { value: new V3(0, 1, 0) },
  uSonnenfarbe: { value: new THREE.Color(1, 1, 1) }
};
