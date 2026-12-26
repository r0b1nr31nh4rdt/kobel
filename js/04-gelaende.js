/* =====================================================================
   04 – GELÄNDE, WASSER, GRAS, HIMMEL
   Die Welt ist eine Höhenkarte. Spielbar ist der Kreis mit Radius WELT_R,
   dahinter steigen bewaldete Hügel an.
   Himmelsrichtungen: -z Norden, +z Süden, +x Osten, -x Westen.
   ===================================================================== */
const WELT_R = 80, FELD = 240, SCHRITT = 1.25, GN = FELD / SCHRITT + 1;
const WASSER_Y = -1.05;
const TEICH = { x: 42, z: -36, r: 11 };
const GARTEN = { x: 0, z: 52, b: 22, t: 19 };      // Mittelpunkt, halbe Breite, halbe Tiefe

const bachX = (z) => 36 + 6 * Math.sin(z * .045) + 2 * Math.sin(z * .13);

/** Wie stark gehört ein Punkt zu welchem Gebiet? Werte 0..1. */
function gebiet(x, z) {
  const fleck = fbm(x * .05 + 30, z * .05 - 12) * 9;
  const fichte = 1 - weich(24, 33, Math.hypot(x + 4, z + 54) + fleck);
  const buche = 1 - weich(25, 34, Math.hypot(x + 48, z - 6) + fleck);
  const garten = (1 - weich(GARTEN.b - 1, GARTEN.b + 1.5, Math.abs(x - GARTEN.x))) * (1 - weich(GARTEN.t - 1, GARTEN.t + 1.5, Math.abs(z - GARTEN.z)));
  const bach = Math.abs(x - bachX(z)), teich = Math.hypot(x - TEICH.x, z - TEICH.z) / TEICH.r;
  const ufer = Math.max(1 - weich(2, 6, bach), 1 - weich(.8, 1.35, teich));
  const wiese = weich(4, 14, x - bachX(z)) * (1 - ufer);
  const pfadX = 3 * Math.sin(z * .11);                                  // Trampelpfad Garten → alte Eiche
  const pfad = (1 - weich(.7, 1.7, Math.abs(x - pfadX + 5))) * weich(3, 7, z) * (1 - weich(GARTEN.z - GARTEN.t - 1, GARTEN.z - GARTEN.t + 1, z));
  return { fichte, buche, garten, ufer, wiese, pfad };
}
/** Name des Gebiets für Texte wie „ein Versteck am Bach". */
function gebietsName(x, z) {
  const g = gebiet(x, z);
  if (Math.hypot(x, z) < 9) return 'bei der alten Eiche';
  if (Math.hypot(x - TEICH.x, z - TEICH.z) < TEICH.r + 5) return 'am Teich';
  if (g.garten > .5) return 'im Garten';
  if (Math.abs(x - bachX(z)) < 7) return 'am Bach';
  if (g.fichte > .5) return 'im Fichtenwald';
  if (g.buche > .5) return 'im Buchenwald';
  if (g.wiese > .5) return 'auf der Wiese';
  return x < 0 ? 'im Westwald' : 'im Ostwald';
}

function rohHoehe(x, z) {
  let h = fbm(x * .018, z * .018) * 4.2 + fbm(x * .07 + 50, z * .07) * .7;
  const g = gebiet(x, z);
  h = Math.max(h, -.55 + .2 * h);
  h = mische(h, .35, g.garten);
  h += 1.1 * (1 - weich(2, 13, Math.hypot(x, z)));                       // kleiner Hügel unter der Kobel-Eiche
  const bach = Math.abs(x - bachX(z));
  h = mische(-.15 + fbm(x * .1, z * .1) * .25, h, weich(4, 17, bach));
  const teich = Math.hypot(x - TEICH.x, z - TEICH.z) / TEICH.r;
  h = mische(-.2, h, weich(1, 1.9, teich));
  const r = Math.hypot(x, z);
  h += Math.pow(Math.max(0, Math.min(r, 113) - WELT_R - 1), 1.25) * .3;
  h -= 1.75 * (1 - weich(1.5, 4.4, bach));
  h -= 2.3 * (1 - weich(.55, 1.03, teich)) * weich(4, 7, bach + 3);
  h += 2.9 * (1 - weich(1.2, 3.4, Math.hypot(x - TEICH.x - 2, z - TEICH.z + 1)));  // Inselchen
  return h;
}

const hoehenfeld = new Float32Array(GN * GN);
function baueHoehenfeld() {
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) hoehenfeld[j * GN + i] = rohHoehe(i * SCHRITT - FELD / 2, j * SCHRITT - FELD / 2);
}
/** Bodenhöhe an beliebiger Stelle; rechnet mit denselben Dreiecken wie die Grafik. */
function bodenHoehe(x, z) {
  const fx = klemme((x + FELD / 2) / SCHRITT, 0, GN - 1.001), fz = klemme((z + FELD / 2) / SCHRITT, 0, GN - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GN + i;
  const a = hoehenfeld[k], b = hoehenfeld[k + 1], c = hoehenfeld[k + GN], d = hoehenfeld[k + GN + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
function bodenNormale(x, z, ziel) {
  const e = .5;
  return ziel.set(bodenHoehe(x - e, z) - bodenHoehe(x + e, z), 2 * e, bodenHoehe(x, z - e) - bodenHoehe(x, z + e)).normalize();
}

const Gelaende = { netz: null, wasser: null, gras: null, himmel: null };

function baueGelaende(szene) {
  baueHoehenfeld();
  const pos = new Float32Array(GN * GN * 3), nor = new Float32Array(GN * GN * 3), farb = new Float32Array(GN * GN * 3), uv = new Float32Array(GN * GN * 2);
  const idx = new Uint32Array((GN - 1) * (GN - 1) * 6);
  const n = new V3(), c = new THREE.Color(), F = (h) => new THREE.Color(h);
  const cWald = F('#96683a'), cFichte = F('#77603c'), cBuche = F('#b3692a'), cWiese = F('#8c9440'), cGarten = F('#6f9138'), cUfer = F('#5e4c34'), cPfad = F('#a08460'), cGras = F('#7a7c36');
  for (let j = 0, k = 0; j < GN; j++) for (let i = 0; i < GN; i++, k++) {
    const x = i * SCHRITT - FELD / 2, z = j * SCHRITT - FELD / 2, g = gebiet(x, z), f = fbm(x * .16, z * .16);
    pos[k * 3] = x; pos[k * 3 + 1] = hoehenfeld[k]; pos[k * 3 + 2] = z;
    bodenNormale(x, z, n); nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
    uv[k * 2] = x / 5; uv[k * 2 + 1] = z / 5;
    c.copy(cWald).lerp(cGras, weich(-.25, .35, f)).lerp(cFichte, g.fichte).lerp(cBuche, g.buche * (.75 + f * .4)).lerp(cWiese, g.wiese)
      .lerp(cGarten, g.garten).lerp(cPfad, g.pfad * .9).lerp(cUfer, g.ufer * .8);
    c.multiplyScalar(1 + f * .22);
    farb[k * 3] = c.r; farb[k * 3 + 1] = c.g; farb[k * 3 + 2] = c.b;
  }
  for (let j = 0, q = 0; j < GN - 1; j++) for (let i = 0; i < GN - 1; i++) {
    const a = j * GN + i; idx[q++] = a; idx[q++] = a + GN; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = a + GN; idx[q++] = a + GN + 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(farb, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  Gelaende.netz = new THREE.Mesh(geo, naturMaterial(new THREE.MeshLambertMaterial({ map: Tex.boden, vertexColors: true }), { schnee: 1.15 }));
  Gelaende.netz.receiveShadow = true;
  szene.add(Gelaende.netz);
  baueWasser(szene); baueGras(szene); baueHimmel(szene);
}

/* ---------- Wasser --------------------------------------------------- */
function baueWasser(szene) {
  // Gitter über Bach und Teich; jeder Punkt kennt seine Wassertiefe, daraus entstehen Ufersaum und Farbe
  const p = [], ix = [], tief = [];
  const gitter = (nx, nz, ort) => {
    const o = p.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const [x, z] = ort(i / nx, j / nz); p.push(x, WASSER_Y, z); tief.push(WASSER_Y - bodenHoehe(x, z)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i; ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  };
  gitter(12, 200, (u, v) => { const z = -FELD / 2 + FELD * v; return [bachX(z) - 5 + 10 * u, z]; });
  gitter(28, 28, (u, v) => [TEICH.x - 14 + 28 * u, TEICH.z - 14 + 28 * v]);
  // Wo das Teichgitter den Bach überdeckt, gewinnt der Teich (sonst doppelt durchsichtig)
  for (let i = 0; i < 13 * 201; i++) if (Math.abs(p[i * 3] - TEICH.x) < 13.9 && Math.abs(p[i * 3 + 2] - TEICH.z) < 13.9) tief[i] = -1;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aTiefe', new THREE.Float32BufferAttribute(tief, 1)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({
    transparent: true, fog: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), Uni, { uHimmel: { value: new THREE.Color('#9fc0d8') } }),
    vertexShader: `attribute float aTiefe; varying float vT; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vT=aTiefe; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying float vT; varying vec3 vW; uniform float uZeit,uSchnee; uniform vec3 uKamera,uSonne,uSonnenfarbe,uHimmel;
      #include <common>
      #include <fog_pars_fragment>
      ${GLSL_RAUSCH}
      float w(vec2 p){ return rauschen3(vec3(p*1.4, uZeit*.5))+.5*rauschen3(vec3(p*3.1+vec2(0.,uZeit*1.2), uZeit*.8)); }
      void main(){
        vec2 p=vW.xz; float e=.12; vec3 n=normalize(vec3(w(p-vec2(e,0.))-w(p+vec2(e,0.)), 6.*(1.+uSchnee*3.)*e*4., w(p-vec2(0.,e))-w(p+vec2(0.,e))));
        vec3 v=normalize(uKamera-vW); float f=.06+.94*pow(1.-max(dot(n,v),0.),4.);
        vec3 tief=mix(vec3(.05,.10,.075), vec3(.28,.36,.42), uSchnee);
        vec3 c=mix(tief*(.5+uSonnenfarbe*.5), uHimmel, f);
        c+=uSonnenfarbe*pow(max(dot(reflect(-uSonne,n),v),0.),90.)*1.4;
        if(vT<-.12) discard;
        float saum=1.-smoothstep(.0,.16+.08*w(p*.7+uZeit*.1),vT); c=mix(c, vec3(.75,.8,.78)*(.35+uSonnenfarbe*.6), saum*.55*step(.5,w(p*1.7)));
        c=mix(vec3(.16,.12,.07)*(.4+uSonnenfarbe), c, smoothstep(-.05,.5,vT)*.7+.3);
        gl_FragColor=vec4(c, smoothstep(-.1,.45,vT)*mix(.78,.97,f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  Gelaende.wasser = new THREE.Mesh(g, m); szene.add(Gelaende.wasser);
}

/* ---------- Gras ------------------------------------------------------
   Es gibt nur einen Grasteppich von GRAS_R*2 Kantenlänge. Der Shader schiebt
   jeden Halm so um den Spieler herum, dass überall Gras zu sein scheint. */
const GRAS_R = 19;
function baueGras(szene) {
  const N = 256, d = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat;
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) {
    const x = (i + .5) / N * FELD - FELD / 2, z = (j + .5) / N * FELD - FELD / 2, g = gebiet(x, z);
    let dichte = mische(.42 + fbm(x * .12, z * .12) * .5, .1, Math.max(g.fichte, g.buche * .8));
    dichte = mische(dichte, 1, g.wiese); dichte = mische(dichte, .42, g.garten);
    dichte *= 1 - g.pfad; if (bodenHoehe(x, z) < WASSER_Y + .25) dichte = 0;
    d[k] = H(bodenHoehe(x, z)); d[k + 1] = H(klemme(dichte, 0, 1)); d[k + 2] = H(klemme(g.garten * -.6 + g.wiese * .5 + .4 + fbm(x * .06, z * .06), 0, 1)); d[k + 3] = H(1);
  }
  const karte = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  karte.magFilter = karte.minFilter = THREE.LinearFilter; karte.needsUpdate = true;

  const g = new THREE.InstancedBufferGeometry();
  // Ein Halm: schmales Dreieck mit Knick (5 Punkte)
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.36, .5, 0, .36, .5, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const n = 26000, a = new Float32Array(n * 4), r = zufall(5);
  for (let i = 0; i < n * 4; i++) a[i] = r();
  g.setAttribute('aHalm', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = Stufe.gras;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, Uni, { uKarte: { value: karte } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aHalm; uniform sampler2D uKarte; uniform vec3 uSpieler,uKamera; uniform float uZeit,uWind,uSchnee; varying vec2 vHalm; varying float vTon;`)
      .replace('#include <begin_vertex>', `
      vec2 mitte = uSpieler.xz;
      vec2 o = aHalm.xy*${(GRAS_R * 2).toFixed(1)};
      vec2 xz = mitte + mod(o-mitte, ${(GRAS_R * 2).toFixed(1)}) - ${GRAS_R.toFixed(1)};
      vec4 k = texture2D(uKarte, xz/${FELD.toFixed(1)}+.5);
      float rand = 1.-smoothstep(${(GRAS_R * .72).toFixed(1)}, ${GRAS_R.toFixed(1)}, length(xz-mitte));
      float gross = step(aHalm.z, k.g*1.15)*rand*(.35+.65*k.g)*(1.-uSchnee*.62);
      gross *= smoothstep(.5,1.6,distance(xz,uKamera.xz));
      float hoch = (.16+.34*aHalm.w)*gross;
      float w = aHalm.z*61.; vec2 richt = vec2(cos(w),sin(w));
      vec3 transformed = vec3(xz.x, k.r-.02, xz.y);
      transformed.xz += richt*position.x*.055*step(.01,gross);
      float bie = position.y*position.y;
      vec2 wind = vec2(sin(uZeit*1.7+xz.x*.35+xz.y*.2), cos(uZeit*1.3+xz.y*.4))*.09*uWind + richt.yx*(aHalm.w-.5)*.22;
      vec2 weg = xz-uSpieler.xz; float na = 1.-smoothstep(.1,.65,length(weg)); na *= 1.-smoothstep(.2,.8,abs(uSpieler.y-k.r));
      wind += normalize(weg+.001)*na*.35;
      transformed.xz += wind*bie*gross; transformed.y += position.y*hoch*(1.-na*.55);
      vHalm = vec2(position.y, aHalm.w); vTon = k.b;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHalm; varying float vTon; uniform float uSchnee,uFruehling;')
      .replace('#include <color_fragment>', `
      vec3 gruen = mix(vec3(.10,.16,.03), vec3(.30,.36,.07), vHalm.x);
      vec3 duerr = mix(vec3(.17,.13,.04), vec3(.62,.46,.15), vHalm.x);
      diffuseColor.rgb = mix(gruen, duerr, clamp(vTon*.9+(vHalm.y-.5)*.5,0.,1.)*(1.-uFruehling*.85))*(.85+.3*vHalm.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75,.80,.88), uSchnee*(.25+.55*vHalm.x));`)
      // Rückseiten nicht abdunkeln: Halme bekommen immer das Licht von oben
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  Gelaende.gras = new THREE.Mesh(g, m); Gelaende.gras.frustumCulled = false; Gelaende.gras.receiveShadow = true;
  szene.add(Gelaende.gras);
}

/* ---------- Himmel und Tageszeit ------------------------------------- */
function baueHimmel(szene) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: Object.assign({ uOben: { value: new THREE.Color() }, uUnten: { value: new THREE.Color() }, uNacht: { value: 0 }, uWolken: { value: .5 } }, Uni),
    vertexShader: 'varying vec3 vR; void main(){ vR=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vR; uniform vec3 uOben,uUnten,uSonne,uSonnenfarbe; uniform float uNacht,uZeit,uWolken;
      ${GLSL_RAUSCH}
      void main(){ vec3 r=normalize(vR); float h=max(r.y,0.);
        vec3 c=mix(uUnten,uOben,pow(smoothstep(0.,.75,h),.65));
        float s=max(dot(r,uSonne),0.);
        c+=uSonnenfarbe*(pow(s,6.)*.12+pow(s,60.)*.3+smoothstep(.9992,.9997,s)*4.)*(1.-uNacht);
        if(r.y>.02){ vec2 p=r.xz/(r.y+.12)*1.3+uZeit*.006; float w=rauschen3(vec3(p,1.))*.5+rauschen3(vec3(p*2.2,4.))*.3+rauschen3(vec3(p*4.7,9.))*.2;
          float d=smoothstep(1.-uWolken*.75,1.15-uWolken*.45,w+.18)*smoothstep(.02,.25,r.y);
          c=mix(c, mix(uUnten*1.05+uSonnenfarbe*.12, uOben*.7, uNacht*.7), d*.8); }
        vec3 z=floor(r*170.); float st=step(.9975,rnd3(z))*uNacht*smoothstep(.1,.4,r.y); c+=st*.8;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  Gelaende.himmel = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m);
  Gelaende.himmel.frustumCulled = false; Gelaende.himmel.renderOrder = -1;
  szene.add(Gelaende.himmel);
}

/* Farbtafel: t = 0 früher Morgen … 1 Nacht. Dazwischen wird gemischt.
   [t, Himmel oben, Horizont/Nebel, Sonnenfarbe, Sonnenstärke, Umgebungslicht, Nebeldichte, Nacht] */
const TAG_HERBST = [
  [0,   '#5b86b5', '#f3c9a0', '#ffb27a', 2.2, 1.35, .020, .0],
  [.12, '#4d8cc9', '#f0dcc0', '#ffdcae', 3.2, 1.6,  .013, .0],
  [.45, '#3f86cf', '#d3e2ea', '#fff0d8', 3.7, 1.75, .009, .0],
  [.72, '#4a83c0', '#f3d3a2', '#ffd092', 3.6, 1.55, .011, .0],
  [.88, '#4d5f9a', '#f29a63', '#ff9450', 2.6, 1.25, .014, .1],
  [1,   '#0f1830', '#28365a', '#8fa9e0', .9,  .85,  .018, 1]
];
const TAG_WINTER = [
  [0,   '#7d9cc4', '#f0d3cc', '#ffc7a8', 1.18, 1.02,  .016, .0],
  [.12, '#7aa2cc', '#e6e6ec', '#ffe6cf', 1.55, 1.14,  .014, .0],
  [.45, '#7fa9d2', '#dfe8f0', '#fff4e6', 1.74, 1.20,  .015, .0],
  [.72, '#7398c6', '#ecdcd6', '#ffd9b4', 1.61, 1.08,  .016, .0],
  [.88, '#5a679c', '#d9a0a0', '#ffab86', 1.24, 0.84,  .019, .1],
  [1,   '#121c38', '#33436b', '#9db6ea', 0.68, 0.60,  .021, 1]
];
const Licht = { sonne: null, himmel: null, nebel: null, nacht: 0 };
function baueLicht(szene) {
  Licht.sonne = new THREE.DirectionalLight(0xffffff, 3);
  const s = Licht.sonne.shadow; Licht.sonne.castShadow = true; s.mapSize.set(Stufe.schatten, Stufe.schatten);
  Object.assign(s.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 }); s.bias = -.0006; s.normalBias = .05;
  Licht.himmel = new THREE.HemisphereLight(0xffffff, 0x806040, 1.5);
  Licht.nebel = szene.fog = new THREE.FogExp2(0xffffff, .012);
  szene.add(Licht.sonne, Licht.sonne.target, Licht.himmel);
}
const _f1 = new THREE.Color(), _f2 = new THREE.Color(), _sp = new V3();
function setzeTageszeit(t, winter, mitte) {
  const T = winter ? TAG_WINTER : TAG_HERBST;
  let i = 0; while (i < T.length - 2 && T[i + 1][0] < t) i++;
  const a = T[i], b = T[i + 1], k = klemme((t - a[0]) / (b[0] - a[0]), 0, 1), z = (n) => mische(a[n], b[n], k);
  const misch = (n, ziel) => ziel.copy(_f1.set(a[n])).lerp(_f2.set(b[n]), k);
  const u = Gelaende.himmel.material.uniforms;
  misch(1, u.uOben.value); misch(2, u.uUnten.value); misch(3, Licht.sonne.color);
  Licht.nebel.color.copy(u.uUnten.value); Licht.nebel.density = z(6);
  Licht.sonne.intensity = z(4); Licht.himmel.intensity = z(5) * 1.75;
  Licht.himmel.color.copy(u.uOben.value).lerp(u.uUnten.value, .5).lerp(_f1.set('#ffffff'), .25); Licht.himmel.groundColor.set(winter ? '#98a4b8' : '#8f7a5a');
  Licht.nacht = z(7); u.uNacht.value = Licht.nacht; u.uWolken.value = winter ? .72 : .45;
  Uni.uSonnenfarbe.value.copy(Licht.sonne.color).multiplyScalar(Licht.sonne.intensity / 3.6);
  Gelaende.wasser.material.uniforms.uHimmel.value.copy(u.uUnten.value).lerp(u.uOben.value, .4);
  // Sonnenbahn: Osten → Süden → Westen; nachts übernimmt der Mond von schräg oben
  const w = mische(.12, .9, klemme(t / .95, 0, 1)) * Math.PI, hoch = .22 + .75 * Math.sin(w) * (winter ? .62 : .8);
  _sp.set(Math.cos(w), hoch, .55).normalize(); if (Licht.nacht > .5) _sp.lerp(new V3(-.3, .8, .35).normalize(), (Licht.nacht - .5) * 2).normalize();
  Uni.uSonne.value.copy(_sp);
  // Schattenkamera folgt dem Spieler in ganzen Texeln, sonst flimmern die Kanten
  const tx = 52 / Stufe.schatten * 2;
  Licht.sonne.target.position.set(Math.round(mitte.x / tx) * tx, Math.round(mitte.y / tx) * tx, Math.round(mitte.z / tx) * tx);
  Licht.sonne.position.copy(Licht.sonne.target.position).addScaledVector(_sp, 55);
}
