/* =====================================================================
   02 – KLANG
   Alle Geräusche und die Musik entstehen live per WebAudio, es gibt keine
   Tondateien. Browser erlauben Ton erst nach einem Klick, deshalb start().
   ===================================================================== */
const Klang = {
  ctx: null, ton: null, musik: null, rauschen: null, windFilter: null, windPegel: null,
  naechsterTon: 0, schritt: 0, stimmung: 'herbst', naechsterVogel: 4,

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const c = this.ctx = new AC();
      const kompressor = c.createDynamicsCompressor();
      kompressor.connect(c.destination);
      this.ton = c.createGain(); this.ton.connect(kompressor);
      this.musik = c.createGain(); this.musik.connect(kompressor);
      this.pegel();

      // 2 Sekunden weißes Rauschen als Rohstoff für Wind, Rascheln, Graben …
      const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.rauschen = buf;

      // Dauerhafter Wind: tief gefiltertes Rauschen
      const q = c.createBufferSource(); q.buffer = buf; q.loop = true;
      this.windFilter = c.createBiquadFilter(); this.windFilter.type = 'lowpass'; this.windFilter.frequency.value = 380;
      this.windPegel = c.createGain(); this.windPegel.gain.value = .05;
      q.connect(this.windFilter).connect(this.windPegel).connect(this.ton); q.start();

      // Einfacher Hall für die Musik
      const hall = c.createConvolver(), ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
      for (let k = 0; k < 2; k++) { const h = ir.getChannelData(k); for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / h.length, 3); }
      hall.buffer = ir; this.hall = c.createGain(); this.hall.gain.value = .35;
      this.hall.connect(hall).connect(this.musik);
      this.naechsterTon = c.currentTime + .3;
    } catch (e) { this.ctx = null; }
  },
  pegel() {
    if (!this.ctx) return;
    this.ton.gain.value = Einst.ton; this.musik.gain.value = Einst.musik * .5;
  },

  /** Rauschstoß: Basis für Schritte, Blätter, Graben, Flügel. */
  stoss(dauer, laut, freq, guete = 1, typ = 'bandpass', verzug = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + verzug, q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    q.buffer = this.rauschen; f.type = typ; f.frequency.value = freq; f.Q.value = guete;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(laut, t + dauer * .15);
    g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    q.connect(f).connect(g).connect(this.ton); q.start(t, Math.random() * 1.5, dauer + .05);
  },
  /** Ton mit gleitender Höhe: Basis für Pfiffe und Rufe. */
  pfiff(f0, f1, dauer, laut, typ = 'sine', verzug = 0, ziel = null) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + verzug, o = c.createOscillator(), g = c.createGain();
    o.type = typ; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dauer);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(laut, t + Math.min(.02, dauer * .2));
    g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    o.connect(g).connect(ziel || this.ton); o.start(t); o.stop(t + dauer + .05);
  },

  tapp(art) {   // Pfoten: auf Holz heller als auf Laub oder Schnee
    if (art === 'holz') this.stoss(.05, .13, 2100 + Math.random() * 900, 2);
    else if (art === 'schnee') this.stoss(.09, .12, 900 + Math.random() * 300, .8);
    else if (art === 'wasser') this.stoss(.2, .12, 700, .8);
    else this.stoss(.07, .09, 3200 + Math.random() * 1800, .7);
  },
  sprung() { this.stoss(.16, .16, 1500, .7); this.pfiff(420, 760, .09, .035, 'triangle'); },
  landung(holz) { this.stoss(.14, .28, holz ? 700 : 420, 1, 'lowpass'); this.stoss(.3, .14, 4200, .5); },
  nuss(wert) { const f = 620 + wert * 60; this.pfiff(f, f * 1.02, .12, .16, 'triangle'); this.pfiff(f * 1.5, f * 1.52, .2, .12, 'triangle', .07); },
  graben() { this.stoss(.12, .3, 900 + Math.random() * 500, 1.2); },
  fertig() { [523, 659, 784].forEach((f, i) => this.pfiff(f, f, .3, .1, 'triangle', i * .08)); },
  knabbern() { for (let i = 0; i < 5; i++) this.stoss(.04, .16, 2600 + Math.random() * 1200, 3, 'bandpass', i * .1); },
  fund() { [784, 988, 1175, 1568].forEach((f, i) => this.pfiff(f, f, .5, .09, 'sine', i * .1)); },
  haeher() { for (let i = 0; i < 2; i++) { this.stoss(.26, .3, 2100, 5, 'bandpass', i * .34); this.pfiff(1250, 820, .26, .05, 'sawtooth', i * .34); } },
  habicht() { for (let i = 0; i < 4; i++) this.pfiff(2500, 1750, .22, .13, 'triangle', i * .25); },
  fuchs() { this.pfiff(520, 240, .28, .16, 'sawtooth'); this.stoss(.25, .2, 700, 2); },
  katze() { this.pfiff(700, 420, .5, .1, 'sawtooth'); this.stoss(.5, .14, 3000, 1); },
  erwischt() { this.pfiff(900, 180, .4, .2, 'square'); this.stoss(.4, .35, 600, .6); },
  schnuppern() { for (let i = 0; i < 3; i++) this.stoss(.08, .13, 1900, 1.5, 'bandpass', i * .13); },
  platsch() { this.stoss(.5, .35, 900, .5, 'lowpass'); this.stoss(.35, .16, 3000, .6); },
  keckern() { for (let i = 0; i < 6; i++) this.pfiff(1900 - i * 80, 1100, .05, .1, 'square', i * .085); },
  eule() { [[0, .3], [.55, .18], [.8, .6]].forEach(([v, d]) => this.pfiff(370, 340, d, .14, 'sine', v)); },
  klick() { this.pfiff(700, 900, .05, .07, 'triangle'); },

  vogel() {
    const f = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4), l = .012 + Math.random() * .02;
    for (let i = 0; i < n; i++) this.pfiff(f * (1 + Math.random() * .2), f * (.8 + Math.random() * .4), .09, l, 'sine', i * .13);
  },

  /** Leise Zupfmusik aus einer Fünfton-Reihe; im Winter langsamer und in Moll. */
  takt(dt, tempo, nacht) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (this.windPegel) {
      const boe = .5 + .5 * Math.sin(Uni.uZeit.value * .23) * Math.sin(Uni.uZeit.value * .11 + 1);
      this.windPegel.gain.value = .025 + boe * .045 + klemme(tempo / 14, 0, 1) * .06;
      this.windFilter.frequency.value = 260 + boe * 260 + tempo * 40;
    }
    this.naechsterVogel -= dt;
    if (this.naechsterVogel < 0) {
      this.naechsterVogel = (this.stimmung === 'winter' ? 9 : 3) + Math.random() * 7;
      if (nacht) { if (Math.random() < .4) this.eule(); } else this.vogel();
    }
    if (Einst.musik <= 0) { this.naechsterTon = c.currentTime + .1; return; }
    const winter = this.stimmung === 'winter';
    const reihe = winter ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    const grund = winter ? 196 : 220, schlag = winter ? .5 : .32;
    const folge = winter ? [0, -4, -2, -5] : [0, 5, -3, 2];
    if (this.naechsterTon < c.currentTime - 1) this.naechsterTon = c.currentTime + .1;
    while (this.naechsterTon < c.currentTime + .25) {
      const s = this.schritt++, takt = Math.floor(s / 16), wurzel = folge[takt % 4], v = this.naechsterTon - c.currentTime;
      const dicht = (Math.floor(takt / 4) % 3 === 2) ? .25 : .55;        // ruhigere Abschnitte dazwischen
      if (s % 8 === 0) this.zupf(grund / 2 * Math.pow(2, wurzel / 12), .16, v, 1.6);
      if (Math.random() < dicht) {
        const n = reihe[(s * 3 + takt + Math.floor(Math.random() * 2)) % 5] + 12 * Math.floor(Math.random() * 2);
        this.zupf(grund * Math.pow(2, (n + wurzel) / 12), .07 + Math.random() * .04, v, .9);
      }
      this.naechsterTon += schlag * (s % 2 ? .92 : 1.08);                 // leichter Schwung
    }
  },
  zupf(f, laut, verzug, dauer) {
    const c = this.ctx, t = c.currentTime + Math.max(0, verzug), g = c.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(laut, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    g.connect(this.musik); g.connect(this.hall);
    for (const [m, l] of [[1, 1], [2.01, .3], [3.98, .12]]) {
      const o = c.createOscillator(), h = c.createGain(); o.type = 'sine'; o.frequency.value = f * m; h.gain.value = l;
      o.connect(h).connect(g); o.start(t); o.stop(t + dauer + .05);
    }
  }
};
