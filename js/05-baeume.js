/* =====================================================================
   05 – KLETTERN UND BÄUME
   Alles Kletterbare besteht aus einfachen Grundkörpern:
     Ast    = Kegelstumpf mit runden Enden (Stämme, Äste, Leitungen, Pfosten)
     Kasten = gedrehter Quader (Hauswand, Dach, Zaunfeld)
   Aus ihnen wird ein Abstandsfeld berechnet: „Wie weit ist Punkt P von der
   nächsten Oberfläche weg, und wohin zeigt sie?" Nahe Körper werden weich
   verschmolzen. Dadurch läuft das Eichhörnchen ohne Sonderfälle vom Stamm
   auf den Ast und wieder zurück.
   ===================================================================== */
const Kletter = {
  ZELLE: 4, raster: new Map(), plaetze: new Map(), alleGrund: [],
  schluessel: (i, j) => (i + 500) * 1000 + (j + 500),

  _eintragen(k, minx, maxx, minz, maxz) {
    const Z = this.ZELLE, R = 1.1;
    for (let i = Math.floor((minx - R) / Z); i <= Math.floor((maxx + R) / Z); i++)
      for (let j = Math.floor((minz - R) / Z); j <= Math.floor((maxz + R) / Z); j++) {
        const s = this.schluessel(i, j); let l = this.raster.get(s); if (!l) this.raster.set(s, l = []); l.push(k);
      }
  },
  ast(a, b, ra, rb, opt = {}) {
    const k = { a: a.clone(), b: b.clone(), ra, rb, ab: b.clone().sub(a), ast: !!opt.ast, basis: opt.basis || null, stamm: !!opt.stamm };
    k.l2 = k.ab.lengthSq() || 1e-6; k.dir = k.ab.clone().normalize(); k.flach = Math.abs(k.dir.y) < .78 && Math.max(ra, rb) < .75;
    k.miny = Math.min(a.y - ra, b.y - rb); k.maxy = Math.max(a.y + ra, b.y + rb);
    const r = Math.max(ra, rb);
    this._eintragen(k, Math.min(a.x, b.x) - r, Math.max(a.x, b.x) + r, Math.min(a.z, b.z) - r, Math.max(a.z, b.z) + r);
    this.alleGrund.push(k);
    if (k.flach && !opt.ohnePlatz) {                       // Landeplätze für Zielsprünge
      const n = Math.max(1, Math.round(Math.sqrt(k.l2) / .9));
      for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = a.clone().lerp(b, t); p.y += mische(ra, rb, t) / Math.max(.6, Math.sqrt(1 - k.dir.y * k.dir.y)); this.platz(p); }
    }
    return k;
  },
  /** c = Mitte, h = halbe Kantenlängen, dreh = THREE.Euler */
  kasten(c, h, dreh = new THREE.Euler(), r = .04, ast = false) {
    const m = new THREE.Matrix4().makeRotationFromEuler(dreh), k = { kasten: true, ast, c: c.clone(), h: h.clone().subScalar(r), r, x: new V3(), y: new V3(), z: new V3() };
    m.extractBasis(k.x, k.y, k.z);
    const e = (a) => Math.abs(k.x[a]) * h.x + Math.abs(k.y[a]) * h.y + Math.abs(k.z[a]) * h.z;
    k.miny = c.y - e('y'); k.maxy = c.y + e('y');
    this._eintragen(k, c.x - e('x'), c.x + e('x'), c.z - e('z'), c.z + e('z'));
    this.alleGrund.push(k); return k;
  },
  platz(p) {
    const s = this.schluessel(Math.floor(p.x / 8), Math.floor(p.z / 8)); let l = this.plaetze.get(s); if (!l) this.plaetze.set(s, l = []); l.push(p);
  },
  leeren() { this.raster.clear(); this.plaetze.clear(); this.alleGrund.length = 0; },

  /**
   * Wertet das Abstandsfeld bei p aus.
   * aus.d = Abstand (negativ = innen), aus.n = Oberflächenrichtung, aus.k = nächster Körper
   * ohneAeste = true: Äste ignorieren (für das geradlinige Klettern am Stamm)
   */
  feld(p, aus, ohneAeste) {
    aus.d = 9; aus.k = null;
    const l = this.raster.get(this.schluessel(Math.floor(p.x / this.ZELLE), Math.floor(p.z / this.ZELLE)));
    if (!l) return aus;
    let n = 0, dmin = 9;
    for (const k of l) {
      if (p.y < k.miny - 1 || p.y > k.maxy + 1 || (ohneAeste && k.ast)) continue;
      let nx, ny, nz, d;
      if (k.kasten) {
        const vx = p.x - k.c.x, vy = p.y - k.c.y, vz = p.z - k.c.z;
        const lx = vx * k.x.x + vy * k.x.y + vz * k.x.z, ly = vx * k.y.x + vy * k.y.y + vz * k.y.z, lz = vx * k.z.x + vy * k.z.y + vz * k.z.z;
        const qx = Math.abs(lx) - k.h.x, qy = Math.abs(ly) - k.h.y, qz = Math.abs(lz) - k.h.z;
        let gx = 0, gy = 0, gz = 0;
        if (qx > 0 || qy > 0 || qz > 0) {
          gx = Math.max(qx, 0); gy = Math.max(qy, 0); gz = Math.max(qz, 0); d = Math.hypot(gx, gy, gz); gx /= d; gy /= d; gz /= d;
        } else if (qx > qy && qx > qz) { d = qx; gx = 1; } else if (qy > qz) { d = qy; gy = 1; } else { d = qz; gz = 1; }
        d -= k.r; if (d > 1) continue;
        if (lx < 0) gx = -gx; if (ly < 0) gy = -gy; if (lz < 0) gz = -gz;
        nx = gx * k.x.x + gy * k.y.x + gz * k.z.x; ny = gx * k.x.y + gy * k.y.y + gz * k.z.y; nz = gx * k.x.z + gy * k.y.z + gz * k.z.z;
      } else {
        const t = klemme(((p.x - k.a.x) * k.ab.x + (p.y - k.a.y) * k.ab.y + (p.z - k.a.z) * k.ab.z) / k.l2, 0, 1);
        nx = p.x - k.a.x - k.ab.x * t; ny = p.y - k.a.y - k.ab.y * t; nz = p.z - k.a.z - k.ab.z * t;
        const L = Math.hypot(nx, ny, nz) || 1e-5; d = L - (k.ra + (k.rb - k.ra) * t); if (d > 1) continue;
        nx /= L; ny /= L; nz /= L;
      }
      const T = TREFFER[n] || (TREFFER[n] = {}); T.d = d; T.x = nx; T.y = ny; T.z = nz; T.k = k; n++;
      if (d < dmin) { dmin = d; aus.k = k; }
    }
    if (!n) return aus;
    // Weiches Verschmelzen: nahe Körper zählen exponentiell gewichtet mit
    let S = 0, x = 0, y = 0, z = 0; const K = 18;
    for (let i = 0; i < n; i++) { const T = TREFFER[i], w = Math.exp(-K * (T.d - dmin)); if (w < .002) continue; S += w; x += T.x * w; y += T.y * w; z += T.z * w; }
    aus.d = dmin - Math.log(S) / K;
    const L = Math.hypot(x, y, z) || 1; aus.n.set(x / L, y / L, z / L);
    return aus;
  },
  /** Alle Körper in der Rasterzelle von p (für die Kamera und das Ausweichen am Stamm). */
  nahe(p) { return this.raster.get(this.schluessel(Math.floor(p.x / this.ZELLE), Math.floor(p.z / this.ZELLE))) || LEER; }
};
const TREFFER = [], LEER = [];

/* ---------- Geometrie-Sammler ----------------------------------------
   Viele kleine Teile werden pro Weltkachel und Material zu einem Netz
   zusammengefasst. Das spart Zeichenaufrufe, das A und O für Handys. */
class Haufen {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get zahl() { return this.p.length / 3; }
  punkt(x, y, z, nx, ny, nz, u, v, f) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(f.r, f.g, f.b); }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    return g;
  }
  /** Rohr entlang einer Punktliste, mit Radius je Punkt. */
  rohr(pkt, rad, seiten, farbe, uvL = .3, deckel = true) {
    const t = new V3(), a = new V3(), b = new V3(), basis = this.zahl; let len = 0;
    const wdh = Math.max(1, Math.round(rad[0] * 2.4));
    for (let i = 0; i < pkt.length; i++) {
      t.copy(pkt[Math.min(i + 1, pkt.length - 1)]).sub(pkt[Math.max(i - 1, 0)]).normalize();
      if (i === 0) { a.set(Math.abs(t.x) > .8 ? 0 : 1, 0, Math.abs(t.x) > .8 ? 1 : 0); } else len += pkt[i].distanceTo(pkt[i - 1]);
      a.addScaledVector(t, -a.dot(t)).normalize(); b.crossVectors(t, a);
      for (let s = 0; s <= seiten; s++) {
        const w = s / seiten * TAU, c = Math.cos(w), d = Math.sin(w), nx = a.x * c + b.x * d, ny = a.y * c + b.y * d, nz = a.z * c + b.z * d, r = rad[i];
        this.punkt(pkt[i].x + nx * r, pkt[i].y + ny * r, pkt[i].z + nz * r, nx, ny, nz, s / seiten * wdh, len * uvL, farbe);
      }
    }
    const R = seiten + 1;
    for (let i = 0; i < pkt.length - 1; i++) for (let s = 0; s < seiten; s++) { const q = basis + i * R + s; this.i.push(q, q + 1, q + R, q + 1, q + R + 1, q + R); }
    if (deckel) for (const [i, vz] of [[0, -1], [pkt.length - 1, 1]]) {
      t.copy(pkt[Math.min(i + 1, pkt.length - 1)]).sub(pkt[Math.max(i - 1, 0)]).normalize().multiplyScalar(vz);
      const m = this.zahl; this.punkt(pkt[i].x, pkt[i].y, pkt[i].z, t.x, t.y, t.z, .5, .5, farbe);
      for (let s = 0; s <= seiten; s++) { const q = (basis + i * R + s) * 3; this.punkt(this.p[q], this.p[q + 1], this.p[q + 2], t.x, t.y, t.z, .5 + .3 * Math.cos(s / seiten * TAU), .5 + .3 * Math.sin(s / seiten * TAU), farbe); }
      for (let s = 0; s < seiten; s++) vz > 0 ? this.i.push(m, m + 1 + s, m + 2 + s) : this.i.push(m, m + 2 + s, m + 1 + s);
    }
  }
  /** Beliebige Three.js-Geometrie mit Transformation und Farbe anhängen. */
  form(geo, matrix, farbe, uvS = 1) {
    const g = geo.index ? geo : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, v = new V3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), o = this.zahl;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.u.push((U ? U.getX(i) : 0) * uvS, (U ? U.getY(i) : 0) * uvS); this.c.push(farbe.r, farbe.g, farbe.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(o + i);
  }
  /** Quader mit sinnvoll großen Texturkoordinaten je Seite. */
  quader(c, h, dreh, farbe, uvS = .25) {
    const m = new THREE.Matrix4().makeRotationFromEuler(dreh || new THREE.Euler()), X = new V3(), Y = new V3(), Z = new V3(); m.extractBasis(X, Y, Z);
    const seite = (n, a, b, hn, ha, hb) => {
      const o = this.zahl;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = c.clone().addScaledVector(n, hn).addScaledVector(a, s * ha).addScaledVector(b, t * hb);
        this.punkt(q.x, q.y, q.z, n.x, n.y, n.z, s * ha * uvS, t * hb * uvS, farbe);
      }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const neg = (v) => v.clone().negate();
    seite(X, neg(Z), Y, h.x, h.z, h.y); seite(neg(X), Z, Y, h.x, h.z, h.y);
    seite(Y, X, neg(Z), h.y, h.x, h.z); seite(neg(Y), X, Z, h.y, h.x, h.z);
    seite(Z, X, Y, h.z, h.x, h.y); seite(neg(Z), neg(X), Y, h.z, h.x, h.y);
  }
  /** Laubkarte: ein Viereck mit Blattbüschel. feld = Nummer im 2×2-Atlas, n = Lichtrichtung. */
  karte(m, gr, achseX, achseY, n, feld, farbe) {
    const o = this.zahl, u0 = (feld % 2) * .5, v0 = feld < 2 ? .5 : 0;
    for (const [s, t] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]])
      this.punkt(m.x + (achseX.x * s + achseY.x * t) * gr, m.y + (achseX.y * s + achseY.y * t) * gr, m.z + (achseX.z * s + achseY.z * t) * gr, n.x, n.y, n.z, u0 + (s + .5) * .49 + .005, v0 + (t + .5) * .49 + .005, farbe);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}

/** Verteilt Geometrie auf Weltkacheln und erzeugt am Ende die Netze. */
class Kacheln {
  constructor(groesse = 40) { this.g = groesse; this.m = new Map(); }
  hole(x, z, material) {
    const s = Math.floor(x / this.g) + '|' + Math.floor(z / this.g) + '|' + material; let h = this.m.get(s);
    if (!h) this.m.set(s, h = new Haufen()); return h;
  }
  fertig(szene) {
    const netze = [];
    for (const [s, h] of this.m) {
      if (!h.zahl) continue;
      const art = s.split('|')[2], fern = art.startsWith('fern'), mat = Mat[fern ? art.slice(4) : art], n = new THREE.Mesh(h.geometrie(), mat);
      n.castShadow = !fern; n.receiveShadow = !fern;
      if (mat === Mat.laub || mat === Mat.nadel) { n.customDepthMaterial = Mat.laubSchatten; n.userData.laub = mat === Mat.laub; }
      szene.add(n); netze.push(n);
    }
    this.m.clear(); return netze;
  }
}

/* ---------- Baumarten ------------------------------------------------- */
const ARTEN = {
  eiche:  { name: 'Eiche', h: [8.5, 11], r: .56, aeste: 13, ab: .30, l: 4.7, steil: .32, biege: .10, rinde: '#a58a72', mat: 'rinde', feld: 0, karte: 1.9, laub: ['#b5651d', '#c98a2b', '#9c4a1a', '#8a7a2c'], nuss: 'eichel' },
  buche:  { name: 'Buche', h: [10.5, 13.5], r: .44, aeste: 13, ab: .33, l: 4.1, steil: .5, biege: .02, rinde: '#c2beb4', mat: 'rinde', feld: 1, karte: 1.8, laub: ['#d9822b', '#e0a030', '#c25a1c', '#cf6f1f'], nuss: 'buchecker' },
  birke:  { name: 'Birke', h: [9, 11.5], r: .29, aeste: 12, ab: .34, l: 3.1, steil: .55, biege: -.08, rinde: '#ffffff', mat: 'birke', feld: 1, karte: 1.45, laub: ['#f0c030', '#e8b024', '#d8c04a', '#f2d050'], nuss: null },
  walnuss:{ name: 'Walnussbaum', h: [8, 8.5], r: .55, aeste: 13, ab: .28, l: 4.6, steil: .38, biege: .06, rinde: '#b3a795', mat: 'rinde', feld: 1, karte: 2, laub: ['#a8a03a', '#c0b040', '#8f9438', '#d0b848'], nuss: 'walnuss' },
  fichte: { name: 'Fichte', h: [12, 16], r: .42, aeste: 34, ab: .16, l: 3.1, steil: -.05, biege: -.05, rinde: '#8a6048', mat: 'rinde', feld: 2, karte: 1.6, laub: ['#6d9058', '#5f8450', '#7a9a5c', '#56805a'], nuss: 'zapfen' }
};
const FARBEN = {}; const farbe = (h) => FARBEN[h] || (FARBEN[h] = new THREE.Color(h));

/** Punktliste eines Astes: start, Richtung, Länge; biege > 0 zieht nach unten, < 0 nach oben. */
function astLinie(start, richt, laenge, n, biege, r) {
  const p = [start.clone()], d = richt.clone().normalize();
  for (let i = 0; i < n; i++) {
    d.x += r.zw(-.13, .13); d.z += r.zw(-.13, .13); d.y += r.zw(-.08, .08) - biege; d.normalize();
    p.push(p[i].clone().addScaledVector(d, laenge / n));
  }
  return p;
}
const _ax = new V3(), _ay = new V3(), _nn = new V3(), _fc = new THREE.Color();
function laubKarte(H, m, gr, mitteKrone, art, r, ton) {
  _ax.set(r() - .5, (r() - .5) * .7, r() - .5).normalize(); _ay.set(r() - .5, r() - .2, r() - .5); _ay.addScaledVector(_ax, -_ay.dot(_ax)).normalize();
  _nn.copy(m).sub(mitteKrone).normalize(); _nn.y += .45; _nn.normalize();
  _fc.copy(farbe(ton)).lerp(farbe(r.aus(art.laub)), .45).multiplyScalar(r.zw(.8, 1.2));
  H.karte(m, gr, _ax, _ay, _nn, art.feld, _fc);
}

/* Niedrige Grafikstufen zeichnen weniger Laubkarten. Ausgewürfelt werden trotzdem immer alle,
   sonst verschiebt sich die Zufallsfolge und die Bäume stehen je nach Grafikstufe woanders. */
const zeichneKarte = (k) => Math.floor((k + 1) * Stufe.laub) > Math.floor(k * Stufe.laub);
const SENKE = { karte() {} };       // nimmt ausgelassene Laubkarten entgegen

const Wald = [];     // { x, z, r, kr (Kronenradius), art, plaetze:[V3 für Nüsse] }

/**
 * Baut einen kletterbaren Baum.
 * s = Größe (1 = normal). K = Kacheln-Sammler. Gibt den Eintrag für Wald zurück.
 */
function baueBaum(K, artName, x, z, s, r, opt = {}) {
  const art = ARTEN[artName], y0 = bodenHoehe(x, z), H = r.zw(...art.h) * s * (opt.hoch || 1), r0 = art.r * Math.pow(s, 1.15);
  const holz = K.hole(x, z, art.mat), laub = K.hole(x, z, artName === 'fichte' ? 'nadel' : 'laub'), rf = _farbVar(farbe(art.rinde), r, .1);
  const b = { x, z, r: r0, kr: art.l * s, art: artName, plaetze: [], h: H, y0 };
  const krumm = artName === 'fichte' ? .03 : .16, n = 8, stamm = [], rad = [];
  const px = r() * 6, pz = r() * 6;
  const amStamm = (t) => new V3(x + Math.sin(t * 3 + px) * krumm * s * t * 2.4 - Math.sin(px) * 0, y0 + t * H, z + Math.sin(t * 2.6 + pz) * krumm * s * t * 2.4);
  const radius = (t) => Math.max(.05 * s, r0 * (1 - .86 * t) + r0 * .38 * Math.exp(-t * H * 1.5));
  stamm.push(new V3(x, y0 - .7, z)); rad.push(radius(0) * 1.12);
  for (let i = 0; i <= n; i++) { const t = i / n; stamm.push(amStamm(Math.pow(t, 1.15))); rad.push(radius(Math.pow(t, 1.15))); }
  holz.rohr(stamm, rad, s > 1.2 ? 14 : 9, rf, .22);
  for (let i = 0; i < stamm.length - 1; i++) Kletter.ast(stamm[i], stamm[i + 1], rad[i], rad[i + 1], { stamm: true, ohnePlatz: true });

  const mitte = new V3(x, y0 + H * .62, z), ton = r.aus(art.laub);
  let w = r() * TAU;
  const zahl = Math.round(art.aeste * (opt.aeste || Math.sqrt(s)));
  for (let i = 0; i < zahl; i++) {
    const q = i / (zahl - 1), t = mische(art.ab, .95, q) + r.zw(-.02, .02); w += 2.4 + r.zw(-.35, .35);
    const fichte = artName === 'fichte';
    const lang = art.l * s * (fichte ? mische(1, .16, q) : mische(1, .42, Math.pow(q, 1.4))) * r.zw(.85, 1.12);
    const steil = art.steil + (fichte ? q * .5 : q * .55) + r.zw(-.1, .1);
    const start = amStamm(t), d = new V3(Math.cos(w) * Math.cos(steil), Math.sin(steil), Math.sin(w) * Math.cos(steil));
    const ra = Math.min(radius(t) * .72, (fichte ? .085 : .06 + lang * .031)), re = fichte ? .035 : .05;
    const segs = fichte ? 2 : 4, linie = astLinie(start, d, lang, segs, art.biege, r), rr = linie.map((_, k) => mische(ra, re, k / segs));
    const basis = start.clone().addScaledVector(d, radius(t));
    holz.rohr(linie, rr, fichte ? 5 : 6, rf, .3);
    for (let k = 0; k < segs; k++) Kletter.ast(linie[k], linie[k + 1], rr[k], rr[k + 1], { ast: true, basis: k === 0 ? basis : null });
    if (fichte) {
      // Hängende Nadelzweige links und rechts des Astes
      const kz = Math.max(3, Math.round(4 + lang * 2.6));
      for (let k = 0; k < kz; k++) {
        const u = mische(.18, 1.02, k / (kz - 1)), m = punktAuf(linie, u), se = k % 2 ? 1 : -1;
        _ay.copy(d).setY(-.28).applyAxisAngle(OBEN, se * r.zw(.2, .8)).normalize(); _ax.crossVectors(_ay, OBEN).normalize().multiplyScalar(.95); _ax.y += r.zw(-.35, .35);
        const gr = art.karte * r.zw(.75, 1.05) * mische(1, .7, q); m.addScaledVector(_ay, gr * .32); m.y -= .03;
        _nn.set(Math.cos(w) * .7, .8, Math.sin(w) * .7).normalize(); _fc.copy(farbe(r.aus(art.laub))).multiplyScalar(r.zw(.75, 1.15));
        if (zeichneKarte(k)) laub.karte(m, gr, _ax, _ay, _nn, 2, _fc);
      }
      if (q < .85) b.plaetze.push(punktAuf(linie, r.zw(.5, .9)));
      continue;
    }
    // Seitenzweige
    const enden = [linie];
    for (const se of [-1, 1]) {
      if (lang < 1.6 || r() < .12) continue;
      const u = r.zw(.42, .66), m = punktAuf(linie, u), dd = d.clone().applyAxisAngle(OBEN, se * r.zw(.6, .95)); dd.y += r.zw(-.05, .25);
      const zl = astLinie(m, dd, lang * r.zw(.42, .58), 2, art.biege, r), zr = [mische(ra, re, u) * .75, .05, .035];
      holz.rohr(zl, zr, 5, rf, .3); for (let k = 0; k < 2; k++) Kletter.ast(zl[k], zl[k + 1], zr[k], zr[k + 1], { ast: true }); enden.push(zl);
    }
    for (const l of enden) {
      const anzahl = Math.max(2, Math.round((l === linie ? 9 : 6) * (opt.laub || 1)));
      for (let k = 0; k < anzahl; k++) {
        const m = punktAuf(l, mische(.38, 1.05, k / (anzahl - 1))); m.x += r.zw(-.75, .75); m.z += r.zw(-.75, .75); m.y += r.zw(-.35, .8);
        laubKarte(zeichneKarte(k) ? laub : SENKE, m, art.karte * Math.pow(s, .35) * r.zw(.8, 1.2), mitte, art, r, ton);
      }
      b.plaetze.push(punktAuf(l, r.zw(.6, .95)));
    }
  }
  // Wipfel
  for (let k = 0; k < 9; k++) {
    const m = amStamm(1); m.x += r.zw(-.8, .8) * (artName === 'fichte' ? .3 : 1); m.z += r.zw(-.8, .8) * (artName === 'fichte' ? .3 : 1); m.y += r.zw(-1, .7);
    laubKarte(zeichneKarte(k) ? laub : SENKE, m, art.karte * .8, mitte, art, r, ton);
  }
  Wald.push(b); return b;
}
function punktAuf(linie, t) { const f = klemme(t, 0, 1) * (linie.length - 1), i = Math.min(linie.length - 2, Math.floor(f)); const p = linie[i].clone().lerp(linie[i + 1], f - i); if (t > 1) p.addScaledVector(linie[i + 1].clone().sub(linie[i]), t - 1); return p; }
function _farbVar(c, r, v) { return c.clone().multiplyScalar(1 + r.zw(-v, v)); }

/** Haselstrauch: viele dünne, kletterbare Ruten vom Boden aus. */
function baueStrauch(K, x, z, s, r) {
  const y = bodenHoehe(x, z), holz = K.hole(x, z, 'rinde'), laub = K.hole(x, z, 'laub'), b = { x, z, r: .5, kr: 2.1 * s, art: 'hasel', plaetze: [], h: 3 * s, y0: y, strauch: true };
  const art = { laub: ['#c9b03a', '#b8a43c', '#d8b040', '#a89a3a'], feld: 1 }, mitte = new V3(x, y + 1, z), ton = r.aus(art.laub), n = 8;
  for (let i = 0; i < n; i++) {
    const w = i / n * TAU + r.zw(-.3, .3), st = r.zw(.75, 1.25), d = new V3(Math.cos(w) * Math.cos(st), Math.sin(st), Math.sin(w) * Math.cos(st));
    const l = astLinie(new V3(x + Math.cos(w) * .25, y - .15, z + Math.sin(w) * .25), d, r.zw(2.4, 3.4) * s, 3, .09, r), rr = [.075, .06, .045, .03];
    holz.rohr(l, rr, 5, farbe('#a08468'), .3); for (let k = 0; k < 3; k++) Kletter.ast(l[k], l[k + 1], rr[k], rr[k + 1], { ast: true });
    for (let k = 0; k < 7; k++) { const m = punktAuf(l, r.zw(.35, 1.05)); m.x += r.zw(-.4, .4); m.z += r.zw(-.4, .4); laubKarte(zeichneKarte(k) ? laub : SENKE, m, r.zw(.9, 1.4), mitte, art, r, ton); }
    b.plaetze.push(punktAuf(l, r.zw(.5, .95)));
  }
  Wald.push(b); return b;
}

/** Kulissenbaum für die Hügel am Rand: billig und nicht kletterbar. */
function baueFernbaum(K, x, z, r) {
  const nadel = r() < .5, art = ARTEN[nadel ? 'fichte' : r.aus(['eiche', 'buche', 'birke'])], y = bodenHoehe(x, z), h = r.zw(10, 15), s = [new V3(x, y - .5, z), new V3(x, y + h * .8, z)];
  K.hole(x, z, 'fernrinde').rohr(s, [.45, .12], 5, farbe(art.rinde), .2, false);
  const L = K.hole(x, z, nadel ? 'fernnadel' : 'fernlaub'), mitte = new V3(x, y + h * .55, z), ton = r.aus(art.laub), n = nadel ? 40 : 30;
  for (let i = 0; i < n; i++) {
    const q = i / n, w = i * 2.4, m = new V3();
    if (nadel) {
      const rad = mische(2.6, .2, q); m.set(x + Math.cos(w) * rad * .6, y + mische(h * .16, h * 1.02, q), z + Math.sin(w) * rad * .6);
      _ay.set(Math.cos(w), -.35, Math.sin(w)).normalize(); _ax.crossVectors(_ay, OBEN).normalize(); _nn.set(Math.cos(w), .7, Math.sin(w)).normalize();
      _fc.copy(farbe(ton)).multiplyScalar(r.zw(.7, 1.05)); L.karte(m, mische(3.6, 1.5, q), _ax, _ay, _nn, 2, _fc);
    } else {
      const a = r() * TAU, c = r.zw(-.5, 1), R = Math.sqrt(1 - c * c) * 3.4; m.set(x + Math.cos(a) * R, y + h * .62 + c * h * .33, z + Math.sin(a) * R);
      laubKarte(L, m, r.zw(2.8, 4), mitte, art, r, ton);
    }
  }
}
