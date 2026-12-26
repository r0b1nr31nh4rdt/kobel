/* =====================================================================
   07 – TIERE
   Kein Modell kommt aus einer Datei. Jedes Tier wird aus Kugeln und Kegeln
   (gebunden an Knochen) beschrieben, weich verschmolzen, in ein Netz
   verwandelt und bekommt Fell aus mehreren durchscheinenden Schalen.
   Körperachsen im Ruhezustand: +z Nase, +y Rücken, ±x Seiten.
   Drehsinn um x: positiv = Nase runter / Bein nach hinten / Schwanz hoch.
   ===================================================================== */

/** Surface Nets: macht aus einer Abstandsfunktion ein glattes Dreiecksnetz. */
function netzAusFeld(feld, min, max, zelle) {
  const nx = Math.ceil((max.x - min.x) / zelle) + 1, ny = Math.ceil((max.y - min.y) / zelle) + 1, nz = Math.ceil((max.z - min.z) / zelle) + 1;
  const w = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) w[I(i, j, k)] = feld(min.x + i * zelle, min.y + j * zelle, min.z + k * zelle);
  const nr = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0, innen = 0;
    const e = [w[I(i, j, k)], w[I(i + 1, j, k)], w[I(i, j + 1, k)], w[I(i + 1, j + 1, k)], w[I(i, j, k + 1)], w[I(i + 1, j, k + 1)], w[I(i, j + 1, k + 1)], w[I(i + 1, j + 1, k + 1)]];
    for (let q = 0; q < 8; q++) if (e[q] < 0) innen++;
    if (innen === 0 || innen === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [a | 1, a | 2, a | 4]) if (b !== a && (e[a] < 0) !== (e[b] < 0)) {
      const t = e[a] / (e[a] - e[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    nr[I(i, j, k)] = pos.length / 3; pos.push(min.x + (i + sx / n) * zelle, min.y + (j + sy / n) * zelle, min.z + (k + sz / n) * zelle);
  }
  const vier = (a, b, c, d, um) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; um ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = w[I(i, j, k)] < 0;
    if (s !== w[I(i + 1, j, k)] < 0) vier(nr[I(i, j - 1, k - 1)], nr[I(i, j, k - 1)], nr[I(i, j, k)], nr[I(i, j - 1, k)], !s);
    if (s !== w[I(i, j + 1, k)] < 0) vier(nr[I(i - 1, j, k - 1)], nr[I(i - 1, j, k)], nr[I(i, j, k)], nr[I(i, j, k - 1)], !s);
    if (s !== w[I(i, j, k + 1)] < 0) vier(nr[I(i - 1, j - 1, k)], nr[I(i, j - 1, k)], nr[I(i, j, k)], nr[I(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/**
 * Baut ein Tier mit Haut, Knochen und Fell.
 * plan.knochen: { name: [elternteil, [x,y,z]] }
 * plan.teile:   [knochen, [x,y,z], [rx,ry,rz]]            Ellipsoid
 *               [knochen, [ax,ay,az], [bx,by,bz], ra, rb]  Kegelstumpf
 * plan.farbe(p, n, c): setzt die Fellfarbe c, gibt die Felllänge zurück
 */
function baueTier(plan, schalen) {
  const namen = Object.keys(plan.knochen), bones = namen.map(n => { const b = new THREE.Bone(); b.name = n; return b; }), nach = {}, welt = {};
  namen.forEach((n, i) => { nach[n] = bones[i]; const [e, p] = plan.knochen[n]; welt[n] = p; if (e) { nach[e].add(bones[i]); bones[i].position.set(p[0] - welt[e][0], p[1] - welt[e][1], p[2] - welt[e][2]); } else bones[i].position.set(...p); });
  const T = plan.teile.map(t => t.length === 3
    ? { b: namen.indexOf(t[0]), e: true, c: t[1], r: t[2], rm: Math.min(...t[2]) }
    : { b: namen.indexOf(t[0]), a: t[1], d: [t[2][0] - t[1][0], t[2][1] - t[1][1], t[2][2] - t[1][2]], ra: t[3], rb: t[4] });
  for (const t of T) if (!t.e) t.l2 = t.d[0] ** 2 + t.d[1] ** 2 + t.d[2] ** 2;
  const dist = (t, x, y, z) => {
    if (t.e) { const ax = (x - t.c[0]) / t.r[0], ay = (y - t.c[1]) / t.r[1], az = (z - t.c[2]) / t.r[2], k = Math.sqrt(ax * ax + ay * ay + az * az); return (k - 1) * t.rm; }
    const px = x - t.a[0], py = y - t.a[1], pz = z - t.a[2], u = klemme((px * t.d[0] + py * t.d[1] + pz * t.d[2]) / t.l2, 0, 1);
    return Math.hypot(px - t.d[0] * u, py - t.d[1] * u, pz - t.d[2] * u) - mische(t.ra, t.rb, u);
  };
  const K = plan.weich || 42;
  const feld = (x, y, z) => { let s = 0; for (const t of T) { const d = dist(t, x, y, z); if (d < .25) s += Math.exp(-K * d); } return s ? -Math.log(s) / K : .3; };
  const g0 = netzAusFeld(feld, new V3(...plan.min), new V3(...plan.max), plan.zelle);
  const P = g0.attributes.position, N = g0.attributes.normal, n = P.count, S = schalen;
  const pos = new Float32Array(n * 3 * S), nor = new Float32Array(n * 3 * S), col = new Float32Array(n * 3 * S), si = new Uint8Array(n * 4 * S), sw = new Float32Array(n * 4 * S), fell = new Float32Array(n * 2 * S);
  const p = new V3(), nn = new V3(), c = new THREE.Color(), laenge = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i); nn.fromBufferAttribute(N, i);
    laenge[i] = plan.farbe(p, nn, c);
    // Knochengewichte: je näher ein Körperteil, desto stärker zieht sein Knochen
    const g = new Map(); for (const t of T) { const w = Math.exp(-(plan.steif || 30) * Math.max(-.02, dist(t, p.x, p.y, p.z))); g.set(t.b, Math.max(g.get(t.b) || 0, w)); }
    const l = [...g].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((a, b) => a + b[1], 0);
    for (let s = 0; s < S; s++) {
      const o = s * n + i; pos.set([p.x, p.y, p.z], o * 3); nor.set([nn.x, nn.y, nn.z], o * 3); col.set([c.r, c.g, c.b], o * 3);
      for (let q = 0; q < 4; q++) { si[o * 4 + q] = l[q] ? l[q][0] : 0; sw[o * 4 + q] = l[q] ? l[q][1] / sum : 0; }
      fell[o * 2] = S > 1 ? s / (S - 1) : 0; fell[o * 2 + 1] = laenge[i];
    }
  }
  const ix0 = g0.index.array, ix = new Uint32Array(ix0.length * S);
  for (let s = 0; s < S; s++) for (let i = 0; i < ix0.length; i++) ix[s * ix0.length + i] = ix0[i] + s * n;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setAttribute('aFell', new THREE.BufferAttribute(fell, 2)); geo.setIndex(new THREE.BufferAttribute(ix, 1));
  const netz = new THREE.SkinnedMesh(geo, fellMaterial(plan.strich || 95)); netz.frustumCulled = false; netz.receiveShadow = true;
  const gruppe = new THREE.Group(); netz.add(bones[0]); netz.bind(new THREE.Skeleton(bones)); gruppe.add(netz);
  // Schatten wirft nur die innerste Schale
  const gs = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'skinIndex', 'skinWeight']) gs.setAttribute(a, geo.attributes[a]); gs.setIndex(new THREE.BufferAttribute(ix.slice(0, ix0.length), 1));
  const schatten = new THREE.SkinnedMesh(gs, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); schatten.castShadow = true; schatten.frustumCulled = false; schatten.bind(netz.skeleton, netz.bindMatrix); gruppe.add(schatten);
  const ruhe = {}; for (const b of bones) ruhe[b.name] = b.position.clone();
  return { gruppe, netz, k: nach, ruhe, welt, pose: {}, phase: 0 };
}

const FellMats = {};
function fellMaterial(strich) {
  if (FellMats[strich]) return FellMats[strich];
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, Uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFell; varying vec3 vRuhe; varying float vH; varying float vL; uniform float uZeit;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vRuhe = position; vH = aFell.x; vL = aFell.y;
        { float h = aFell.x; vec3 strich = vec3(0.,-.35,-1.)*h*h*.75 + vec3(sin(uZeit*5.+position.z*9.),0.,0.)*h*h*.06;
          transformed += normalize(normal + strich)*aFell.y*h; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRuhe; varying float vH; varying float vL; uniform vec3 uSonnenfarbe; ${GLSL_RAUSCH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = vRuhe*${strich.toFixed(1)}; vec3 zi = floor(q); float z = rnd3(zi*.731+3.1); float mitte = length(fract(q)-.5);
          if (vH > .01 && (z < vH*.92 || mitte > .72-.42*vH || vL < .004)) discard;
          float str = rauschen3(vRuhe*vec3(34.,34.,12.));
          diffuseColor.rgb *= mix(.5, 1.12, vH)*(.82+.36*str)*(.9+.2*z); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float rand = 1.-abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb*uSonnenfarbe*pow(rand,2.5)*.35*vH + diffuseColor.rgb*(.05+.13*uSonnenfarbe); }`);
  };
  return FellMats[strich] = m;
}
/** Glatte Einzelteile (Augen, Nase, Barthaare) an einem Knochen. pos in Ruhekoordinaten. */
function anhaengen(tier, knochen, geo, farb, pos, opt = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: farb, shininess: opt.glanz || 10, specular: opt.glanz ? 0xffffff : 0x111111, side: opt.beide ? THREE.DoubleSide : THREE.FrontSide }));
  const w = tier.welt[knochen]; m.position.set(pos[0] - w[0], pos[1] - w[1], pos[2] - w[2]); tier.k[knochen].add(m); return m;
}
/** Zieht alle Knochen weich zu einer Zielhaltung. ziel = { knochen: [rx, ry, rz] } */
function halte(tier, ziel, rate, dt) {
  const f = 1 - Math.exp(-rate * dt);
  for (const n in tier.k) { const b = tier.k[n].rotation, z = ziel[n] || NULL3; b.x += (z[0] - b.x) * f; b.y += (z[1] - b.y) * f; b.z += (z[2] - b.z) * f; }
}
const NULL3 = [0, 0, 0];

/* ---------- Das Eichhörnchen ------------------------------------------ */
const SCHWANZ_N = 9;
function planHoernchen() {
  const k = {
    huefte: [null, [0, .36, -.24]], ruecken: ['huefte', [0, .39, -.04]], brust: ['ruecken', [0, .39, .15]], hals: ['brust', [0, .45, .26]], kopf: ['hals', [0, .53, .34]]
  };
  for (const [s, v] of [['L', 1], ['R', -1]]) {
    k['ohr' + s] = ['kopf', [v * .075, .64, .345]];
    k['arm' + s] = ['brust', [v * .095, .33, .19]]; k['unterarm' + s] = ['arm' + s, [v * .108, .2, .15]]; k['pfote' + s] = ['unterarm' + s, [v * .1, .05, .19]];
    k['bein' + s] = ['huefte', [v * .12, .32, -.25]]; k['schenkel' + s] = ['bein' + s, [v * .155, .19, -.13]]; k['fuss' + s] = ['schenkel' + s, [v * .15, .055, -.27]];
  }
  const teile = [
    ['huefte', [0, .34, -.27], [.175, .185, .2]], ['ruecken', [0, .355, -.06], [.155, .165, .22]], ['brust', [0, .375, .13], [.13, .15, .16]],
    ['hals', [0, .43, .22], [0, .5, .3], .115, .1], ['kopf', [0, .55, .38], [.118, .112, .128]], ['kopf', [0, .515, .48], [.062, .056, .085]],
    ['kopf', [.05, .52, .43], [.06, .055, .065]], ['kopf', [-.05, .52, .43], [.06, .055, .065]]
  ];
  for (const [s, v] of [['L', 1], ['R', -1]]) teile.push(
    ['ohr' + s, [v * .072, .635, .35], [v * .098, .765, .32], .034, .013], ['ohr' + s, [v * .058, .64, .365], [v * .098, .75, .325], .02, .01],
    ['arm' + s, [v * .085, .33, .18], [v * .108, .2, .15], .06, .036], ['unterarm' + s, [v * .108, .2, .15], [v * .1, .055, .19], .035, .024], ['pfote' + s, [v * .1, .032, .2], [v * .1, .024, .25], .027, .022],
    ['bein' + s, [v * .125, .27, -.24], [.082, .14, .15]], ['bein' + s, [v * .14, .24, -.2], [v * .155, .19, -.13], .07, .05], ['schenkel' + s, [v * .155, .19, -.13], [v * .15, .06, -.27], .048, .028],
    ['fuss' + s, [v * .15, .034, -.27], [v * .155, .026, -.08], .03, .027]);
  const rot = new THREE.Color('#ad5220'), dunkel = new THREE.Color('#743012'), hell = new THREE.Color('#fbf1e2'), pfote = new THREE.Color('#8f3c14');
  return {
    knochen: k, teile, min: [-.3, -.03, -.55], max: [.3, .84, .62], zelle: .0185, weich: 46, steif: 34, strich: 92,
    farbe(p, n, c) {
      c.copy(rot).lerp(dunkel, weich(.45, .62, p.y) * weich(.1, -.3, p.z) * .4 + weich(.02, 0, Math.abs(p.x) - .04) * .25 * weich(.3, .9, n.y));
      let l = .052;
      // weißer Bauch, Kehle und Wangenunterseite mit weicher Kante
      const bauch = weich(-.1, -.62, n.y + Math.abs(p.x) * 1.6) * weich(-.42, -.2, p.z) * weich(.1, .22, p.y), kehle = weich(.47, .4, p.y) * weich(.17, .27, p.z) * weich(.1, .055, Math.abs(p.x)) * weich(.18, .26, p.y);
      const maul = weich(.515, .475, p.y) * weich(.32, .4, p.z);
      c.lerp(hell, klemme(Math.max(bauch, kehle, maul), 0, 1));
      const bein = weich(.17, .06, p.y); c.lerp(pfote, bein); l = mische(l, .012, bein);
      if (p.z > .44) l *= mische(1, .16, weich(.44, .52, p.z));
      if (p.y > .655) { l = .016; c.lerp(dunkel, .55); if (n.z > .35) c.lerp(new THREE.Color('#d9a184'), .6); }
      // heller Augenring
      const a = Math.hypot(Math.abs(p.x) - .098, (p.y - .575), (p.z - .425)); if (a < .075) { c.lerp(hell, weich(.062, .052, a) * .6); l *= weich(.05, .085, a) * .5; }
      return l;
    }
  };
}
function planSchwanz() {
  // Der Schwanz ist ein eigenes Tier: eine Knochenkette mit sehr langem Fell
  const k = {}, teile = [], L = 1.12, r = [.035, .05, .062, .07, .074, .074, .07, .058, .04];
  for (let i = 0; i < SCHWANZ_N; i++) { k['s' + i] = [i ? 's' + (i - 1) : null, [0, 0, -L * i / SCHWANZ_N]]; teile.push(['s' + i, [0, 0, -L * i / SCHWANZ_N], [0, 0, -L * (i + 1) / SCHWANZ_N], r[i], i < 8 ? r[i + 1] : .022]); }
  const rot = new THREE.Color('#a34a1c'), dunkel = new THREE.Color('#6b2b10'), hell = new THREE.Color('#d07a38');
  return { knochen: k, teile, min: [-.12, -.12, -1.2], max: [.12, .12, .08], zelle: .021, weich: 60, steif: 60, strich: 74,
    farbe(p, n, c) { const t = -p.z / L; c.copy(rot).lerp(hell, weich(.25, .9, Math.abs(n.x)) * .5).lerp(dunkel, weich(.3, 1, n.y) * .35 + weich(.75, 1, t) * .4); return mische(.05, .165, weich(0, .3, t)) * mische(1, .8, weich(.85, 1, t)) * (.72 + .5 * Math.abs(n.x)); } };
}
const GR = .62;     // Maßstab: Körperlänge des Eichhörnchens in der Welt

class Hoernchen {
  constructor() {
    const S = Stufe.schalen;
    this.t = baueTier(planHoernchen(), S); this.s = baueTier(planSchwanz(), S + 3);
    this.t.k.huefte.add(this.s.gruppe); this.s.gruppe.position.set(0, .05, -.15); this.s.gruppe.scale.setScalar(1.02);
    this.wurzel = new THREE.Group(); this.innen = new THREE.Group(); this.innen.scale.setScalar(GR); this.innen.add(this.t.gruppe); this.wurzel.add(this.innen);
    const auge = new THREE.SphereGeometry(1, 16, 12);
    this.augen = [];
    for (const v of [1, -1]) {
      const a = anhaengen(this.t, 'kopf', auge, '#120a07', [v * .101, .575, .432], { glanz: 160 }); a.scale.set(.036, .046, .046); this.augen.push(a);
      const g = new THREE.Mesh(auge, new THREE.MeshBasicMaterial({ color: '#ffffff' })); g.scale.setScalar(.2); g.position.set(v * .78, .48, .42); a.add(g);
      // Pinselohren
      for (let i = 0; i < 6; i++) { const h = new THREE.ConeGeometry(.007, .1, 4); h.translate(0, .05, 0); const m = anhaengen(this.t, 'ohr' + (v > 0 ? 'L' : 'R'), h, '#4a1c0a', [v * (.094 + (i % 3) * .005), .755, .322 - (i % 2) * .008]); m.rotation.set(-.2 + (i % 3) * .13, 0, -v * (.05 + i * .06)); }
      // Barthaare
      const b = []; for (let i = 0; i < 5; i++) { const y = .505 + (i - 2) * .008, x = v * .05; b.push(x, y, .52, x + v * .17, y + (i - 2) * .025 + .01, .48 + i * .012); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); const w = this.t.welt.kopf, l = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: '#2a1a12', transparent: true, opacity: .55 })); l.position.set(-w[0], -w[1], -w[2]); this.t.k.kopf.add(l);
    }
    const nase = anhaengen(this.t, 'kopf', auge, '#3a1a14', [0, .528, .562], { glanz: 60 }); nase.scale.set(.02, .015, .014);
    // Nuss im Maul
    this.nuss = anhaengen(this.t, 'kopf', auge, '#a5662c', [0, .478, .575], { glanz: 25 }); this.nuss.scale.set(.052, .05, .052); this.nuss.visible = false;
    this.zustand = 'steht'; this.phase = 0; this.blinzeln = 2; this.feder = { hoch: 0, vh: 0, seit: 0, vs: 0 }; this.hocken = 0;
  }
  /**
   * Bewegt das Skelett. was: 'boden' | 'luft' | 'gleiten' | 'graben' | 'essen' | 'schnuppern' | 'schwimmen' | 'schlaf'
   * v = Tempo, dreh = Drehgeschwindigkeit, vy = Steigen/Fallen, steil = 1 am Stamm, ruhe = Sekunden ohne Bewegung
   */
  bewege(dt, was, v, dreh, vy, steil, ruhe, zeit) {
    const z = {}, set = (n, x, y = 0, w = 0) => { z[n] = [x, y, w]; };
    let hoehe = 0, rate = 14, schwanz = [], federn = 0;
    const lauf = was === 'boden' && v > .25, renn = weich(2.2, 5, v);
    if (lauf || was === 'schwimmen') {
      // Galopp: Vorder- und Hinterpaar abwechselnd, der Rücken federt mit. Langsam: Kreuzgang.
      this.phase += dt * (was === 'schwimmen' ? 11 : mische(9 + v * 2.2, 8.5 + v * 1.55, renn)); const p = this.phase, s = Math.sin(p), c = Math.cos(p);
      const wv = mische(.5, 1.05, renn), wh = mische(.42, .98, renn), vL = mische(0, .28, renn), vR = mische(Math.PI, -.12, renn);
      set('ruecken', mische(.02, .02 - s * .3, renn)); set('brust', mische(0, .05 - s * .2, renn)); set('huefte', mische(0, .1 + s * .24, renn));
      set('hals', mische(-.1, -.12 + s * .16, renn)); set('kopf', mische(.06, .08 + s * .1, renn));
      for (const [sd, w] of [['L', vL], ['R', vR]]) {
        const q = Math.sin(p + w), h = Math.sin(p + w + mische(Math.PI, 2.6, renn));
        set('arm' + sd, -.05 - q * wv); set('unterarm' + sd, -.25 - Math.max(0, Math.cos(p + w)) * -.0 - Math.max(0, Math.cos(p + w)) * .9 * wv); set('pfote' + sd, .25 + Math.max(0, Math.cos(p + w)) * .7);
        set('bein' + sd, .1 - h * wh); set('schenkel' + sd, .05 + Math.max(0, Math.cos(p + w + 2.6)) * .7 * wh); set('fuss' + sd, -.05 + h * .55 * wh);
      }
      hoehe = Math.abs(s) * .07 * renn + (was === 'schwimmen' ? -.12 : 0); rate = 30;
      const w = Math.sin(p - 1) * .07 * renn; schwanz = [.42 + w, .1, .02, -.05, -.08 + w, -.1, -.08, -.05, 0].map(a => a * mische(1.6, 1, renn));
    } else if (was === 'luft' || was === 'gleiten') {
      const g = was === 'gleiten' ? 1 : 0, st = weich(3, -4, vy);
      set('huefte', .05); set('ruecken', -.1); set('hals', -.15 - st * .1); set('kopf', .05);
      for (const [sd, w] of [['L', 1], ['R', -1]]) {
        set('arm' + sd, mische(-1.15, -.75, st), 0, w * mische(.25, 1.0, g)); set('unterarm' + sd, -.25); set('pfote' + sd, .1);
        set('bein' + sd, mische(1.0, .15, st), 0, w * mische(.12, .9, g)); set('schenkel' + sd, .35); set('fuss' + sd, mische(.7, -.2, st));
      }
      schwanz = g ? [.25, .05, 0, 0, 0, 0, 0, .05, .08] : [.3, .08, .05, 0, -.03, -.05, -.05, 0, 0]; rate = 11;
      if (g) hoehe = Math.sin(zeit * 21) * .008;
    } else {
      // Sitzen: Oberkörper richtet sich auf, Schwanz legt sich als S an den Rücken
      const essen = was === 'essen', grab = was === 'graben', schnup = was === 'schnuppern';
      this.hocken = daempfe(this.hocken, (grab || schnup || steil > .5) ? 0 : (essen || ruhe > .9 ? 1 : 0), 7, dt); const h = this.hocken;
      const atem = Math.sin(zeit * 3.2) * .02, um = Math.sin(zeit * .7) * Math.sin(zeit * .31) * (essen ? .1 : .7);
      set('huefte', -.95 * h); set('ruecken', .1 * h + atem); set('brust', .22 * h + atem); set('hals', .28 * h - .1 * (1 - h) - (steil > .5 ? .35 : 0), um * .4);
      set('kopf', .3 * h + (essen ? .12 + Math.sin(zeit * 26) * .035 : 0), um * .6, um * .12);
      const kn = essen ? Math.sin(zeit * 13) * .06 : 0;
      for (const [sd, w] of [['L', 1], ['R', -1]]) {
        set('arm' + sd, mische(0, -.1, h) + kn, 0, -w * .16 * h); set('unterarm' + sd, -1.5 * h - kn * 2 - (essen ? .45 : 0), 0, -w * .3 * h); set('pfote' + sd, .75 * h);
        set('bein' + sd, .72 * h); set('schenkel' + sd, .12 * h); set('fuss' + sd, .11 * h);
        if (steil > .5) { set('arm' + sd, -.5, 0, w * .45); set('unterarm' + sd, .1); set('bein' + sd, .35, 0, w * .4); set('fuss' + sd, .3); }
      }
      hoehe = -.105 * h;
      if (grab) { const q = zeit * 24; set('huefte', -.1); set('ruecken', .3); set('brust', .35); set('hals', .1); set('kopf', .3); set('armL', -.35 + Math.sin(q) * .5); set('armR', -.35 - Math.sin(q) * .5); set('unterarmL', -.4 + Math.cos(q) * .4); set('unterarmR', -.4 - Math.cos(q) * .4); rate = 26; }
      if (schnup) { set('huefte', -.05); set('ruecken', .22); set('brust', .3); set('hals', .35 + Math.sin(zeit * 17) * .05, Math.sin(zeit * 4) * .3); set('kopf', .1); set('armL', -.35); set('armR', -.35); }
      schwanz = [mische(.55, 2.05, h), mische(.35, .25, h), mische(.25, .1, h), mische(.1, 0, h), mische(-.1, -.12, h), mische(-.22, -.3, h), mische(-.3, -.55, h), mische(-.32, -.6, h), mische(-.3, -.5, h)];
      federn = Math.sin(zeit * 1.7) * .03; if (rate < 20) rate = 9;
    }
    halte(this.t, z, rate, dt);
    this.innen.position.y = daempfe(this.innen.position.y, hoehe * GR, 22, dt);
    // Schwanz: gedämpfte Feder, hinkt Drehungen und Sprüngen hinterher
    const f = this.feder, zh = klemme(-vy * .045, -.35, .35), zs = klemme(-dreh * .06, -.35, .35);
    f.vh += ((zh - f.hoch) * 90 - f.vh * 11) * dt; f.hoch += f.vh * dt; f.vs += ((zs - f.seit) * 90 - f.vs * 11) * dt; f.seit += f.vs * dt;
    const q = 1 - Math.exp(-(lauf ? 16 : 9) * dt);
    for (let i = 0; i < SCHWANZ_N; i++) {
      const b = this.s.k['s' + i].rotation, sp = i / SCHWANZ_N;
      b.x += ((schwanz[i] || 0) + federn * sp * 2 + f.hoch * .5 * sp + (i === 0 ? f.hoch * .5 : 0) - b.x) * q;
      b.y += (f.seit * (.3 + sp) + Math.sin(zeit * 2.1 - i * .5) * .035 * sp - b.y) * q;
    }
    // Blinzeln und Ohrenzucken
    this.blinzeln -= dt; if (this.blinzeln < 0) this.blinzeln = 1.5 + Math.random() * 4;
    const zu = was === 'schlaf' || this.blinzeln < .09 ? .12 : 1; for (const a of this.augen) a.scale.y = .046 * zu;
    const oz = Math.sin(zeit * 1.3) > .96 ? Math.sin(zeit * 40) * .25 : 0; this.t.k.ohrL.rotation.x += oz; this.t.k.ohrR.rotation.x += (lauf || was === 'luft' ? -.5 * renn : 0) * .2;
  }
}

/* ---------- Fuchs und Katze: gleicher Bauplan, andere Maße ------------ */
function planVierbeiner(fuchs) {
  const f = fuchs ? 1 : 0, k = { huefte: [null, [0, .62, -.42]], ruecken: ['huefte', [0, .64, -.08]], brust: ['ruecken', [0, .63, .28]], hals: ['brust', [0, .72, .46]], kopf: ['hals', [0, .88, .62]] };
  for (let i = 0; i < 6; i++) k['s' + i] = [i ? 's' + (i - 1) : 'huefte', [0, .66, -.6 - i * .15]];
  for (const [s, v] of [['L', 1], ['R', -1]]) {
    k['arm' + s] = ['brust', [v * .12, .54, .34]]; k['unterarm' + s] = ['arm' + s, [v * .12, .32, .3]]; k['pfote' + s] = ['unterarm' + s, [v * .12, .06, .33]];
    k['bein' + s] = ['huefte', [v * .13, .56, -.45]]; k['schenkel' + s] = ['bein' + s, [v * .14, .34, -.36]]; k['fuss' + s] = ['schenkel' + s, [v * .13, .14, -.54]]; }
  const teile = [['huefte', [0, .61, -.42], [.16, .17, .22]], ['ruecken', [0, .62, -.08], [.15, .16, .32]], ['brust', [0, .6, .28], [.155, .19, .22]], ['hals', [0, .68, .4], [0, .86, .58], .13, .11],
    ['kopf', [0, .9, .66], [.125, .115, .13]], ['kopf', [0, .86, .76], [0, .835, fuchs ? .98 : .82], fuchs ? .07 : .068, fuchs ? .028 : .05]];
  for (let i = 0; i < 6; i++) teile.push(['s' + i, [0, .66, -.6 - i * .15], [0, .66, -.75 - i * .15], fuchs ? [.05, .075, .1, .11, .1, .07][i] : .035, fuchs ? [.075, .1, .11, .1, .07, .03][i] : .032]);
  for (const [s, v] of [['L', 1], ['R', -1]]) teile.push(['kopf', [v * .075, .96, .63], [v * .1, fuchs ? 1.14 : 1.08, .61], .05, .012], ['arm' + s, [v * .11, .54, .33], [v * .12, .32, .3], .075, .046], ['unterarm' + s, [v * .12, .32, .3], [v * .12, .06, .33], .043, .034], ['pfote' + s, [v * .12, .035, .33], [v * .12, .03, .4], .038, .034],
    ['bein' + s, [v * .12, .54, -.44], [v * .14, .34, -.36], .115, .06], ['schenkel' + s, [v * .14, .34, -.36], [v * .13, .14, -.54], .052, .032], ['fuss' + s, [v * .13, .14, -.54], [v * .13, .035, -.45], .032, .036]);
  const C = (h) => new THREE.Color(h), a = C(fuchs ? '#c05a1a' : '#4d4a48'), b = C(fuchs ? '#f4ead9' : '#f1ece4'), d = C(fuchs ? '#231712' : '#2c2a2a');
  return { knochen: k, teile, min: [-.32, -.04, -1.62], max: [.32, 1.2, 1.08], zelle: .031, weich: 30, steif: 24, strich: 60,
    farbe(p, n, c) {
      c.copy(a); let l = fuchs ? .06 : .035;
      if (!fuchs) c.lerp(d, weich(.1, .5, Math.sin(p.z * 21 + Math.sin(p.y * 9))) * .8);
      const bauch = weich(-.2, -.7, n.y) * weich(.3, .4, p.y) * weich(-.6, -.4, p.z), kehle = weich(.84, .74, p.y) * weich(.36, .5, p.z) * weich(.4, .5, p.y);
      c.lerp(b, klemme(Math.max(bauch, kehle), 0, 1)); if (p.z < -1.3) c.lerp(b, fuchs ? weich(-1.3, -1.4, p.z) : 0);
      const bein = weich(.36, .22, p.y); c.lerp(fuchs ? d : b, bein); l *= 1 - bein * .8; if (p.y > 1.02) { c.lerp(d, fuchs ? .85 : .3); l *= .3; } if (p.z > .78) l *= .15; l *= weich(.03, .075, Math.hypot(Math.abs(p.x) - .083, p.y - .925, p.z - .772)); if (p.z < -.65 && fuchs) l *= 1.7; return l;
    } };
}
class Vierbeiner {
  constructor(fuchs) {
    this.t = baueTier(planVierbeiner(fuchs), Math.min(8, Stufe.schalen)); this.wurzel = new THREE.Group(); this.wurzel.add(this.t.gruppe); this.t.gruppe.scale.setScalar(fuchs ? 1.25 : 1.05); this.phase = 0;
    const k = new THREE.SphereGeometry(1, 12, 8);
    for (const v of [1, -1]) { const a = anhaengen(this.t, 'kopf', k, fuchs ? '#e0a020' : '#9ed04a', [v * .083, .925, .772], { glanz: 120 }); a.scale.set(.028, .034, .026); const p = new THREE.Mesh(k, new THREE.MeshBasicMaterial({ color: 0 })); p.scale.set(.45, .8, .5); p.position.set(v * .2, 0, .7); a.add(p); }
    const n = anhaengen(this.t, 'kopf', k, fuchs ? '#120d0c' : '#c07a74', [0, fuchs ? .845 : .85, fuchs ? 1.005 : .865], { glanz: 60 }); n.scale.set(.024, .02, .02);
  }
  bewege(dt, v, lauert, zeit) {
    const z = {}, set = (n, x, y = 0, w = 0) => { z[n] = [x, y, w]; };
    if (v > .15) {
      const r = weich(3, 6, v); this.phase += dt * mische(3 + v * 3, 6 + v * 1.1, r); const p = this.phase;
      set('ruecken', -Math.sin(p) * .22 * r); set('huefte', Math.sin(p) * .15 * r); set('hals', .1 + r * .35); set('kopf', -.1 - r * .3);
      for (const [s, w] of [['L', mische(0, .3, r)], ['R', mische(Math.PI, -.15, r)]]) { const q = Math.sin(p + w), h = Math.sin(p + w + mische(Math.PI, 2.6, r)), A = mische(.4, .85, r);
        set('arm' + s, -q * A); set('unterarm' + s, -Math.max(0, Math.cos(p + w)) * A); set('pfote' + s, .3); set('bein' + s, -h * A); set('schenkel' + s, Math.max(0, Math.cos(p + w + 2.6)) * .6 * A); set('fuss' + s, h * .4 * A); }
    } else { set('hals', -.05 + Math.sin(zeit * .8) * .08, Math.sin(zeit * .5) * .5); set('kopf', 0, Math.sin(zeit * .37) * .4); }
    if (lauert) { set('hals', .5); set('kopf', -.45); }
    for (let i = 0; i < 6; i++) set('s' + i, (i ? .06 : -.5) + Math.sin(zeit * 2 - i * .5) * .05, Math.sin(zeit * 1.6 - i * .6) * .13);
    halte(this.t, z, 18, dt);
  }
}

/* ---------- Vögel ------------------------------------------------------ */
class Vogel {
  /** art: 'haeher' (Eichelhäher) oder 'habicht' */
  constructor(art) {
    const h = art === 'haeher', C = (x) => new THREE.Color(x), k = { rumpf: [null, [0, 0, 0]] };
    const koerper = C(h ? '#b98a72' : '#6d6a66'), dunkel = C(h ? '#1c1a1c' : '#4a4643'), hell = C('#ece6dc');
    this.t = baueTier({ knochen: k, min: [-.2, -.22, -.62], max: [.2, .32, .42], zelle: .03, weich: 34, strich: 70,
      teile: [['rumpf', [0, 0, -.02], [.125, .125, .25]], ['rumpf', [0, .09, .19], [.09, .09, .1]], ['rumpf', [0, .02, .1], [0, .09, .19], .1, .08], ['rumpf', [0, .0, -.2], [0, .02, -.55], .06, .025]],
      farbe(p, n, c) { c.copy(koerper); if (h) { if (p.z < -.3) c.copy(dunkel); else if (p.z < -.18) c.copy(hell); if (p.z > .2 && p.y < .07 && Math.abs(p.x) > .02) c.copy(dunkel); } else if (n.y < 0) c.copy(hell).lerp(dunkel, weich(.2, .8, Math.sin(p.z * 60)) * .5); return .018; } }, Math.min(5, Stufe.schalen));
    this.wurzel = new THREE.Group(); this.wurzel.add(this.t.gruppe); this.wurzel.scale.setScalar(h ? 1 : 2.4);
    const kg = new THREE.ConeGeometry(.026, .11, 6); kg.rotateX(Math.PI / 2 + (h ? 0 : .25)); anhaengen(this.t, 'rumpf', kg, h ? '#1a1718' : '#d8b33a', [0, .08, .31]);
    for (const v of [1, -1]) { const a = anhaengen(this.t, 'rumpf', KUGEL, h ? '#cfe4ee' : '#f0b020', [v * .066, .115, .245], { glanz: 100 }); a.scale.setScalar(.017); const p = new THREE.Mesh(KUGEL, new THREE.MeshBasicMaterial({ color: 0 })); p.scale.setScalar(.62); p.position.set(v * .5, 0, .25); a.add(p); }
    // Flügel: Fläche mit gemalten Federn, zwei Gelenke
    const tex = malTextur(256, 128, (g) => {
      for (let i = 0; i < 15; i++) { const x = 8 + i * 16.5; g.fillStyle = h ? (i > 8 ? '#17151a' : i > 4 ? '#e9e6e0' : '#2a2630') : (i % 2 ? '#75706a' : '#857f78'); g.beginPath(); g.roundRect(x, 20, 17, 74 + Math.sin(i / 14 * Math.PI) * 30, 8); g.fill(); if (!h) { g.fillStyle = 'rgba(40,36,34,.5)'; for (let y = 40; y < 110; y += 18) g.fillRect(x, y, 16, 6); } }
      g.fillStyle = h ? '#b98a72' : '#5d5853'; g.beginPath(); g.roundRect(0, 6, 250, 40, 18); g.fill();
      if (h) for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2f7fd0' : '#9fd4f5'; g.fillRect(120 + i * 6, 30, 5, 24); }
    }, false);
    this.fl = [];
    for (const v of [1, -1]) {
      const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .4, side: THREE.DoubleSide }), stueck = (u0, u1, b) => { const g = new THREE.PlaneGeometry(b, .34); g.rotateX(-Math.PI / 2); g.translate(b / 2, 0, -.06); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, mische(u0, u1, U.getX(i))); if (v < 0) g.scale(-1, 1, 1); return new THREE.Mesh(g, m); };
      const a = stueck(0, .5, .38), b = stueck(.5, 1, .42), ga = new THREE.Group(), gb = new THREE.Group(); ga.position.set(v * .08, .06, .06); gb.position.set(v * .38, 0, 0); gb.add(b); ga.add(a, gb); a.castShadow = b.castShadow = true; this.wurzel.add(ga); this.fl.push([ga, gb, v]);
    }
    this.phase = 0;
  }
  /** offen: 0 = angelegt, 1 = ausgebreitet; schlag = Schläge pro Sekunde */
  bewege(dt, offen, schlag) {
    this.phase += dt * schlag * TAU; const s = Math.sin(this.phase) * (schlag > .1 ? .75 : .06);
    for (const [a, b, v] of this.fl) { a.rotation.z = daempfe(a.rotation.z, v * (s * offen + (1 - offen) * -.35), 30, dt); a.rotation.y = daempfe(a.rotation.y, v * (1 - offen) * 1.35, 10, dt); b.rotation.z = daempfe(b.rotation.z, v * (Math.sin(this.phase - .9) * .5 * offen * (schlag > .1 ? 1 : .1)), 30, dt); b.rotation.y = daempfe(b.rotation.y, v * (1 - offen) * .35, 10, dt); b.visible = offen > .15; }
  }
}
