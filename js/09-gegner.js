/* =====================================================================
   09 – GEGENSPIELER
   Häher (plündert Verstecke, die er gesehen hat), Habicht (stößt herab,
   wenn man ohne Deckung ist), Fuchs (Wald) und Katze (Garten).
   Alle arbeiten als kleine Zustandsautomaten: this.z ist der Zustand,
   this.t die Zeit, die er schon dauert.
   ===================================================================== */

/** Ist die Stelle von oben verdeckt? Im Winter zählen nur Fichten und die Nähe zum Stamm. */
function hatDeckung(p) {
  const winter = Uni.uSchnee.value > .5;
  for (const b of Wald) {
    const d = Math.hypot(b.x - p.x, b.z - p.z); if (d > b.kr) continue;
    if (d < b.r + .9 && p.y < b.y0 + b.h * .9) return true;
    if ((!winter || b.art === 'fichte') && d < b.kr * .85 && p.y < b.y0 + b.h * (b.strauch ? .8 : .84)) return true;
  }
  if (Math.abs(p.x - 60) < 1.6 && Math.abs(p.z + 10) < 1.6) return true;
  return false;
}

class Haeher {
  constructor(szene, r) { this.v = new Vogel('haeher'); szene.add(this.v.wurzel); this.pos = this.v.wurzel.position; this.r = r; this.z = 'sitzt'; this.t = 0; this.opfer = null; this.ziel = new V3(); this.schau = 0; this.angst = 0; }
  aufBaum(nahe, dmin = 5, dmax = 16) {
    const l = Wald.filter(b => { const d = Math.hypot(b.x - nahe.x, b.z - nahe.z); return d > dmin && d < dmax && b.plaetze.length && !b.strauch; }), b = l.length ? l[Math.floor(this.r() * l.length)] : Wald[Math.floor(this.r() * Wald.length)];
    this.ziel.copy(b.plaetze[Math.floor(this.r() * b.plaetze.length)]); this.ziel.y += .22; return this;
  }
  /** Das Spiel meldet: Hier wurde gerade etwas (oder zum Schein nichts) vergraben. */
  sieht(versteck, sp) { if (this.z === 'sitzt' && this.angst <= 0 && this.pos.distanceTo(sp.pos) < 24) { this.opfer = versteck; this.z = 'merkt'; this.t = 0; return true; } return false; }
  bewege(dt, sp, spiel) {
    this.t += dt; this.angst -= dt; const nah = this.pos.distanceTo(sp.pos);
    const fliege = (tempo) => { _s.copy(this.ziel).sub(this.pos); const d = _s.length(); if (d < .25) { this.pos.copy(this.ziel); return true; } const bogen = klemme(d / 6, 0, 1); _s.y += bogen * d * .22; _s.normalize(); this.pos.addScaledVector(_s, Math.min(d, tempo * dt * mische(.45, 1, bogen))); this.schau = Math.atan2(_s.x, _s.z); this.v.bewege(dt, 1, 4.6); return false; };
    if (this.z === 'sitzt' || this.z === 'merkt') {
      this.v.bewege(dt, 0, 0); this.schau += winkelDiff(this.schau, Math.atan2(sp.pos.x - this.pos.x, sp.pos.z - this.pos.z)) * Math.min(1, dt * 3);
      if (nah < 2.2) { this.erschreckt(spiel); }
      else if (this.z === 'merkt' && this.t > 5 && nah > 5) { if (!this.opfer.weg) { this.ziel.set(this.opfer.x, bodenHoehe(this.opfer.x, this.opfer.z) + .24, this.opfer.z); this.z = 'hin'; } else this.z = 'sitzt'; this.t = 0; }
      else if (this.z === 'sitzt' && (this.t > 14 && nah > 26 || this.t > 45)) { this.aufBaum(sp.pos, 8, 20); this.z = 'fliegt'; this.t = 0; }
    } else if (this.z === 'fliegt') { if (fliege(9) || this.t > 14) { this.pos.copy(this.ziel); this.z = 'sitzt'; this.t = 0; if (nah < 25 && this.r() < .5) Klang.haeher(); } }
    else if (this.z === 'hin') { if (nah < 2.6) this.erschreckt(spiel); else if (this.opfer.weg) { this.aufBaum(this.pos); this.z = 'fliegt'; this.t = 0; } else if (fliege(8)) { this.z = 'graebt'; this.t = 0; } }
    else if (this.z === 'graebt') {
      this.v.bewege(dt, 0, 0); this.v.wurzel.rotation.x = Math.max(0, Math.sin(this.t * 9)) * .9;
      if (nah < 2.8) this.erschreckt(spiel);
      else if (this.t > 5.5) { spiel.gepluendert(this.opfer); this.opfer = null; this.v.wurzel.rotation.x = 0; this.angst = 25; this.aufBaum(this.pos, 10, 26); this.z = 'fliegt'; this.t = 0; }
    }
    if (this.z !== 'graebt') this.v.wurzel.rotation.x = 0; this.v.wurzel.rotation.y = this.schau;
  }
  erschreckt(spiel) { Klang.haeher(); if (this.z === 'hin' || this.z === 'graebt') spiel.melde('Verjagt! Der Häher sucht das Weite.', 'gut'); this.opfer = null; this.angst = 30; this.aufBaum(this.pos, 12, 28); this.z = 'fliegt'; this.t = 0; }
}

class Habicht {
  constructor(szene) {
    this.v = new Vogel('habicht'); szene.add(this.v.wurzel); this.pos = this.v.wurzel.position; this.v.wurzel.visible = false; this.z = 'weg'; this.t = 0; this.warte = 60; this.offen = 0; this.von = new V3(); this.nach = new V3();
    this.schatten = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: Tex.fleck, color: 0, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.schatten.rotation.x = -Math.PI / 2; this.schatten.visible = false; szene.add(this.schatten);
  }
  bewege(dt, sp, spiel) {
    this.t += dt; const deck = hatDeckung(sp.pos) || sp.steil > .6;
    if (this.z === 'weg') { this.offen = deck ? Math.max(0, this.offen - dt * .5) : this.offen + dt; this.warte -= dt; if (this.warte < 0 && this.offen > 2.5) { this.z = 'kreist'; this.t = 0; this.v.wurzel.visible = this.schatten.visible = true; Klang.habicht(); spiel.gefahr('Habicht! Unter Bäume oder an einen Stamm!'); } return; }
    if (this.z === 'kreist') {
      const w = this.t * 1.5, h = 15; this.pos.set(sp.pos.x + Math.cos(w) * 7, sp.pos.y + h, sp.pos.z + Math.sin(w) * 7); this.v.wurzel.rotation.set(0, -w, -.35); this.v.bewege(dt, 1, 0);
      const g = mische(6, 2.4, klemme(this.t / 3.6, 0, 1)); this.schatten.scale.set(g, g, 1); this.schatten.material.opacity = klemme(this.t, 0, 1) * .5; this.schatten.position.set(sp.pos.x, bodenHoehe(sp.pos.x, sp.pos.z) + .08, sp.pos.z);
      if (deck) this.sicher = (this.sicher || 0) + dt; else this.sicher = 0;
      if (this.sicher > 1.1) { spiel.melde('Gut versteckt. Der Habicht zieht ab.', 'gut'); this.ab(); }
      else if (this.t > 3.6) { this.z = 'stoesst'; this.t = 0; this.von.copy(this.pos); this.nach.copy(sp.pos).addScaledVector(sp.v, .35); Klang.habicht(); }
    } else if (this.z === 'stoesst') {
      const k = this.t / .85; if (k < .55) this.nach.lerp(_s.copy(sp.pos).addScaledVector(sp.v, .25), 1 - Math.exp(-6 * dt));
      this.pos.lerpVectors(this.von, this.nach, k * k); this.pos.y += .5; _s.copy(this.nach).sub(this.von); this.v.wurzel.rotation.set(klemme(.9 - k * .5, 0, 1), Math.atan2(_s.x, _s.z), 0); this.v.bewege(dt, .55, 0); this.schatten.position.set(this.nach.x, bodenHoehe(this.nach.x, this.nach.z) + .08, this.nach.z);
      if (k >= .9 && this.pos.distanceTo(sp.pos) < 1.5 && !deck) { this.ab(); spiel.erwischt('Habicht'); return; }
      if (k >= 1) { spiel.melde('Daneben! Glück gehabt.', 'gut'); spiel.puff(this.nach, 10, '#c9a26a'); this.ab(); }
    } else if (this.z === 'ab') { this.pos.y += dt * 9; this.pos.x += Math.sin(this.v.wurzel.rotation.y) * dt * 9; this.pos.z += Math.cos(this.v.wurzel.rotation.y) * dt * 9; this.v.wurzel.rotation.x = -.4; this.v.bewege(dt, 1, 2.6); this.schatten.visible = false; if (this.t > 4) { this.z = 'weg'; this.v.wurzel.visible = false; } }
  }
  ab() { this.z = 'ab'; this.t = 0; this.offen = 0; this.sicher = 0; this.warte = 45 + Math.random() * 45; }
}

/** Fuchs und Katze teilen sich Wahrnehmung, Verfolgung und Wegsuche. */
class Jaeger {
  constructor(szene, fuchs, r) { this.f = fuchs; this.v = new Vierbeiner(fuchs); szene.add(this.v.wurzel); this.pos = new V3(); this.yaw = 0; this.tempo = 0; this.z = 'streift'; this.t = 0; this.r = r; this.ziel = new V3(); this.pause = 0; this.setze(); }
  setze() { if (this.f) this.pos.set(-10, 0, -60); else this.pos.set(-13, 0, 53); this.pos.y = bodenHoehe(this.pos.x, this.pos.z); this.z = 'streift'; this.pause = 3; this.neuesZiel(); }
  erlaubt(x, z) {
    const drin = Math.abs(x - GARTEN.x) < GARTEN.b - .8 && Math.abs(z - GARTEN.z) < GARTEN.t - .8; if (!this.f) return drin;
    return !(Math.abs(x - GARTEN.x) < GARTEN.b + 1 && Math.abs(z - GARTEN.z) < GARTEN.t + 1) && Math.hypot(x, z) < WELT_R - 2 && bodenHoehe(x, z) > WASSER_Y - .1;
  }
  neuesZiel() { for (let i = 0; i < 30; i++) { if (this.f) { const w = this.r() * TAU, d = 15 + this.r() * 25; this.ziel.set(this.pos.x + Math.cos(w) * d, 0, this.pos.z + Math.sin(w) * d); } else this.ziel.set(GARTEN.x + (this.r() - .5) * 2 * (GARTEN.b - 2), 0, GARTEN.z + (this.r() - .5) * 2 * (GARTEN.t - 2)); if (this.erlaubt(this.ziel.x, this.ziel.z) && (!this.f || Math.hypot(this.ziel.x, this.ziel.z) > 13)) return; } }
  bewege(dt, sp, spiel, zeit) {
    this.t += dt; const dx = sp.pos.x - this.pos.x, dz = sp.pos.z - this.pos.z, d = Math.hypot(dx, dz), hoch = sp.pos.y - bodenHoehe(sp.pos.x, sp.pos.z), unten = hoch < (this.f ? 1.25 : 1.5) && !sp.imWasser;
    const winter = Uni.uSchnee.value > .5, sicht = (this.f ? 10.5 : 8) + (sp.rennt ? 3 : sp.v.length() < .5 ? -3 : 0), erreichbar = unten && this.erlaubt(sp.pos.x, sp.pos.z);
    let soll = 0, zx = 0, zz = 0, lauert = false;
    if (this.z === 'streift') {
      if (this.pause > 0) this.pause -= dt; else { zx = this.ziel.x - this.pos.x; zz = this.ziel.z - this.pos.z; soll = this.f ? 2.3 : 1.5; if (Math.hypot(zx, zz) < 1.2 || this.t > 22) { this.neuesZiel(); this.t = 0; this.pause = this.r() * (this.f ? 3 : 7); } }
      if (d < sicht && erreichbar && spiel.schutz <= 0) { this.z = 'lauert'; this.t = 0; spiel.gefahr(this.f ? 'Ein Fuchs! Rauf auf einen Baum!' : 'Die Katze hat dich gesehen! Hoch mit dir!'); this.f ? Klang.fuchs() : Klang.katze(); }
    } else if (this.z === 'lauert') { zx = dx; zz = dz; soll = 1.3; lauert = true; if (!erreichbar && this.t > 1.5) { this.z = 'schaut'; this.t = 0; } else if (this.t > (this.f ? .75 : 1.1)) { this.z = 'jagt'; this.t = 0; } }
    else if (this.z === 'jagt') {
      zx = dx; zz = dz; soll = (this.f ? 7.3 : 8.1) * (winter ? .93 : 1);
      if (d < (this.f ? 1.15 : 1) && unten && spiel.schutz <= 0) { this.z = 'streift'; this.pause = 6; this.neuesZiel(); spiel.erwischt(this.f ? 'Fuchs' : 'Katze'); return; }
      if (!erreichbar || d > 24) { this.z = 'schaut'; this.t = 0; } else if (this.t > (this.f ? 9 : 4.5)) { this.z = 'streift'; this.pause = 3; this.neuesZiel(); this.t = 0; }
    } else if (this.z === 'schaut') { this.yaw += winkelDiff(this.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 4); if (erreichbar && d < sicht && this.t > .6) { this.z = 'jagt'; this.t = 0; } else if (this.t > 5) { this.z = 'streift'; this.neuesZiel(); this.t = 0; } }
    if (soll) {
      this.yaw += klemme(winkelDiff(this.yaw, Math.atan2(zx, zz)), -4.5 * dt, 4.5 * dt); this.tempo = daempfe(this.tempo, soll, 5, dt);
      const nx = this.pos.x + Math.sin(this.yaw) * this.tempo * dt, nz = this.pos.z + Math.cos(this.yaw) * this.tempo * dt;
      if (this.erlaubt(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } else if (this.erlaubt(nx, this.pos.z)) { this.pos.x = nx; if (this.z === 'streift') this.neuesZiel(); } else if (this.erlaubt(this.pos.x, nz)) { this.pos.z = nz; if (this.z === 'streift') this.neuesZiel(); } else { this.tempo = 0; if (this.z === 'streift') this.neuesZiel(); else if (this.t > 2) { this.z = 'schaut'; this.t = 0; } }
    } else this.tempo = daempfe(this.tempo, 0, 7, dt);
    // Nicht durch Stämme und Mauern laufen
    _q.set(this.pos.x, bodenHoehe(this.pos.x, this.pos.z) + .55, this.pos.z); Kletter.feld(_q, _G); if (_G.k && _G.d < .5 && (_G.k.kasten || Math.max(_G.k.ra, _G.k.rb) > .1)) { this.pos.x += _G.n.x * (.5 - _G.d); this.pos.z += _G.n.z * (.5 - _G.d); }
    this.pos.y = bodenHoehe(this.pos.x, this.pos.z); const w = this.v.wurzel; w.position.copy(this.pos); w.rotation.y = this.yaw; w.visible = Math.hypot(dx, dz) < 70; if (w.visible) this.v.bewege(dt, this.tempo, lauert, zeit);
  }
}
