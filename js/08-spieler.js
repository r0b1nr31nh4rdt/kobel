/* =====================================================================
   08 – SPIELER UND KAMERA
   Drei Zustände: 'boden' (Gelände), 'klettern' (Oberfläche irgendeines
   kletterbaren Körpers) und 'luft'. Beim Klettern wird die Position nach
   jedem Schritt auf die Oberfläche zurückgezogen (siehe Kletter.feld).
   ===================================================================== */
const TEMPO = { gehen: 6.2, rennen: 8.9, klettern: 5.4, muede: 4.4, schwimmen: 2.7 };
const SCHWERE = 19;

const _alt = new V3(), _w = new V3(), _r = new V3(), _f = new V3(), _q = new V3(), _s = new V3(), _m4 = new THREE.Matrix4(), _qt = new THREE.Quaternion();
const _F = { d: 9, n: new V3(), k: null }, _G = { d: 9, n: new V3(), k: null };

class Spieler {
  constructor(szene) {
    this.h = new Hoernchen(); szene.add(this.h.wurzel);
    this.pos = new V3(); this.v = new V3(); this.n = new V3(0, 1, 0); this.hoch = new V3(0, 1, 0); this.blick = new V3(0, 0, -1);
    this.modus = 'boden'; this.k = null; this.ruhe = 0; this.luftZeit = 0; this.puffer = 0; this.kojote = 0; this.satz = 0; this.sperre = 0;
    this.ziel = null; this.zielSprung = null; this.zielUhr = 0; this.haltung = null; this.schrittWeg = 0; this.imWasser = false; this.dreh = 0; this.gleitet = false; this.kraft = 100;
    this.ereignis = () => {};        // meldet 'sprung', 'landung', 'schritt', 'platsch', 'greifen', 'zielsprung' an das Spiel
  }
  setze(p, blick) {
    this.pos.copy(p); this.v.set(0, 0, 0); this.modus = 'luft'; this.zielSprung = null; this.luftZeit = 1; this.n.copy(OBEN); this.hoch.copy(OBEN); if (blick) this.blick.copy(blick).normalize(); this.ruhe = 0; this.h.hocken = 0;
  }
  get steil() { return this.modus === 'klettern' ? 1 - weich(.35, .8, Math.abs(this.n.y)) : 0; }

  /** Übersetzt den Steuerknüppel (x rechts, y vorwärts) in eine Richtung auf der Oberfläche mit Normale n. */
  wunsch(e, yaw, n, aus) {
    _f.set(Math.sin(yaw), 0, Math.cos(yaw)); _r.crossVectors(_f, OBEN);
    const s = 1 - weich(.35, .8, Math.abs(n.y));
    if (s > 0) {                                                            // an Wänden: vorwärts = hoch, rechts = um den Stamm herum
      _s.crossVectors(OBEN, n).normalize(); if (_s.dot(_r) < -.25) _s.negate();
      _r.lerp(_s, s); _f.lerp(OBEN, s);
    }
    aus.set(0, 0, 0).addScaledVector(_r, e.x).addScaledVector(_f, e.y); const l = Math.min(1, Math.hypot(e.x, e.y));
    aus.addScaledVector(n, -aus.dot(n)); return aus.lengthSq() > 1e-5 ? aus.normalize().multiplyScalar(l) : aus.set(0, 0, 0);
  }

  schritt(dt, e, yaw) {
    const alt = _alt.copy(this.blick);
    if (e.sprung) { this.puffer = .13; e.sprung = false; }
    this.puffer -= dt; this.kojote -= dt; this.sperre -= dt; this.satz -= dt; this.gleitet = false;
    const fest = !!this.haltung, ein = fest ? { x: 0, y: 0 } : e;           // beim Graben/Fressen keine Bewegung
    const rennt = e.rennen && this.kraft > 1 && !this.imWasser; this.rennt = rennt && Math.hypot(ein.x, ein.y) > .3;
    if (this.modus === 'boden') this._boden(dt, ein, yaw, rennt); else if (this.modus === 'klettern') this._klettern(dt, ein, yaw, rennt); else this._luft(dt, e, yaw);
    // Weltrand
    const rand = Math.hypot(this.pos.x, this.pos.z); if (rand > WELT_R) { this.ereignis('rand'); this.pos.x *= WELT_R / rand; this.pos.z *= WELT_R / rand; if (this.modus === 'boden') this.pos.y = Math.max(this.pos.y, bodenHoehe(this.pos.x, this.pos.z)); }
    this.ruhe = this.v.lengthSq() > .06 || this.modus === 'luft' ? 0 : this.ruhe + dt;
    this.dreh = daempfe(this.dreh, klemme(alt.cross(this.blick).dot(this.hoch) / Math.max(dt, 1e-3), -8, 8), 12, dt);
    this.zielUhr -= dt; if (this.zielUhr < 0) { this.zielUhr = .09; this.sucheZiel(ein, yaw); }
  }

  _tempo(rennt) { return this.kraft <= 1 ? TEMPO.muede : rennt ? TEMPO.rennen : TEMPO.gehen; }

  _boden(dt, e, yaw, rennt) {
    this.n.copy(OBEN); this.wunsch(e, yaw, OBEN, _w); const l = _w.length();
    const h0 = bodenHoehe(this.pos.x, this.pos.z), nass = h0 < WASSER_Y - .16;
    if (nass && !this.imWasser) this.ereignis('platsch'); this.imWasser = nass;
    const max = nass ? TEMPO.schwimmen : this._tempo(rennt);
    this.v.y = 0; _s.copy(_w).multiplyScalar(max).sub(this.v); const a = (l > .05 ? 38 : 30) * (nass ? .35 : 1) * dt, sl = _s.length(); this.v.addScaledVector(_s, sl > a ? a / sl : 1);
    this.pos.addScaledVector(this.v, dt);
    if (this.v.lengthSq() > .05) this._drehe(_w.lengthSq() > .01 ? _w : this.v, 13, dt);
    // Hindernisse: dagegenlaufen = klettern, vorbeistreifen = abgleiten
    _q.copy(this.pos); _q.y += .16; Kletter.feld(_q, _F);
    if (_F.k && _F.d < .3 && (_F.k.kasten || Math.max(_F.k.ra, _F.k.rb) > .09)) {
      const druck = _w.dot(_F.n);
      if (druck < -.12 && this.sperre < 0) { this._greife(_F); return; }
      _s.set(_F.n.x, 0, _F.n.z); if (_s.lengthSq() > .02) { this.pos.addScaledVector(_s.normalize(), .3 - _F.d); const vn = this.v.dot(_s); if (vn < 0) this.v.addScaledVector(_s, -vn); }
    }
    const h = bodenHoehe(this.pos.x, this.pos.z); this.pos.y = h < WASSER_Y - .16 ? daempfe(this.pos.y, WASSER_Y - .06, 12, dt) : h;
    bodenNormale(this.pos.x, this.pos.z, _s); this.hoch.lerp(_s, 1 - Math.exp(-10 * dt)).normalize(); this.kojote = .12; this.k = null;
    this._pfoten(dt, 'laub');
    if (this.puffer > 0 && !this.haltung) this._springe(e, yaw);
  }

  _klettern(dt, e, yaw, rennt) {
    this.imWasser = false; _q.copy(this.pos).addScaledVector(this.n, .03);
    // Wer am Stamm geradeaus nach oben oder unten will, bleibt am Stamm und läuft an Ästen vorbei
    let nurStamm = this.steil > .5 && Math.abs(e.y) > .5 && Math.abs(e.x) < .62;
    if (nurStamm) { Kletter.feld(_q, _F, true); if (!_F.k || !_F.k.stamm || _F.d > .32) nurStamm = false; }
    if (!nurStamm) Kletter.feld(_q, _F);
    if (!_F.k || _F.d > .6) { this._falle(); return; }
    this.n.copy(_F.n); const k = this.k = _F.k, steil = this.steil;
    this.wunsch(e, yaw, this.n, _w); let max = steil > .5 ? (this.kraft <= 1 ? 3.6 : rennt ? 7.2 : TEMPO.klettern) : this._tempo(rennt) * .94;
    if (this.satz > 0) max = 11.5;
    const soll = _s.copy(_w).multiplyScalar(max), quer = _r;
    if (k.flach) {
      // Auf Ästen balancieren: quer zum Ast kaum steuern, dafür sanft nach oben auf den Rücken des Astes ziehen
      quer.crossVectors(k.dir, this.n).normalize(); const q = soll.dot(quer); soll.addScaledVector(quer, -q * .88);
      if (_w.lengthSq() > .04 && Math.abs(q) < max * .97) { const rest = soll.length(); if (rest > .4) soll.multiplyScalar(mische(1, max * _w.length() / rest, .7)); }
      soll.addScaledVector(quer, quer.y * 7 * (this.n.y < -.2 ? 1.5 : 1)); if (this.n.y < -.92) soll.addScaledVector(quer, 4);
      if (!k.kasten && k.rb < .08) { const t = _q.sub(k.a).dot(k.ab) / k.l2; if (t > .97) { const raus = soll.dot(k.dir); if (raus > 0) soll.addScaledVector(k.dir, -raus); } }   // am Astende anhalten
    } else if (steil > .5 && _w.y > .3) {
      // Am Stamm hinauf: Astansätzen ausweichen, statt unter ihnen hängen zu bleiben
      for (const a of Kletter.nahe(this.pos)) {
        if (!a.basis) continue; _q.copy(a.basis).sub(this.pos); const vor = _q.dot(_w); if (vor < -.1 || vor > 1.1 || _q.lengthSq() > 2) continue;
        _q.addScaledVector(_w, -vor).addScaledVector(this.n, -_q.dot(this.n)); const ab = _q.length(); if (ab > a.ra + .34) continue;
        if (ab < .02) _q.crossVectors(this.n, _w); soll.addScaledVector(_q.normalize(), -5.5);
      }
    }
    const a = 48 * dt; _q.copy(soll).sub(this.v); const sl = _q.length(); this.v.addScaledVector(_q, sl > a ? a / sl : 1);
    this.v.addScaledVector(this.n, -this.v.dot(this.n)); this.pos.addScaledVector(this.v, dt);
    for (let i = 0; i < 3; i++) { Kletter.feld(this.pos, _F, nurStamm); if (!_F.k) break; this.pos.addScaledVector(_F.n, -_F.d); if (Math.abs(_F.d) < .004) break; }
    this.hoch.lerp(this.n, 1 - Math.exp(-12 * dt)).normalize(); if (this.v.lengthSq() > .2) this._drehe(this.v, 14, dt); else this._drehe(this.blick, 14, dt);
    const h = bodenHoehe(this.pos.x, this.pos.z);
    if (this.pos.y < h + .07 && (this.v.y < -.3 || this.pos.y < h - .05)) {                          // unten angekommen
      _s.set(this.n.x, 0, this.n.z); if (_s.lengthSq() > .01) this.pos.addScaledVector(_s.normalize(), .3);
      this.modus = 'boden'; this.sperre = .18; this.pos.y = bodenHoehe(this.pos.x, this.pos.z); this.v.copy(_s).multiplyScalar(2.5); return;
    }
    this.kojote = .1; this._pfoten(dt, 'holz');
    if (this.puffer > 0 && !this.haltung) this._springe(e, yaw);
  }

  _luft(dt, e, yaw) {
    this.luftZeit += dt; const z = this.zielSprung; this.imWasser = false;
    if (z) {                                                                  // gezielter Sprung: feste Wurfparabel
      this.v.y -= SCHWERE * dt; this.pos.addScaledVector(this.v, dt); z.t -= dt; this._drehe(_s.copy(this.v).setY(this.v.y * .5), 10, dt);
      if (z.t <= 0) { this.pos.copy(z.p); this.zielSprung = null; _q.copy(this.pos); Kletter.feld(_q, _F); if (_F.k && _F.d < .5) { this._greife(_F, true); return; } }
    } else {
      const gleit = e.halten && this.v.y < 0; this.gleitet = gleit;
      this.v.y -= (gleit ? 5 : this.v.y > 0 && !e.halten ? SCHWERE * 1.5 : SCHWERE) * dt; if (gleit) this.v.y = Math.max(this.v.y, daempfe(this.v.y, -2.7, 7, dt)); this.v.y = Math.max(this.v.y, -17);
      _f.set(Math.sin(yaw), 0, Math.cos(yaw)); _r.crossVectors(_f, OBEN); _w.set(0, 0, 0).addScaledVector(_r, e.x).addScaledVector(_f, e.y); if (_w.lengthSq() > 1) _w.normalize();
      const max = gleit ? 9 : TEMPO.gehen + 1.2; _s.set(_w.x * max - this.v.x, 0, _w.z * max - this.v.z); const a = (gleit ? 13 : 11) * (_w.lengthSq() > .02 ? 1 : .35) * dt, l = _s.length(); this.v.addScaledVector(_s, l > a ? a / l : 1);
      this.pos.addScaledVector(this.v, dt); _s.set(this.v.x, 0, this.v.z); if (_s.lengthSq() > .5) this._drehe(_s, 8, dt);
    }
    this.hoch.lerp(z ? _s.set(0, 1, 0) : OBEN, 1 - Math.exp(-7 * dt)).normalize(); this.n.copy(OBEN);
    if (this.luftZeit > .15 && (!z || z.t < z.T * .35)) {
      _q.copy(this.pos); _q.y += .1; Kletter.feld(_q, _F);
      if (_F.k && _F.d < .24 && this.v.dot(_F.n) < 1.2) { this._greife(_F); return; }
    }
    const h = bodenHoehe(this.pos.x, this.pos.z), grund = h < WASSER_Y - .16 ? WASSER_Y - .06 : h;
    if (this.pos.y <= grund) { const w = -this.v.y; this.pos.y = grund; this.modus = 'boden'; this.zielSprung = null; this.v.y = 0; if (h >= WASSER_Y - .16) this.ereignis('landung', w, false); }
  }

  _greife(F, sanft) {
    const wucht = this.v.length(); this.modus = 'klettern'; this.zielSprung = null; this.n.copy(F.n); this.k = F.k;
    for (let i = 0; i < 4; i++) { Kletter.feld(this.pos, _G); if (!_G.k) break; this.pos.addScaledVector(_G.n, -_G.d); this.n.copy(_G.n); }
    this.v.addScaledVector(this.n, -this.v.dot(this.n)).multiplyScalar(sanft ? .45 : .5); this.ereignis('landung', wucht * .6, true); this.puffer = Math.min(this.puffer, .05);
  }
  _falle() { this.modus = 'luft'; this.luftZeit = 0; }

  _springe(e, yaw) {
    this.puffer = 0; const steil = this.steil; this.sucheZiel(e, yaw); const z = this.ziel;
    if (z) {
      _s.copy(z.p).sub(this.pos); const weit = Math.hypot(_s.x, _s.z), T = klemme(weit / 9.2, .34, .95) + Math.max(0, _s.y) * .05;
      this.v.set(_s.x / T, (_s.y + .5 * SCHWERE * T * T) / T, _s.z / T); this.zielSprung = { p: z.p.clone(), t: T, T }; this.modus = 'luft'; this.luftZeit = 0; this.pos.addScaledVector(this.n, .05);
      this.ereignis('zielsprung'); return;
    }
    this.wunsch(e, yaw, this.n, _w);
    if (steil > .5 && _w.y > .5) { this.satz = .24; this.v.addScaledVector(_w, 6); this.ereignis('satz'); return; }     // Satz den Stamm hinauf
    if (steil > .5) { this.v.copy(this.n).multiplyScalar(5.2).addScaledVector(_w, 2.5); this.v.y += 5.2; this._drehe(this.n, 60, .1); }
    else { const f = Math.hypot(this.v.x, this.v.z) > 7 ? 1.08 : 1.02; this.v.x *= f; this.v.z *= f; this.v.y = this.imWasser ? 5.2 : 7.9; if (this.modus === 'klettern') this.v.addScaledVector(this.n, .6); }
    this.pos.addScaledVector(this.n, .06); this.modus = 'luft'; this.luftZeit = 0; this.imWasser = false; this.ereignis('sprung');
  }

  /** Sucht den besten Landeplatz in Blick- oder Laufrichtung. Der Ring im Spiel zeigt genau auf ihn. */
  sucheZiel(e, yaw) {
    this.ziel = null; if (this.modus === 'luft' || this.haltung || this.imWasser) return;
    const steil = this.steil, l = Math.hypot(e.x, e.y); _f.set(Math.sin(yaw), 0, Math.cos(yaw));
    if (steil > .5) { if (_f.dot(this.n) < -.25) return; }                    // Kamera schaut auf den Stamm: kein Absprungziel
    else if (l > .3) { _r.crossVectors(_f, OBEN); _f.multiplyScalar(e.y).addScaledVector(_r, e.x).normalize(); }
    const p = this.pos, boden = this.modus === 'boden', kand = [];
    const ci = Math.floor(p.x / 8), cj = Math.floor(p.z / 8);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const q of Kletter.plaetze.get(Kletter.schluessel(i, j)) || LEER) {
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), dy = q.y - p.y; if (d < 1.9 || d > 8.4 || dy > (boden ? 1.9 : 2.3) || dy < (boden ? .5 : -5)) continue;
      const c = (dx * _f.x + dz * _f.z) / d; if (c < .82) continue;
      kand.push([c * 3.2 - Math.abs(d - 4.6) * .13 - Math.abs(dy - .2) * .11 - (d < 2.6 ? .3 : 0), q, d, dy]);
    }
    kand.sort((a, b) => b[0] - a[0]);
    for (let i = 0; i < Math.min(7, kand.length); i++) {
      const [, q, d, dy] = kand[i], T = klemme(d / 9.2, .34, .95) + Math.max(0, dy) * .05, vy = (dy + .5 * SCHWERE * T * T) / T; let frei = true;
      if (!boden && this.k && this.k.flach && !this.k.kasten) { _s.copy(q).sub(this.k.a); const t = _s.dot(this.k.dir); if (_s.addScaledVector(this.k.dir, -t).length() < .7 && t > 0 && t * t < this.k.l2) continue; }     // gleicher Ast
      for (let s = 1; s < 8 && frei; s++) { const t = T * s / 8; _q.set(mische(p.x, q.x, s / 8), p.y + vy * t - .5 * SCHWERE * t * t + .2, mische(p.z, q.z, s / 8)); Kletter.feld(_q, _G); if (_G.k && _G.d < .12 && (_G.k.kasten || Math.max(_G.k.ra, _G.k.rb) > .1) && s > 1 && s < 7) frei = false; if (_q.y < bodenHoehe(_q.x, _q.z)) frei = false; }
      if (frei) { this.ziel = { p: q, d }; return; }
    }
  }

  _drehe(richt, rate, dt) {
    _s.copy(richt).addScaledVector(this.hoch, -richt.dot(this.hoch)); if (_s.lengthSq() < 1e-4) return; _s.normalize();
    if (_s.dot(this.blick) < -.98) _s.addScaledVector(_q.crossVectors(this.hoch, this.blick), .3).normalize();
    this.blick.lerp(_s, 1 - Math.exp(-rate * dt)); this.blick.addScaledVector(this.hoch, -this.blick.dot(this.hoch)).normalize();
  }
  _pfoten(dt, art) { this.schrittWeg += this.v.length() * dt; if (this.schrittWeg > .85) { this.schrittWeg = 0; this.ereignis('schritt', this.imWasser ? 'wasser' : art); } }

  /** Überträgt Lage und Haltung auf das Modell. */
  zeige(dt, zeit) {
    const w = this.h.wurzel; _s.crossVectors(this.hoch, this.blick).normalize(); _q.crossVectors(_s, this.hoch); _m4.makeBasis(_s, this.hoch, _q); _qt.setFromRotationMatrix(_m4); w.quaternion.slerp(_qt, 1 - Math.exp(-22 * dt));
    w.position.copy(this.pos);
    const was = this.haltung || (this.modus === 'luft' ? (this.gleitet ? 'gleiten' : 'luft') : this.imWasser ? 'schwimmen' : 'boden');
    this.h.bewege(dt, was, this.v.length(), this.dreh, this.modus === 'luft' ? this.v.y : 0, this.steil, this.ruhe, zeit);
  }
}

/* ---------- Verfolgerkamera ------------------------------------------- */
class Verfolger {
  constructor(kamera) { this.c = kamera; this.yaw = Math.PI; this.neig = .24; this.weit = 3.15; this.ist = 3.15; this.ziel = new V3(); this.hand = 9; this.ruettel = 0; this.neu = true; }
  drehe(dx, dy) { this.yaw -= dx; this.neig = klemme(this.neig + (Einst.invertiert ? -dy : dy), -1.05, 1.3); if (Math.abs(dx) + Math.abs(dy) > .002) this.hand = 0; }
  bewege(dt, sp) {
    this.hand += dt; const wand = sp.steil, tempo = sp.v.length();
    // Selbstlauf: nach kurzer Zeit ohne Handeingabe schwenkt die Kamera hinter das Eichhörnchen
    if (wand > .5 && this.hand > .5 && (tempo > .4 || this.hand < 3)) {
      this.yaw += winkelDiff(this.yaw, Math.atan2(-sp.n.x, -sp.n.z)) * (1 - Math.exp(-3.6 * dt)); this.neig = daempfe(this.neig, sp.v.y > .5 ? -.12 : sp.v.y < -.5 ? .55 : .15, 1.8, dt);
    } else if (tempo > 1.5 && this.hand > 1.1) {
      const h = Math.atan2(sp.blick.x, sp.blick.z), d = winkelDiff(this.yaw, h); if (Math.abs(d) < 2.3 && Math.abs(sp.blick.y) < .8) this.yaw += d * (1 - Math.exp(-(IST_TOUCH ? 1.7 : 1.05) * dt)); this.neig = daempfe(this.neig, .24, .9, dt);
    }
    _q.copy(sp.pos).addScaledVector(sp.hoch, .22); _q.y += .34;
    if (this.neu) { this.ziel.copy(_q); this.neu = false; this.ist = this.weit; }
    const zf = 1 - Math.exp(-(sp.modus === 'luft' ? 11 : 15) * dt); this.ziel.lerp(_q, zf);
    const c = Math.cos(this.neig); _r.set(-Math.sin(this.yaw) * c, Math.sin(this.neig), -Math.cos(this.yaw) * c);
    // Nichts darf zwischen Kamera und Eichhörnchen stehen: Strahl abtasten und notfalls heranrücken
    const soll = this.weit * (innerHeight > innerWidth ? 1.18 : 1) * (1 + klemme(tempo / 14, 0, 1) * .16); let frei = soll;
    for (let s = .5; s <= soll; s += .22) { _s.copy(this.ziel).addScaledVector(_r, s); if (_s.y < bodenHoehe(_s.x, _s.z) + .16 || this._massiv(_s)) { frei = Math.max(.75, s - .28); break; } }
    this.ist = frei < this.ist ? daempfe(this.ist, frei, 26, dt) : daempfe(this.ist, frei, 3.2, dt);
    this.c.position.copy(this.ziel).addScaledVector(_r, this.ist);
    const h = bodenHoehe(this.c.position.x, this.c.position.z) + .14; if (this.c.position.y < h) this.c.position.y = h;
    if (this.c.position.y < WASSER_Y + .15 && h < WASSER_Y) this.c.position.y = WASSER_Y + .15;
    this.c.lookAt(innerHeight > innerWidth ? _s.copy(this.ziel).setY(this.ziel.y - .1 * this.ist) : this.ziel);      // Hochformat: Figur etwas höher im Bild
    if (this.ruettel > .01) { this.ruettel *= Math.exp(-7 * dt); this.c.rotation.z += Math.sin(performance.now() * .05) * .02 * this.ruettel; this.c.position.y += Math.sin(performance.now() * .071) * .05 * this.ruettel; }
    const fov = (innerHeight > innerWidth ? 74 : 60) + klemme(tempo - 6, 0, 6) * 1.6; if (Math.abs(this.c.fov - fov) > .05) { this.c.fov = daempfe(this.c.fov, fov, 5, dt); this.c.updateProjectionMatrix(); }
  }
  _massiv(p) {
    for (const k of Kletter.nahe(p)) {
      if (p.y < k.miny - .3 || p.y > k.maxy + .3) continue;
      if (k.kasten) { _q.copy(p).sub(k.c); if (Math.abs(_q.dot(k.x)) < k.h.x + .18 && Math.abs(_q.dot(k.y)) < k.h.y + .18 && Math.abs(_q.dot(k.z)) < k.h.z + .18) return true; }
      else if (Math.max(k.ra, k.rb) > .2) { _q.copy(p).sub(k.a); const t = klemme(_q.dot(k.ab) / k.l2, 0, 1); if (_q.addScaledVector(k.ab, -t).length() < mische(k.ra, k.rb, t) + .16) return true; }
    }
    return false;
  }
}
