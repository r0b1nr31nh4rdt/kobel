/* =====================================================================
   10 – SPIEL
   Ablauf eines Jahres:  3 Herbsttage (sammeln, vergraben)
                       → 2 Wintertage (Verstecke wiederfinden)
                       → Frühling (aus vergessenen Verstecken wachsen Bäume)
   Diese Datei enthält Eingabe, Anzeige, Nüsse, Verstecke und die Hauptschleife.
   ===================================================================== */
const HERBST_TAGE = 3, WINTER_TAGE = 2, TAG_DAUER = 270, TRAGEN = 5, KOBEL_PLATZ = 10;

/** wert = Nährwert, art = Baum, der daraus wachsen kann */
const NUESSE = {
  eichel:    { name: 'Eichel', mz: 'Eicheln', wert: 2, art: 'eiche', farbe: '#b98a3c' },
  haselnuss: { name: 'Haselnuss', mz: 'Haselnüsse', wert: 2, art: 'hasel', farbe: '#a5622c' },
  buchecker: { name: 'Buchecker', mz: 'Bucheckern', wert: 1, art: 'buche', farbe: '#7c4a26' },
  zapfen:    { name: 'Fichtenzapfen', mz: 'Fichtenzapfen', wert: 1, art: 'fichte', farbe: '#8d6238' },
  walnuss:   { name: 'Walnuss', mz: 'Walnüsse', wert: 4, art: 'walnuss', farbe: '#c49a5e' }
};
const $ = (id) => document.getElementById(id);
const el = (tag, kl, txt) => { const e = document.createElement(tag); if (kl) e.className = kl; if (txt !== undefined) e.textContent = txt; return e; };

/* ---------- Eingabe --------------------------------------------------- */
const Eingabe = {
  x: 0, y: 0, rennen: false, sprung: false, halten: false, aktion: false, fressen: false, tasten: {}, stab: null, blick: null, spTouch: false, gp: {},
  init(leinwand, kam) {
    const T = this.tasten;
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && Spiel.laeuft) e.preventDefault();
      if (e.repeat) return; T[e.code] = true;
      if (e.code === 'Space') this.sprung = true; if (e.code === 'KeyE' || e.code === 'Enter') this.aktion = true; if (e.code === 'KeyF' || e.code === 'KeyQ') this.fressen = true;
      if (e.code === 'Escape' || e.code === 'KeyP') Spiel.pause();
    });
    addEventListener('keyup', (e) => { T[e.code] = false; });
    addEventListener('blur', () => { for (const k in T) T[k] = false; if (Spiel.laeuft && !IST_TOUCH) Spiel.pause(true); });
    // Maus: Klick fängt den Zeiger; wo das nicht erlaubt ist, dreht Ziehen mit gedrückter Taste
    leinwand.addEventListener('mousedown', (e) => { if (!Spiel.laeuft || IST_TOUCH) return; if (document.pointerLockElement === leinwand) { if (e.button === 0) this.aktion = true; if (e.button === 2) this.fressen = true; } else { this.zieht = true; this.fange(leinwand); } });
    addEventListener('mouseup', () => { this.zieht = false; });
    addEventListener('mousemove', (e) => { if (!Spiel.laeuft) return; if (document.pointerLockElement === leinwand || this.zieht) { const s = .0024 * Einst.maus; kam.drehe(klemme(e.movementX, -200, 200) * s, klemme(e.movementY, -200, 200) * s); } });
    document.addEventListener('pointerlockchange', () => { const an = document.pointerLockElement === leinwand; if (!an && this.gefangen && Spiel.laeuft) Spiel.pause(true); this.gefangen = an; });
    leinwand.addEventListener('contextmenu', (e) => e.preventDefault());
    leinwand.addEventListener('wheel', (e) => { kam.weit = klemme(kam.weit + Math.sign(e.deltaY) * .35, 2.2, 7); }, { passive: true });
    // Touch: eine Bildhälfte steuert, die andere dreht die Kamera
    const anf = (e) => { if (!Spiel.laeuft) return; e.preventDefault(); this.spTouch = true;
      for (const t of e.changedTouches) { const links = (t.clientX < innerWidth * .5) !== Einst.linkshand; if (links && !this.stab) { this.stab = { id: t.identifier, x: t.clientX, y: t.clientY }; this.zeigeStab(t.clientX, t.clientY, 0, 0); } else if (!this.blick) this.blick = { id: t.identifier, x: t.clientX, y: t.clientY }; } };
    const bew = (e) => { if (!Spiel.laeuft) return; e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.stab && t.identifier === this.stab.id) { let dx = t.clientX - this.stab.x, dy = t.clientY - this.stab.y; const l = Math.hypot(dx, dy), R = 52; this.tr = l > R * 1.45; if (l > R) { dx *= R / l; dy *= R / l; } this.tx = dx / R; this.ty = -dy / R; this.zeigeStab(this.stab.x, this.stab.y, dx, dy); }
        else if (this.blick && t.identifier === this.blick.id) { kam.drehe((t.clientX - this.blick.x) * .0062 * Einst.maus, (t.clientY - this.blick.y) * .005 * Einst.maus); this.blick.x = t.clientX; this.blick.y = t.clientY; }
      } };
    const end = (e) => { for (const t of e.changedTouches) { if (this.stab && t.identifier === this.stab.id) { this.stab = null; this.tx = this.ty = 0; this.tr = false; $('stab').hidden = true; } if (this.blick && t.identifier === this.blick.id) this.blick = null; } };
    leinwand.addEventListener('touchstart', anf, { passive: false }); leinwand.addEventListener('touchmove', bew, { passive: false }); leinwand.addEventListener('touchend', end); leinwand.addEventListener('touchcancel', end);
    const taste = (id, runter, hoch) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('an'); runter(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { b.classList.remove('an'); hoch && hoch(); }); };
    taste('tSprung', () => { this.sprung = true; this.th = true; }, () => { this.th = false; }); taste('tAktion', () => { this.aktion = true; }); taste('tFressen', () => { this.fressen = true; });
    $('aktion').addEventListener('pointerdown', (e) => { e.preventDefault(); this.aktion = true; });
    this.tx = this.ty = 0; this.kam = kam;
  },
  fange(l) { try { const p = l.requestPointerLock && l.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* Ziehen genügt */ } },
  zeigeStab(x, y, dx, dy) { const s = $('stab'); s.hidden = false; s.style.transform = `translate(${x - 60}px,${y - 60}px)`; s.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; },
  lies(dt) {
    const T = this.tasten; let x = (T.KeyD || T.ArrowRight ? 1 : 0) - (T.KeyA || T.ArrowLeft ? 1 : 0) + this.tx, y = (T.KeyW || T.ArrowUp ? 1 : 0) - (T.KeyS || T.ArrowDown ? 1 : 0) + this.ty;
    let rennen = T.ShiftLeft || T.ShiftRight || this.tr, halten = T.Space || this.th;
    // Gamepad (Standardbelegung)
    const pads = navigator.getGamepads ? [...navigator.getGamepads()] : [], g = pads.find(p => p && p.connected);
    if (g) {
      const tot = (a) => Math.abs(a) < .16 ? 0 : a; x += tot(g.axes[0] || 0); y -= tot(g.axes[1] || 0); const kx = tot(g.axes[2] || 0), ky = tot(g.axes[3] || 0); if (kx || ky) this.kam.drehe(kx * dt * 2.9 * Einst.maus, ky * dt * 2 * Einst.maus);
      const k = (i) => g.buttons[i] && g.buttons[i].pressed, neu = (i) => { const j = k(i), a = this.gp[i]; this.gp[i] = j; return j && !a; };
      if (neu(0)) this.sprung = true; if (k(0)) halten = true; if (neu(2)) this.aktion = true; if (neu(3)) this.fressen = true; if (k(7) || k(5) || k(1)) rennen = true; if (neu(9)) Spiel.pause();
    }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.x = x; this.y = y; this.rennen = !!rennen; this.halten = !!halten;
  }
};

/* ---------- Teilchen --------------------------------------------------- */
class Teilchen {
  constructor(szene, n = 320) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.d = new Float32Array(n); this.g = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aF', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aG', new THREE.BufferAttribute(this.s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 600 } }, vertexShader: 'attribute vec4 aF; attribute float aG; varying vec4 vF; uniform float uH; void main(){ vF=aF; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aG*uH/max(.2,-p.z); }',
      fragmentShader: 'varying vec4 vF; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vF.a*smoothstep(1.,.35,d); if(a<.01) discard; gl_FragColor=vec4(vF.rgb,a);\n#include <colorspace_fragment>\n}' });
    this.m = new THREE.Points(g, m); this.m.frustumCulled = false; szene.add(this.m);
  }
  neu(p, v, farb, gr, dauer, schwer = 6) { const i = this.i = (this.i + 1) % this.n, c = farbe(farb); this.p.set([p.x, p.y, p.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3); this.c.set([c.r, c.g, c.b, 1], i * 4); this.s[i] = gr; this.l[i] = this.d[i] = dauer; this.g[i] = schwer; }
  bewege(dt) {
    for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) { this.c[i * 4 + 3] = 0; continue; } this.l[i] -= dt; const j = i * 3; this.v[j + 1] -= this.g[i] * dt; const r = Math.exp(-1.6 * dt); this.v[j] *= r; this.v[j + 2] *= r; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.c[i * 4 + 3] = klemme(this.l[i] / this.d[i] * 1.6, 0, 1); }
    for (const a of ['position', 'aF', 'aG']) this.geo.attributes[a].needsUpdate = true;
  }
}
/** Fallendes Laub im Herbst, Schneeflocken im Winter: ein Kasten voller Plättchen, der dem Spieler folgt. */
function baueNiederschlag(szene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const n = 900, a = new Float32Array(n * 4), r = zufall(9); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 90;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: Object.assign({ tL: { value: Tex.laub } }, Uni),
    vertexShader: `attribute vec4 aO; uniform float uZeit,uSchnee,uWind; uniform vec3 uKamera; varying vec2 vU; varying float vT; varying float vA;
      void main(){ vec3 K=vec3(26.,15.,26.); float fall=mix(.8,1.5,uSchnee)*(.7+.6*aO.w); vec3 o=aO.xyz*K; o.y-=uZeit*fall; o.x+=sin(uZeit*.7+aO.w*40.)*.9+uZeit*.5*uWind; o.z+=cos(uZeit*.5+aO.w*70.)*.7;
        vec3 p=uKamera+mod(o-uKamera,K)-K*.5; float w=uZeit*(1.+aO.w*2.)+aO.x*30.; vec3 e=position*mix(.13,.032,uSchnee);
        if(uSchnee<.5){ e=vec3(e.x*cos(w)-e.y*sin(w), e.x*sin(w)+e.y*cos(w), 0.); float k=sin(w*.7); e=vec3(e.x, e.y*k, e.y*sqrt(1.-k*k)); vec4 q=viewMatrix*vec4(p+e,1.); gl_Position=projectionMatrix*q; vA=smoothstep(.5,1.6,-q.z); }
        else { vec4 q=viewMatrix*vec4(p,1.); q.xy+=e.xy; gl_Position=projectionMatrix*q; vA=smoothstep(.4,1.2,-q.z)*.85; }
        vU=position.xy*.5+.5; vT=aO.w; }`,
    fragmentShader: `uniform sampler2D tL; uniform float uSchnee,uFruehling; uniform vec3 uSonnenfarbe; varying vec2 vU; varying float vT; varying float vA;
      void main(){ if(uFruehling>.5) discard; if(uSchnee>.5){ float d=length(vU-.5)*2.; gl_FragColor=vec4(vec3(.85,.9,1.)*(.35+uSonnenfarbe*.8), smoothstep(1.,.3,d)*vA); }
        else { vec4 t=texture2D(tL, vec2(.5,0.)+vec2(floor(vT*1.99)*.25, step(.5,fract(vT*7.))*.25)+vU*.25); if(t.a<.4||vA<.5) discard; gl_FragColor=vec4(t.rgb*mix(vec3(.75,.22,.04),vec3(.85,.5,.06),fract(vT*5.))*(.3+uSonnenfarbe*.8),1.); }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; szene.add(o); return o;
}

/* ---------- Nuss-Modelle ------------------------------------------------ */
function nussGeometrie(art) {
  const H = new Haufen(), M = (sx, sy, sz, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), f = farbe(NUESSE[art].farbe);
  if (art === 'eichel') { H.form(KUGEL, M(.085, .13, .085, 0, .11, 0), f); H.form(new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, 1.5), M(.1, .085, .1, 0, .165, 0), farbe('#6d5232')); H.rohr([new V3(0, .23, 0), new V3(.02, .31, 0)], [.014, .01], 5, farbe('#6d5232')); }
  else if (art === 'haselnuss') { H.form(KUGEL, M(.11, .115, .1, 0, .11, 0), f); H.form(KUGEL, M(.075, .035, .07, 0, .025, 0), farbe('#d7b98c')); for (let i = 0; i < 5; i++) { const w = i / 5 * TAU; H.form(new THREE.ConeGeometry(1, 1, 4), new THREE.Matrix4().makeRotationZ(.5).premultiply(new THREE.Matrix4().makeRotationY(w)).scale(new V3(.045, .13, .02)).setPosition(Math.cos(w) * .085, .07, -Math.sin(w) * .085), farbe('#93a04a')); } }
  else if (art === 'buchecker') { for (const [x, z, w] of [[0, 0, 0], [.09, .05, 1.2]]) { const g = new THREE.CylinderGeometry(.012, .07, .17, 3); g.translate(0, .085, 0); H.form(g, new THREE.Matrix4().makeRotationY(w).setPosition(x, 0, z), f); } }
  else if (art === 'zapfen') { for (let i = 0; i < 9; i++) for (let k = 0; k < 8; k++) { const w = k / 8 * TAU + i * .4, t = i / 9, r = .085 * Math.sin(.5 + t * 2.4); H.form(KUGEL, new THREE.Matrix4().makeRotationY(-w).scale(new V3(.034, .03, .036)).setPosition(Math.cos(w) * r, .04 + t * .3, Math.sin(w) * r), _fc.copy(f).multiplyScalar(k % 2 ? 1.1 : .8)); } }
  else { const g = verschweissen(new THREE.IcosahedronGeometry(1, 6)), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + rausch2(x * 4 + z * 2, y * 4) * .07 + (Math.abs(x) < .09 ? .06 : 0); P.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); H.form(g, M(.13, .15, .13, 0, .14, 0), f); }
  return H.geometrie();
}

/* ===================================================================== */
const Spiel = {
  laeuft: false, zeit: 0, stand: null, schutz: 0, items: [], versteckNetz: null, haltung: 0, tagT: 0, filmT: 0, szeneArt: 'titel', hinweisZeit: 0,

  /* ----- Aufbau ----- */
  init() {
    const c = $('bild'); let R;
    try { R = this.R = new THREE.WebGLRenderer({ canvas: c, antialias: Einst.grafik !== 'niedrig', powerPreference: 'high-performance' }); } catch (e) { $('laden').textContent = 'Dieses Gerät zeigt leider kein WebGL. Kobel braucht einen aktuellen Browser mit 3D-Grafik.'; return; }
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.3;
    this.S = new THREE.Scene(); this.C = new THREE.PerspectiveCamera(60, 1, .06, 420); this.skala = 1;
    baueTexturen(); baueMaterialien(); baueGelaende(this.S); baueLicht(this.S);
    this.stand = Speicher.lies('stand', null) || this.neuerStand();
    baueWelt(this.S, this.stand.baeume);
    this.sp = new Spieler(this.S); this.kam = new Verfolger(this.C); this.t = new Teilchen(this.S); this.fall = baueNiederschlag(this.S);
    const r = this.r = zufall(Date.now() & 0xffffff);
    this.haeher = new Haeher(this.S, r); this.habicht = new Habicht(this.S); this.fuchs = new Jaeger(this.S, true, r); this.katze = new Jaeger(this.S, false, r);
    this.haeher.aufBaum(new V3(), 6, 16); this.haeher.pos.copy(this.haeher.ziel);
    this.baueItems(); this.baueAnzeigen3d();
    this.sp.ereignis = (a, x, y) => this.spielerEreignis(a, x, y);
    Eingabe.init(c, this.kam); this.verdrahte(); this.groesse(); addEventListener('resize', () => this.groesse());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.laeuft) this.pause(true); });
    this.titel(); this.letzte = performance.now(); this.takt = this.takt.bind(this); requestAnimationFrame(this.takt);
    $('laden').classList.add('weg'); setTimeout(() => $('laden').remove(), 700);
  },
  neuerStand() { return { jahr: 1, phase: 'herbst', tag: 1, kobel: [], verstecke: [], baeume: [], funde: [], gesammelt: 0, geklaut: 0, begonnen: false, geschafft: 0, tutorial: 0 }; },
  bedarf() { return Math.min(108, 48 + (this.stand.jahr - 1) * 10); },
  groesse() { const p = Math.min(devicePixelRatio || 1, Stufe.pixel) * this.skala; this.R.setPixelRatio(p); this.R.setSize(innerWidth, innerHeight, false); this.C.aspect = innerWidth / innerHeight; this.C.updateProjectionMatrix(); this.t.m.material.uniforms.uH.value = innerHeight * p * .9; },

  baueItems() {
    this.netz = {}; for (const a in NUESSE) { const n = new THREE.InstancedMesh(nussGeometrie(a), Mat.ohneSchnee, 48); n.castShadow = true; n.frustumCulled = false; n.count = 0; this.S.add(n); this.netz[a] = n; }
    // Lichtpunkte über den Nüssen, damit man sie im Laub findet
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3), 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(240), 1));
    this.glanz = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ uH: { value: 600 } }, Uni),
      vertexShader: 'attribute float aW; varying float vA; varying float vW; uniform float uZeit,uH; void main(){ vW=aW; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; float d=-p.z; vA=smoothstep(34.,12.,d)*smoothstep(.8,2.,d)*(.55+.45*sin(uZeit*2.6+position.x*5.)); gl_PointSize=min(90., uH*(.42+aW*.07)/max(d,.3)); }',
      fragmentShader: 'varying float vA; varying float vW; void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; float s=max(0.,1.-abs(p.x)*26.)*max(0.,1.-abs(p.y)*2.4)+max(0.,1.-abs(p.y)*26.)*max(0.,1.-abs(p.x)*2.4); float a=(pow(max(0.,1.-d),2.2)*.45+s*.5)*vA; gl_FragColor=vec4(mix(vec3(1.,.72,.25),vec3(1.,.9,.55),vW/4.)*a,a); }' }));
    this.glanz.frustumCulled = false; this.S.add(this.glanz);
    // Laubhäufchen über den Verstecken (nur im Herbst sichtbar)
    const H = new Haufen(), r = zufall(4); for (let i = 0; i < 26; i++) { const w = r() * TAU, d = Math.sqrt(r()) * .36, a = r() * TAU, s = r.zw(.12, .19), y = .16 * (1 - d / .4) + .03, k = r.zw(-.25, .25); _ax.set(Math.cos(a), k, Math.sin(a)); _ay.set(-Math.sin(a), -k, Math.cos(a)); H.karte(new V3(Math.cos(w) * d, y, Math.sin(w) * d), s * 2, _ax, _ay, OBEN, 0, _farbVar(farbe(r.aus(['#b5651d', '#c98a2b', '#8c5a26'])), r, .2)); }
    for (let i = 0; i < H.u.length; i += 2) { H.u[i] = .5 + (H.u[i] % .5) * .5; H.u[i + 1] = .25 + ((H.u[i + 1] - .5)) * .5; }
    H.form(KUGEL, new THREE.Matrix4().makeScale(.32, .1, .32), farbe('#5e4128'));
    this.versteckNetz = new THREE.InstancedMesh(H.geometrie(), new THREE.MeshLambertMaterial({ map: Tex.laub, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }), 80); this.versteckNetz.frustumCulled = false; this.versteckNetz.receiveShadow = true; this.versteckNetz.count = 0; this.S.add(this.versteckNetz);
    // Fundstücke
    this.fundNetze = FUNDE.map((f) => { const g = new THREE.Group(), k = new THREE.Mesh(new THREE.OctahedronGeometry(.13, 0), new THREE.MeshPhongMaterial({ color: '#ffd97a', emissive: '#a8641a', shininess: 120, specular: '#ffffff' })); k.scale.y = 1.35; k.position.y = .3; g.add(k); g.position.copy(f.pos); this.S.add(g); return g; });
  },
  baueAnzeigen3d() {
    // Zielring für Sprünge
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.26, .34, 28), new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: .9, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.ring.renderOrder = 5; this.ring.visible = false; this.S.add(this.ring);
  },

  /* ----- Tag vorbereiten ----- */
  streueNuesse() {
    const r = zufall(this.stand.jahr * 1000 + this.stand.tag * 37 + (this.stand.phase === 'winter' ? 500 : 0)), W = this.stand.phase === 'winter', plan = W ? { zapfen: 16 } : { eichel: 34, haselnuss: 28, buchecker: 24, zapfen: 22, walnuss: 7 }; this.items = [];
    const quelle = { eichel: 'eiche', haselnuss: 'hasel', buchecker: 'buche', zapfen: 'fichte', walnuss: 'walnuss' };
    for (const a in plan) {
      const b = Wald.filter(w => w.art === quelle[a] && w.plaetze.length && Math.hypot(w.x, w.z) < WELT_R - 2); if (!b.length) continue;
      for (let i = 0, v = 0; i < plan[a] && v < 400; v++) {
        const w = r.aus(b), p = r.aus(w.plaetze).clone(); let n = OBEN;
        if (r() < (a === 'walnuss' ? .45 : .38)) { p.x += r.zw(-1.2, 1.2); p.z += r.zw(-1.2, 1.2); p.y = bodenHoehe(p.x, p.z); if (p.y < WASSER_Y) continue; }
        else { p.y += .3; Kletter.feld(p, _F); if (!_F.k || _F.n.y < .5) continue; p.addScaledVector(_F.n, -_F.d); n = _F.n; }
        if (this.items.some(o => o.p.distanceTo(p) < .8)) continue;
        this.items.push({ a, p, q: new THREE.Quaternion().setFromUnitVectors(OBEN, n.clone()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r.zw(-.3, .3), r() * 6, r.zw(-.3, .3)))), weg: false }); i++;
      }
    }
    this.zeichneItems();
  },
  zeichneItems() {
    const z = {}, m = new THREE.Matrix4(), e = new V3(1.15, 1.15, 1.15), G = this.glanz.geometry; let g = 0;
    for (const o of this.items) if (!o.weg) { const i = z[o.a] = (z[o.a] || 0) + 1; if (i > 48) continue; this.netz[o.a].setMatrixAt(i - 1, m.compose(o.p, o.q, e)); G.attributes.position.setXYZ(g, o.p.x, o.p.y + .22, o.p.z); G.attributes.aW.setX(g, NUESSE[o.a].wert); g++; }
    for (const a in this.netz) { this.netz[a].count = z[a] || 0; this.netz[a].instanceMatrix.needsUpdate = true; } G.setDrawRange(0, g); G.attributes.position.needsUpdate = G.attributes.aW.needsUpdate = true;
  },
  zeichneVerstecke() {
    const m = new THREE.Matrix4(), W = this.stand.phase !== 'herbst'; let i = 0;
    if (!W) for (const v of this.stand.verstecke) { if (i >= 80) break; m.makeRotationY(v.x * 7).setPosition(v.x, bodenHoehe(v.x, v.z), v.z); this.versteckNetz.setMatrixAt(i++, m); }
    this.versteckNetz.count = i; this.versteckNetz.instanceMatrix.needsUpdate = true;
  },
  vorrat() { const w = (l) => l.reduce((s, a) => s + NUESSE[a].wert, 0); return w(this.stand.kobel) + this.stand.verstecke.reduce((s, v) => s + w(v.n), 0); },

  starteTag(mitText = true) {
    const s = this.stand, W = s.phase === 'winter'; this.szeneArt = 'spiel'; this.C.clearViewOffset(); this.tagT = 0; this.dabei = []; this.sp.kraft = 100; this.satt = 0; this.schutz = 8; this.gewarnt = false; this.futterZeit = 0; this.sp.haltung = null; this.akt = this.spur = null; this.sattGemeldet = false; $('meldung').className = ''; this.meldeZeit = 0;
    setzeJahreszeit(s.phase); this.fall.geometry.instanceCount = W ? 800 : 90;
    if (W) { // Frühstück aus dem Kobel
      const n = this.tagesBedarf(); s.kobel.sort((a, b) => NUESSE[b].wert - NUESSE[a].wert); while (s.kobel.length && this.satt < n) this.satt += NUESSE[s.kobel.shift()].wert;
    }
    this.streueNuesse(); this.zeichneVerstecke(); this.fundNetze.forEach((g, i) => { g.visible = !s.funde.includes(FUNDE[i].id); });
    this.fuchs.setze(); this.katze.setze(); this.habicht.warte = s.jahr === 1 && s.tag === 1 && !W ? 110 : 45; this.habicht.z = 'weg'; this.habicht.v.wurzel.visible = this.habicht.schatten.visible = false;
    if (s.jahr === 1 && s.tag === 1 && !W) { this.sp.setze(new V3(-3.5, bodenHoehe(-3.5, 9) + .1, 9), new V3(.35, 0, -1)); this.kam.yaw = Math.atan2(.35, -1); } else this.anKobel();
    this.kam.neig = .22; this.kam.neu = true; this.kam.hand = 9;
    this.speichere(); this.hud(true); this.weiter();
    if (mitText) { if (W) this.gross(`Winter, Tag ${s.tag}`, this.satt ? `Aus dem Kobel gefrühstückt: ${this.satt} von ${this.tagesBedarf()} satt.` : 'Der Kobel ist leer. Grab deine Verstecke aus.'); else this.gross(`Herbst, Tag ${s.tag}`, s.jahr > 1 && s.tag === 1 ? `Jahr ${s.jahr}. Für diesen Winter brauchst du ${this.bedarf()}.` : s.tag === 1 ? 'Der Winter kommt in drei Tagen.' : s.tag === HERBST_TAGE ? 'Der letzte Tag vor dem Schnee.' : 'Noch zwei Tage bis zum Schnee.'); }
  },
  tagesBedarf() { return Math.round(this.bedarf() / WINTER_TAGE); },
  anKobel() {
    const p = Welt.kobel.clone(); p.y += 1.15; if (Welt.kobelYaw === undefined || Welt.kobelYawVon !== Welt.kobel) {
      // Blickrichtung wählen, bei der hinter dem Eichhörnchen kein Ast die Kamera verdeckt
      let best = 9e9; for (let i = 0; i < 24; i++) { const w = i / 24 * TAU; let q = 0; for (let s = .4; s < 3.6; s += .15) { _w.set(p.x - Math.sin(w) * s, p.y + .1 + s * .24, p.z - Math.cos(w) * s); Kletter.feld(_w, _F); if (_F.d < .45) q += .45 - _F.d; } if (q < best) { best = q; Welt.kobelYaw = w; } } Welt.kobelYawVon = Welt.kobel;
    }
    const w = Welt.kobelYaw; this.sp.setze(p, new V3(Math.sin(w), 0, Math.cos(w))); this.kam.yaw = w;
  },
  speichere() { const s = this.stand; s.begonnen = true; Speicher.schreib('stand', s); },

  /* ----- Meldungen ----- */
  melde(t, art = '') { const m = $('meldung'); m.textContent = t; m.className = 'an ' + art; this.meldeZeit = 2.6 + t.length * .035; },
  gefahr(t) { this.melde(t, 'rot'); $('vignette').classList.add('an'); this.gefahrZeit = 3.4; },
  gross(t, u) { $('grossT').textContent = t; $('grossU').textContent = u; const g = $('gross'); g.classList.remove('an'); void g.offsetWidth; g.classList.add('an'); },
  puff(p, n, f, kraft = 1.6) { for (let i = 0; i < n; i++) { const w = Math.random() * TAU; _s.set(Math.cos(w) * Math.random() * kraft, Math.random() * kraft * .9 + .3, Math.sin(w) * Math.random() * kraft); this.t.neu(p, _s, f, .05 + Math.random() * .07, .4 + Math.random() * .5, 4); } },
  spielerEreignis(a, x, holz) {
    const W = this.stand.phase === 'winter', p = this.sp.pos;
    if (a === 'schritt') { Klang.tapp(W && x === 'laub' ? 'schnee' : x); if (this.sp.rennt && x === 'laub') this.puff(p, 2, W ? '#e6edf5' : '#a87038', .8); }
    else if (a === 'sprung' || a === 'satz' || a === 'zielsprung') { Klang.sprung(); if (a === 'zielsprung') this.lern(3); }
    else if (a === 'landung') { if (x > 3) Klang.landung(holz); if (x > 5) { this.puff(p, holz ? 5 : 9, W ? '#eef3f9' : holz ? '#8d6a45' : '#b5762c'); if (x > 13) this.kam.ruettel = 1; } }
    else if (a === 'rand') { if (!(this.randZeit > this.zeit)) { this.randZeit = this.zeit + 12; this.melde('Hier endet dein Revier. Zu weit weg vom Kobel.'); } }
    else if (a === 'platsch') { Klang.platsch(); this.puff(p, 14, '#cfe4ea', 2.4); }
  },

  /* ----- Einführung (nur am allerersten Tag) ----- */
  ZIELE: [
    ['Lauf los', IST_TOUCH ? 'Links steuern, rechts umsehen.' : 'W A S D zum Laufen, Maus zum Umsehen, Umschalt zum Rennen.'],
    ['Klettere auf den großen Baum', 'Lauf einfach gegen den Stamm und weiter nach oben.'],
    ['Stell dich auf einen Ast', 'Lauf am Stamm seitlich, bis du auf einen Ast triffst. Dann nach außen.'],
    ['Spring zum Lichtring', (IST_TOUCH ? 'Die große Taste springt.' : 'Leertaste springt.') + ' Der Ring zeigt, wo du landest. In der Luft gedrückt halten: gleiten.'],
    ['Sammle 3 Nüsse', 'Sie glitzern auf Ästen und am Boden. Hinlaufen genügt.'],
    ['Versteck deine Nüsse', 'Am Boden vergraben oder in den Kobel oben in der alten Eiche bringen.']
  ],
  lern(i) { const s = this.stand; if (s.tutorial !== i || !this.laeuft) return; s.tutorial++; Klang.fertig(); this.zeigeZiel(); if (s.tutorial >= this.ZIELE.length) { this.melde('So geht das. Merk dir die Stelle, im Winter liegt Schnee darauf.', 'gut'); this.speichere(); } },
  zeigeZiel() { const i = this.stand.tutorial, z = $('ziel'); if (this.stand.phase !== 'herbst' || i >= this.ZIELE.length) { z.hidden = true; return; } z.hidden = false; $('zielT').textContent = this.ZIELE[i][0]; $('zielU').textContent = this.ZIELE[i][1]; },

  /* ----- Was kann ich hier gerade tun? ----- */
  moeglich() {
    const s = this.stand, sp = this.sp, W = s.phase === 'winter', p = sp.pos; if (sp.modus === 'luft' || sp.imWasser) return null;
    if (p.distanceTo(Welt.kobel) < 2) {
      if (this.dabei.length && s.kobel.length < KOBEL_PLATZ) return { id: 'einlagern', t: `Einlagern (${s.kobel.length}/${KOBEL_PLATZ})`, d: .7, h: 'graben' };
      if (W && this.satt < this.tagesBedarf()) { if (s.kobel.length) return { id: 'kobelfressen', t: 'Aus dem Vorrat fressen', d: .8, h: 'essen' }; if (this.tagT < .8) return null; }
      return { id: 'schlafen', t: 'Schlafen legen', d: 1, h: 'schlaf' };
    }
    if (p.distanceTo(Welt.vogelhaus) < 1.3 && this.futterZeit <= 0) return { id: 'naschen', t: 'Sonnenblumenkerne naschen', d: 1.3, h: 'essen' };
    if (sp.modus !== 'boden') return null;
    const v = s.verstecke.find(v => Math.hypot(v.x - p.x, v.z - p.z) < 1.25); if (v && this.dabei.length < TRAGEN) return { id: 'ausgraben', t: 'Ausgraben', d: 1, h: 'graben', v };
    if (W) return { id: 'schnuppern', t: 'Schnuppern', d: .75, h: 'schnuppern' };
    if (!v && this.dabei.length) return { id: 'vergraben', t: `Vergraben (${this.dabei.length})`, d: 1.1, h: 'graben' };
    if (!v && s.tutorial >= this.ZIELE.length && sp.ruhe > .4 && this.haeher.z === 'sitzt' && this.haeher.angst <= 0 && this.haeher.pos.distanceTo(p) < 13) return { id: 'antaeuschen', t: 'Graben antäuschen', d: 1.1, h: 'graben' };
    return null;
  },
  beginne(a) { this.akt = { ...a, uhr: 0, ton: 0 }; this.sp.haltung = a.h; this.sp.v.set(0, 0, 0); },
  fuehreAus(a) {
    const s = this.stand, p = this.sp.pos, W = s.phase === 'winter';
    if (a.id === 'einlagern') { let n = 0; while (this.dabei.length && s.kobel.length < KOBEL_PLATZ) { s.kobel.push(this.dabei.pop()); n++; } this.melde(`${n} ${n === 1 ? 'Nuss' : 'Nüsse'} im Kobel. Hier kommt kein Häher ran.`, 'gut'); Klang.fertig(); this.lern(5); }
    else if (a.id === 'schlafen') this.tagesende(false);
    else if (a.id === 'kobelfressen') { while (s.kobel.length && this.satt < this.tagesBedarf()) this.satt += NUESSE[s.kobel.pop()].wert; Klang.fertig(); this.pruefeSatt(); }
    else if (a.id === 'naschen') { this.sp.kraft = Math.min(100, this.sp.kraft + 45); this.futterZeit = 75; Klang.fertig(); this.melde('Lecker! Volle Kraft voraus.', 'gut'); }
    else if (a.id === 'vergraben') {
      const v = { x: +(p.x + this.sp.blick.x * .35).toFixed(2), z: +(p.z + this.sp.blick.z * .35).toFixed(2), n: this.dabei.splice(0) }; s.verstecke.push(v); this.zeichneVerstecke(); Klang.fertig(); this.lern(5);
      if (this.haeher.sieht(v, this.sp)) { Klang.haeher(); this.gefahr('Ein Häher hat zugesehen! Verjag ihn oder grab wieder aus.'); } else this.melde(`Vergraben ${gebietsName(v.x, v.z)}. Merk dir die Stelle.`, 'gut');
    } else if (a.id === 'antaeuschen') { if (this.haeher.sieht({ x: p.x, z: p.z, n: [], schein: true }, this.sp)) this.melde('Der Häher fällt darauf rein.', 'gut'); }
    else if (a.id === 'ausgraben') {
      const v = a.v; this.puff(p, 12, W ? '#eef3f9' : '#6b4a2c'); if (W) { let g = 0; const b = this.tagesBedarf(); v.n.sort((x, y) => NUESSE[x].wert - NUESSE[y].wert); while (v.n.length && this.satt < b) { const w = NUESSE[v.n.pop()].wert; this.satt += w; g += w; } this.sp.kraft = Math.min(100, this.sp.kraft + g * 5); if (g) { this.melde(`Gefunden! ${g} satt.`, 'gut'); Klang.knabbern(); } }
      while (v.n.length && this.dabei.length < TRAGEN) this.dabei.push(v.n.pop()); if (!v.n.length) { v.weg = true; s.verstecke.splice(s.verstecke.indexOf(v), 1); } this.zeichneVerstecke(); Klang.fertig(); if (W) this.pruefeSatt();
    } else if (a.id === 'schnuppern') {
      let b = null, d = 15; for (const v of s.verstecke) { const e = Math.hypot(v.x - p.x, v.z - p.z); if (e < d) { d = e; b = v; } }
      if (!b) { this.melde('Hier riecht es nur nach Schnee.'); return; }
      this.spur = { x: b.x, z: b.z, t: 2.4 + d * .12, d }; this.melde(d < 5 ? 'Ganz nah!' : d < 10 ? 'Da ist etwas in der Nähe.' : 'Ein Hauch von Nuss in der Luft.', 'gut');
    }
  },
  pruefeSatt() { if (this.satt >= this.tagesBedarf() && !this.sattGemeldet) { this.sattGemeldet = true; this.melde('Satt für heute! Ab in den Kobel, oder leg noch Vorrat für morgen an.', 'gut'); } },
  friss() {
    if (!this.dabei.length || this.akt || this.sp.modus === 'luft' || this.sp.imWasser) return; const W = this.stand.phase === 'winter'; if (!W && this.sp.kraft > 96) { this.melde('Du bist gerade nicht hungrig.'); return; }
    this.beginne({ id: 'fressen', h: 'essen', d: 1.25 });
  },
  gepluendert(v) {
    if (v.schein) { this.melde('Der Häher findet nichts und zetert.', 'gut'); Klang.haeher(); return; } const i = this.stand.verstecke.indexOf(v); if (i < 0) return;
    this.stand.verstecke.splice(i, 1); this.stand.geklaut += v.n.length; v.weg = true; this.zeichneVerstecke(); Klang.haeher(); this.melde(`Der Häher hat dein Versteck ${gebietsName(v.x, v.z)} geplündert.`, 'rot');
  },
  erwischt(wer) {
    const n = this.dabei.length; this.dabei = []; this.sp.kraft = Math.max(12, this.sp.kraft - 30); this.schutz = 6; Klang.erwischt(); this.puff(this.sp.pos, 22, '#b4491c', 3); this.kam.ruettel = 1.5; this.akt = null; this.sp.haltung = null; this.laeuft = false; $('blende').classList.add('an');
    setTimeout(() => { this.anKobel(); this.kam.neu = true; this.laeuft = true; $('blende').classList.remove('an'); this.gross(wer === 'Katze' ? 'Knapp entkommen' : 'Losgerissen!', `${wer === 'Katze' ? 'Die Katze hat dich erwischt.' : wer === 'Fuchs' ? 'Der Fuchs hat dich erwischt.' : 'Der Habicht hat dich erwischt.'} ${n ? 'Deine Nüsse sind weg.' : 'Du sitzt wieder im Kobel.'}`); }, 750);
  },

  /* ----- Tages- und Jahresende ----- */
  tagesende(draussen) {
    const s = this.stand, W = s.phase === 'winter', b = [], letzter = s.tag >= (W ? WINTER_TAGE : HERBST_TAGE); this.sattGemeldet = false;
    if (!draussen) while (this.dabei.length && s.kobel.length < KOBEL_PLATZ) s.kobel.push(this.dabei.pop()); else if (this.dabei.length) { b.push(['Draußen übernachtet. Die Nüsse aus dem Maul sind weg.', 'rot']); this.dabei = []; }
    if (W) {
      const n = this.tagesBedarf(), q = this.satt / n; if (q >= 1) b.unshift(['Du bist satt eingeschlafen.', 'gut']); else if (q >= .6) b.unshift([`Mit knurrendem Magen, aber es reicht (${this.satt} von ${n}).`, '']); else { this.gescheitert(); return; }
    } else {
      // Nachts geht manchmal ein Versteck verloren, das ohne Deckung auf freier Fläche liegt
      for (const v of [...s.verstecke]) if (!hatDeckung(new V3(v.x, bodenHoehe(v.x, v.z), v.z)) && Math.random() < .1) { s.verstecke.splice(s.verstecke.indexOf(v), 1); s.geklaut += v.n.length; b.push([`Eine Wühlmaus hat das Versteck ${gebietsName(v.x, v.z)} geleert. Unter Bäumen liegt es sicherer.`, 'rot']); break; }
      const v = this.vorrat(), n = this.bedarf(); b.unshift([`Vorrat: ${v} von ${n}`, v >= n ? 'gut' : '']); b.push([`${s.verstecke.length} ${s.verstecke.length === 1 ? 'Versteck' : 'Verstecke'} im Wald, ${s.kobel.length} Nüsse im Kobel.`, '']);
    }
    if (W && letzter) { this.fruehling(); return; }
    let knopf = 'Nächster Morgen', titel = W ? 'Eine Winternacht' : `Ende von Tag ${s.tag}`, weiter = () => { if (letzter) { s.phase = 'winter'; s.tag = 1; } else s.tag++; this.starteTag(); };
    if (!W && letzter) { knopf = 'In den Winter'; titel = 'Es schneit'; b.push(['Ab jetzt zählt dein Gedächtnis: Deine Verstecke liegen unter dem Schnee. Wer in der Nähe schnuppert, bekommt eine Spur.', '']); }
    this.tafel(titel, b, [[knopf, weiter]]);
  },
  gescheitert() {
    const n = this.tagesBedarf(); this.tafel('Der Hunger war zu groß', [[`Satt: ${this.satt} von ${n}. Mindestens ${Math.ceil(n * .6)} hätten es sein müssen.`, 'rot'], ['Du kannst den Tag noch einmal versuchen oder das Jahr neu beginnen.', '']],
      [['Tag wiederholen', () => { this.stand = Speicher.lies('stand', this.stand); this.starteTag(); }], ['Jahr neu beginnen', () => { const s = this.stand; Object.assign(s, { phase: 'herbst', tag: 1, kobel: [], verstecke: [], gesammelt: 0, geklaut: 0 }); this.starteTag(); }]]);
  },
  fruehling() {
    // Aus vergessenen Verstecken keimen Bäume. Sie bleiben für alle weiteren Jahre in der Welt stehen.
    const s = this.stand, neu = []; s.geschafft++;
    for (const v of s.verstecke) {
      if (neu.length >= 5 || s.baeume.length + neu.length >= 24) break; const a = NUESSE[v.n[0]].art; if (Wald.some(b => Math.hypot(b.x - v.x, b.z - v.z) < b.r + 1.5) || [...s.baeume, ...neu].some(b => Math.hypot(b.x - v.x, b.z - v.z) < 2.5) || gebiet(v.x, v.z).pfad > .5) continue;
      neu.push({ x: v.x, z: v.z, art: a, alter: 1 });
    }
    const zahl = s.verstecke.length; this.laeuft = false; this.szeneArt = 'film'; this.C.clearViewOffset(); this.hud(false); setzeJahreszeit('fruehling'); this.tagT = .3; this.sp.h.wurzel.visible = false; for (const g of this.fundNetze) g.visible = false; this.items = []; this.zeichneItems();
    this.film = { t: 0, l: neu.map(j => { const g = baueJungbaum(j); g.scale.setScalar(.01); Welt.jungbaeume.add(g); return g; }) }; if (!neu.length) this.film.l = [null];
    const b = [['Du hast den Winter überstanden.', 'gut']]; if (zahl) b.push([neu.length ? `${zahl} ${zahl === 1 ? 'Versteck hast du' : 'Verstecke hast du'} nicht mehr gebraucht. ${neu.length === 1 ? 'Aus einem davon wächst jetzt ein Baum' : `Aus ${neu.length} davon wachsen jetzt Bäume`}: ${neu.map(j => (ARTEN[j.art] || { name: 'Haselstrauch' }).name + ' ' + gebietsName(j.x, j.z)).join(', ')}.` : 'Von deinen vergessenen Nüssen hat keine einen freien Platz zum Keimen gefunden.', '']); else b.push(['Du hast jede einzelne Nuss wiedergefunden. Dafür wächst dieses Jahr kein neuer Baum.', '']);
    b.push([`Gesammelt: ${s.gesammelt} Nüsse. An den Häher und andere verloren: ${s.geklaut}. Fundstücke: ${s.funde.length} von ${FUNDE.length}.`, '']);
    for (const j of s.baeume) j.alter++; s.baeume.push(...neu); s.jahr++; Object.assign(s, { phase: 'herbst', tag: 1, kobel: [], verstecke: [], gesammelt: 0, geklaut: 0 }); this.speichere(); Klang.fund(); Klang.stimmung = 'herbst';
    setTimeout(() => this.tafel('Frühling', b, [[`Weiter ins Jahr ${s.jahr}`, () => this.neuesJahr()]], true), 1800);
  },
  neuesJahr() { $('blende').classList.add('an'); setTimeout(() => { for (const n of Welt.netze) { this.S.remove(n); n.geometry.dispose(); } this.S.remove(Welt.bodenlaub, Welt.jungbaeume); Welt.bodenlaub.geometry.dispose(); baueWelt(this.S, this.stand.baeume); this.haeher.aufBaum(new V3(), 6, 16); this.sp.h.wurzel.visible = true; this.starteTag(); $('blende').classList.remove('an'); }, 500); },

  /* ----- Tafeln und Menüs ----- */
  tafel(titel, zeilen, knoepfe, unten) {
    this.laeuft = false; this.loese(); this.hud(false); const t = $('tafel'); t.classList.toggle('unten', !!unten); $('tafelT').textContent = titel; const z = $('tafelZ'); z.replaceChildren(...zeilen.map(([x, a]) => el('p', a, x)));
    $('tafelK').replaceChildren(...knoepfe.map(([x, f], i) => { const b = el('button', i ? 'zweit' : 'haupt', x); b.onclick = () => { Klang.klick(); t.hidden = true; f(); }; return b; })); t.hidden = false; $('tafelK').firstElementChild.focus({ preventScroll: true });
  },
  titel() {
    this.szeneArt = 'titel'; this.laeuft = false; this.hud(false); $('titel').hidden = false; $('pause').hidden = true; const s = this.stand; $('kWeiter').hidden = !s.begonnen; $('kNeu').className = s.begonnen ? 'zweit' : 'haupt'; $('kNeu').textContent = s.begonnen ? 'Neues Spiel' : 'Losspielen';
    if (s.begonnen) $('kWeiter').textContent = `Weiterspielen: Jahr ${s.jahr}, ${s.phase === 'winter' ? 'Winter' : 'Herbst'}, Tag ${s.tag}`;
    setzeJahreszeit('herbst'); this.fall.geometry.instanceCount = 90; this.tagT = .7; this.dabei = []; this.items = []; this.zeichneItems(); this.sp.h.wurzel.visible = true; this.anKobel(); this.sp.blick.set(.45, 0, 1).normalize(); for (let i = 0; i < 90; i++) this.sp.schritt(1 / 60, { x: 0, y: 0 }, 0);
  },
  pause(still) { if (this.szeneArt !== 'spiel') return; if (!this.laeuft) { if (!$('pause').hidden && !still) this.weiter(); return; } this.laeuft = false; this.loese(); this.fuelleFunde(); $('pause').hidden = false; $('kFortsetzen').focus({ preventScroll: true }); },
  weiter() { $('pause').hidden = true; $('titel').hidden = true; $('tafel').hidden = true; this.laeuft = true; this.hud(true); Klang.start(); if (!IST_TOUCH) Eingabe.fange($('bild')); if (document.activeElement) document.activeElement.blur(); Eingabe.sprung = Eingabe.aktion = Eingabe.fressen = false; },
  loese() { Eingabe.gefangen = false; if (document.pointerLockElement) document.exitPointerLock(); Eingabe.stab = Eingabe.blick = null; Eingabe.tx = Eingabe.ty = 0; Eingabe.tr = Eingabe.th = false; $('stab').hidden = true; },
  hud(an) { $('hud').hidden = !an; $('tasten').hidden = !(an && (IST_TOUCH || Eingabe.spTouch)); if (an) this.zeigeZiel(); },
  fuelleFunde() { $('funde').replaceChildren(...FUNDE.map(f => { const hat = this.stand.funde.includes(f.id), l = el('li', hat ? 'hat' : ''); l.append(el('b', '', hat ? f.name : 'Noch nicht gefunden'), el('span', '', hat ? 'Liegt sicher im Kobel.' : f.tipp)); return l; })); },
  verdrahte() {
    const knopf = (id, f) => { $(id).onclick = () => { Klang.start(); Klang.klick(); f(); }; };
    knopf('kWeiter', () => this.starteTag()); knopf('kNeu', () => { const s = this.stand; if (s.begonnen) this.tafelNeu(); else this.starteTag(); }); knopf('kFortsetzen', () => this.weiter()); knopf('kTitel', () => this.titel()); knopf('kPause', () => this.pause()); knopf('kOptTitel', () => { $('titel').hidden = true; $('optionen').hidden = false; this.optVon = 'titel'; }); knopf('kOptPause', () => { $('pause').hidden = true; $('optionen').hidden = false; this.optVon = 'pause'; }); knopf('kOptZu', () => { $('optionen').hidden = true; $(this.optVon).hidden = false; });
    const regler = (id, n, f) => { const e = $(id); e.value = Einst[n]; e.oninput = () => { Einst[n] = +e.value; speichereEinst(); f && f(); }; }; regler('oTon', 'ton', () => { Klang.start(); Klang.pegel(); }); regler('oMusik', 'musik', () => { Klang.start(); Klang.pegel(); }); regler('oMaus', 'maus');
    const haken = (id, n, f) => { const e = $(id); e.checked = Einst[n]; e.onchange = () => { Einst[n] = e.checked; speichereEinst(); f && f(); }; }; haken('oHand', 'linkshand', () => document.body.classList.toggle('links', Einst.linkshand)); haken('oInv', 'invertiert'); haken('oFrieden', 'friedlich'); document.body.classList.toggle('links', Einst.linkshand);
    const g = $('oGrafik'); g.value = Einst.grafik; g.onchange = () => { Einst.grafik = g.value; speichereEinst(); Stufe = GRAFIK[g.value]; this.skala = 1; Gelaende.gras.geometry.instanceCount = Stufe.gras; this.groesse(); $('oGrafikH').hidden = false; };
    document.body.classList.toggle('touch', IST_TOUCH);
    $('slots').replaceChildren(...Array.from({ length: TRAGEN }, () => el('i')));
  },
  tafelNeu() { $('titel').hidden = true; this.tafel('Neues Spiel?', [['Dein bisheriger Wald mit allen gewachsenen Bäumen und Fundstücken geht dabei verloren.', '']], [['Abbrechen', () => this.titel()], ['Neu beginnen', () => { const alt = this.stand.baeume.length; Speicher.loesch('stand'); this.stand = this.neuerStand(); if (alt) this.neuesJahr(); else this.starteTag(); }]]); },

  /* ----- Hauptschleife ----- */
  takt(jetzt) {
    requestAnimationFrame(this.takt); const roh = (jetzt - this.letzte) / 1000; this.letzte = jetzt; if (this.stopp) return;
    this.messe(roh); this.tick(Math.min(.05, Math.max(.001, roh)));
    // Auf langsamen Geräten den Schatten nur jedes dritte Bild neu berechnen
    this.bildNr = (this.bildNr || 0) + 1; this.R.shadowMap.autoUpdate = !this.sparen; if (this.sparen && this.bildNr % 3 === 0) this.R.shadowMap.needsUpdate = true;
    this.R.render(this.S, this.C);
  },
  /** Passt die Auflösung an, wenn das Gerät nicht hinterherkommt. */
  messe(d) { this.mz = (this.mz || 0) + d; this.mn = (this.mn || 0) + 1; if (this.mz < 1.5) return; const ms = this.mz / this.mn * 1000; this.mz = this.mn = 0; this.ms = ms; if (document.hidden) return; const alt = this.skala; if (ms > 26) this.skala = Math.max(.5, this.skala * .86); else if (ms < 17.5 && this.skala < 1) this.skala = Math.min(1, this.skala * 1.06); if (Math.abs(alt - this.skala) > .02) this.groesse(); if (ms > 32 && this.skala <= .55) Gelaende.gras.geometry.instanceCount = Math.max(1500, Gelaende.gras.geometry.instanceCount * .7 | 0); this.sparen = ms > 30 && this.skala <= .6 || (this.sparen && ms > 20); },

  tick(dt) {
    this.zeit += dt; Uni.uZeit.value = this.zeit; const sp = this.sp;
    if (this.szeneArt === 'spiel') { if (this.laeuft) this.spielTick(dt); }
    else if (this.szeneArt === 'titel') this.titelTick(dt); else if (this.szeneArt === 'film') this.filmTick(dt);
    this.t.bewege(dt); Uni.uSpieler.value.copy(sp.pos); if (this.szeneArt === 'film') Uni.uSpieler.value.copy(this.C.position); Uni.uKamera.value.copy(this.C.position);
    setzeTageszeit(this.tagT, Uni.uSchnee.value > .5, this.szeneArt === 'film' ? this.kam.ziel : sp.pos); this.glanz.material.uniforms.uH.value = this.R.domElement.height;
    Klang.takt(dt, this.laeuft ? sp.v.length() : 0, Licht.nacht > .5);
    this.fundNetze.forEach((g, i) => { g.children[0].rotation.y = this.zeit * 1.4 + i; g.children[0].position.y = .3 + Math.sin(this.zeit * 2 + i) * .05; });
  },

  spielTick(dt) {
    const s = this.stand, sp = this.sp, W = s.phase === 'winter', E = Eingabe; E.lies(dt); this.schutz -= dt; this.futterZeit -= dt;
    // Tätigkeit läuft: Bewegung oder Sprung bricht sie ab
    if (this.akt) {
      const a = this.akt; a.uhr += dt; a.ton -= dt; if (a.ton < 0) { a.ton = a.h === 'essen' ? .5 : .16; if (a.h === 'graben') { Klang.graben(); if (sp.modus === 'boden') { _w.copy(sp.pos).addScaledVector(sp.blick, .32); this.puff(_w, 3, W ? '#eef3f9' : '#7a5430', 1.5); } } else if (a.h === 'essen') Klang.knabbern(); else if (a.h === 'schnuppern' && a.uhr < .1) Klang.schnuppern(); }
      if (a.uhr > .2 && (Math.hypot(E.x, E.y) > .5 || E.sprung) && a.id !== 'schnuppern') { this.akt = null; sp.haltung = null; }
      else if (a.uhr >= a.d) { this.akt = null; sp.haltung = null; if (a.id === 'fressen') { this.dabei.sort((x, y) => NUESSE[y].wert - NUESSE[x].wert); const n = this.dabei.pop(), w = NUESSE[n].wert; if (W) { this.satt += w; this.pruefeSatt(); } sp.kraft = Math.min(100, sp.kraft + 16 + w * 9); } else this.fuehreAus(a); if (!this.laeuft) return; }
    }
    const m = this.akt ? null : this.moeglich(); if (E.aktion && m) this.beginne(m); if (E.fressen) this.friss(); E.aktion = E.fressen = false;

    const n = Math.ceil(dt / (1 / 90)); for (let i = 0; i < n; i++) sp.schritt(dt / n, E, this.kam.yaw);
    sp.zeige(dt, this.zeit); sp.h.nuss.visible = this.dabei.length > 0 && sp.haltung !== 'essen'; this.kam.bewege(dt, sp);
    const tempo = sp.v.length(); sp.kraft = klemme(sp.kraft - dt * (sp.imWasser ? 3 : sp.rennt && tempo > 6.5 ? 2.3 : tempo > .5 ? .38 : .12) * (W ? 1.25 : 1), 0, 100);
    if (sp.kraft <= 1 && !this.muede) { this.muede = true; this.melde(this.dabei.length ? 'Du bist erschöpft. Friss eine Nuss!' : 'Du bist erschöpft. Such dir etwas zu fressen.', 'rot'); } if (sp.kraft > 12) this.muede = false;

    // Aufsammeln im Vorbeilaufen
    for (const o of this.items) if (!o.weg && o.p.distanceToSquared(sp.pos) < .62) {
      if (this.dabei.length >= TRAGEN) { if (this.vollZeit === undefined || this.zeit - this.vollZeit > 6) { this.vollZeit = this.zeit; this.melde('Mehr passt nicht ins Maul. Vergrab etwas oder bring es zum Kobel.'); } continue; }
      o.weg = true; this.dabei.push(o.a); s.gesammelt++; Klang.nuss(NUESSE[o.a].wert); this.puff(o.p, 6, '#ffd27a', 1.4); this.zeichneItems(); this.fliegText(`${NUESSE[o.a].name} +${NUESSE[o.a].wert}`, o.p); if (this.dabei.length >= 3) this.lern(4);
    }
    FUNDE.forEach((f, i) => { if (this.fundNetze[i].visible && f.pos.distanceTo(sp.pos) < 1.1) { s.funde.push(f.id); this.fundNetze[i].visible = false; Klang.fund(); this.puff(f.pos, 24, '#ffe08a', 2.6); this.gross(f.name, `Fundstück ${s.funde.length} von ${FUNDE.length}`); const alt = Speicher.lies('stand', null); if (alt) { alt.funde = s.funde; Speicher.schreib('stand', alt); } } });

    // Einführung
    if (s.tutorial === 0 && tempo > 3) this.lern(0); if (s.tutorial === 1 && sp.modus === 'klettern' && sp.pos.y > bodenHoehe(sp.pos.x, sp.pos.z) + 2.6) this.lern(1); if (s.tutorial === 2 && sp.k && sp.k.flach && sp.pos.y > bodenHoehe(sp.pos.x, sp.pos.z) + 1.8) this.lern(2);

    this.haeher.v.wurzel.visible = !W; if (!W) this.haeher.bewege(dt, sp, this);
    const frieden = Einst.friedlich; for (const g of [this.fuchs, this.katze]) { if (frieden) g.v.wurzel.visible = false; else if (this.laeuft) g.bewege(dt, sp, this, this.zeit); } if (!frieden && this.laeuft) this.habicht.bewege(dt, sp, this);

    // Duftspur im Winter: Funken ziehen vom Eichhörnchen zum Versteck
    if (this.spur) { const q = this.spur; q.t -= dt; if (q.t < 0) this.spur = null; else if (Math.random() < dt * 55) { const k = Math.random(), x = mische(sp.pos.x, q.x, k), z = mische(sp.pos.z, q.z, k); _w.set(x, Math.max(bodenHoehe(x, z), WASSER_Y) + .15 + Math.random() * .3, z); _s.set((q.x - sp.pos.x) / Math.max(q.d, .5) * 1.6, .35, (q.z - sp.pos.z) / Math.max(q.d, .5) * 1.6); this.t.neu(_w, _s, '#ffc35c', .11, .9, -.2); } }

    // Tageslauf
    this.tagT += dt / TAG_DAUER * (this.tagT > .9 ? 1.6 : 1); if (this.tagT > .8 && !this.gewarnt) { this.gewarnt = true; this.melde('Es wird dunkel. Zurück zum Kobel und schlafen legen!'); Klang.eule(); } if (this.tagT >= 1.06 && !this.akt) { this.tagesende(true); return; }
    this.anzeige(dt, m);
  },

  anzeige(dt, m) {
    const s = this.stand, sp = this.sp, W = s.phase === 'winter', H = this.hudAlt || (this.hudAlt = {}), setze = (id, k, v) => { const q = id + k; if (H[q] !== v) { H[q] = v; k === 'text' ? $(id).textContent = v : k === 'hidden' ? $(id).hidden = v : $(id).style.setProperty(k, v); } };
    setze('tagText', 'text', `${W ? 'Winter' : 'Herbst'}, Tag ${s.tag} von ${W ? WINTER_TAGE : HERBST_TAGE}`); setze('sonne', '--t', klemme(this.tagT, 0, 1).toFixed(3));
    const ist = W ? this.satt : this.vorrat(), soll = W ? this.tagesBedarf() : this.bedarf(); setze('vorratText', 'text', `${W ? 'Satt' : 'Vorrat'} ${ist} / ${soll}`); setze('vorratBalken', '--b', klemme(ist / soll, 0, 1).toFixed(3)); setze('kraftBalken', '--b', (sp.kraft / 100).toFixed(2)); $('kraftBalken').classList.toggle('leer', sp.kraft < 22);
    const d = this.dabei.join(); if (H.d !== d) { H.d = d; [...$('slots').children].forEach((e, i) => { const a = this.dabei[i]; e.className = a ? 'voll ' + a : ''; e.title = a ? NUESSE[a].name : ''; }); }
    setze('aktText', 'text', m ? m.t : ''); setze('aktion', 'hidden', !m && !this.akt); setze('aktTaste', 'hidden', !!this.akt); if (this.akt) setze('aktText', 'text', this.akt.t || 'Mjam'); setze('aktion', '--p', this.akt ? klemme(this.akt.uhr / this.akt.d, 0, 1).toFixed(2) : '0'); setze('tAktion', 'hidden', !m); const hungrig = this.dabei.length > 0 && (W || sp.kraft < 80); setze('tFressen', 'hidden', !hungrig); setze('fressHinweis', 'hidden', !hungrig || IST_TOUCH);
    if (this.meldeZeit > 0) { this.meldeZeit -= dt; if (this.meldeZeit <= 0) $('meldung').className = ''; } if (this.gefahrZeit > 0) { this.gefahrZeit -= dt; if (this.gefahrZeit <= 0) $('vignette').classList.remove('an'); }
    // Zielring
    const z = sp.zielSprung ? null : sp.ziel, R = this.ring; R.visible = !!z; if (z) { R.position.copy(z.p); R.position.y += .06; R.scale.setScalar(1 + Math.sin(this.zeit * 5) * .07); R.quaternion.copy(this.C.quaternion); R.rotateX(-.9); }
    // Wegweiser zum Kobel und Warnzeichen über Gefahren
    this.zeiger('wegKobel', Welt.kobel, sp.pos.distanceTo(Welt.kobel) > 7 && (s.tutorial >= 5 || W), Math.round(sp.pos.distanceTo(Welt.kobel) * .37) + ' m');
    const J = this.haeher, F = [this.fuchs, this.katze].find(g => !Einst.friedlich && (g.z === 'jagt' || g.z === 'lauert')); _w.copy(J.pos).setY(J.pos.y + .5); this.zeiger('wegHaeher', _w, !W && ['merkt', 'hin', 'graebt'].includes(J.z), 'Häher'); if (F) _w.copy(F.pos).setY(F.pos.y + 1.9); this.zeiger('wegJaeger', _w, !!F, F ? (F.f ? 'Fuchs' : 'Katze') : '');
  },
  /** Beschriftung an einem Weltpunkt; außerhalb des Bildes klebt sie am Rand. */
  zeiger(id, p, an, text) {
    const e = $(id); if (e.hidden === an) e.hidden = !an; if (!an) return; _q.copy(p).project(this.C); let x = _q.x, y = _q.y; const hinten = _q.z > 1; if (hinten) { x = -x; y = -y; }
    const rand = hinten || Math.abs(x) > .88 || Math.abs(y) > .8; if (rand) { const k = Math.max(Math.abs(x) / .88, Math.abs(y) / .72, .01); x /= k; y /= k; } e.style.transform = `translate(${((x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - y * .5) * innerHeight).toFixed(1)}px) translate(-50%,-50%)`; const t = e.lastElementChild; if (t.textContent !== text) t.textContent = text;
  },
  fliegText(t, p) { const e = el('span', 'flieg', t); _q.copy(p).project(this.C); e.style.left = (_q.x * .5 + .5) * 100 + '%'; e.style.top = (.5 - _q.y * .5) * 100 + '%'; $('hud').append(e); setTimeout(() => e.remove(), 1100); },

  titelTick(dt) {
    const sp = this.sp; sp.ruhe += dt; sp.v.set(0, 0, 0); sp.zeige(dt, this.zeit); sp.h.nuss.visible = false; const hoch = innerHeight > innerWidth, w = .55 + Math.sin(this.zeit * .13) * .28, d = hoch ? 2.5 : 1.95; this.ring.visible = false;
    this.C.position.set(sp.pos.x + Math.sin(w) * d, sp.pos.y + .55 + Math.sin(this.zeit * .2) * .08, sp.pos.z + Math.cos(w) * d); this.C.lookAt(sp.pos.x, sp.pos.y + (hoch ? .05 : .3), sp.pos.z);
    if (!hoch) this.C.setViewOffset(innerWidth, innerHeight, -innerWidth * .19, 0, innerWidth, innerHeight); else this.C.clearViewOffset(); this.C.fov = hoch ? 50 : 40; this.C.updateProjectionMatrix();
    this.haeher.v.wurzel.visible = this.fuchs.v.wurzel.visible = this.katze.v.wurzel.visible = this.habicht.v.wurzel.visible = false; this.tagT = .7;
  },
  filmTick(dt) {
    const f = this.film; f.t += dt; const i = Math.floor(f.t / 5) % f.l.length, g = f.l[i], q = f.t % 5, k = weich(.4, 3, f.t - i * .3); for (const b of f.l) if (b) b.scale.setScalar(mische(.01, 1.5, k)); const p = g ? g.position : _s.set(0, bodenHoehe(0, 0) + 5, 0), w = f.t * .22 + i * 2, d = g ? 3.8 : 15; this.kam.ziel.copy(p).setY(p.y + (g ? .75 : 1)); this.ring.visible = false;
    this.C.position.set(p.x + Math.sin(w) * d, p.y + (g ? 1.35 : 3) + q * .05, p.z + Math.cos(w) * d); this.C.position.y = Math.max(this.C.position.y, bodenHoehe(this.C.position.x, this.C.position.z) + .4); this.C.lookAt(_w.copy(this.kam.ziel).setY(this.kam.ziel.y - (g ? .8 : 3))); this.haeher.v.wurzel.visible = this.fuchs.v.wurzel.visible = this.katze.v.wurzel.visible = false; this.versteckNetz.count = 0;
  }
};
addEventListener('DOMContentLoaded', () => setTimeout(() => Spiel.init(), 60));   // kurz warten, damit der Ladebildschirm erscheint
