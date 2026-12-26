/* =====================================================================
   03 – TEXTUREN UND MATERIALIEN
   Bilder werden beim Start auf Canvas gemalt. Die Materialien sind normale
   Three.js-Materialien, die per onBeforeCompile um Schnee, Wind und das
   Ausblenden von Laub vor der Kamera erweitert werden.
   ===================================================================== */
function malTextur(b, h, malen, wiederholen = true) {
  const c = document.createElement('canvas'); c.width = b; c.height = h;
  malen(c.getContext('2d'), b, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (wiederholen) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const Tex = {};
function baueTexturen() {
  const r = zufall(11);

  // Rinde: helle Grundfläche mit senkrechten, dunklen Furchen (wird pro Baumart eingefärbt)
  Tex.rinde = malTextur(256, 512, (g, b, h) => {
    g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, b, h);
    for (let i = 0; i < 1500; i++) {
      const x = r() * b, y = r() * h, l = r.zw(14, 70), hell = r() < .45;
      g.strokeStyle = hell ? `rgba(235,226,212,${r.zw(.1, .4)})` : `rgba(48,36,28,${r.zw(.15, .6)})`;
      g.lineWidth = r.zw(1, hell ? 5 : 4);
      for (const dy of [0, -h]) for (const dx of [0, -b, b]) {
        g.beginPath(); g.moveTo(x + dx, y + dy);
        g.quadraticCurveTo(x + dx + r.zw(-7, 7), y + dy + l / 2, x + dx + r.zw(-5, 5), y + dy + l); g.stroke();
      }
    }
  });
  // Birke: weiß mit dunklen Querstrichen
  Tex.birke = malTextur(256, 512, (g, b, h) => {
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, b, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(150,140,128,${r.zw(.08, .3)})`; g.fillRect(r() * b, r() * h, r.zw(20, 90), r.zw(1, 3)); }
    for (let i = 0; i < 42; i++) {
      const x = r() * b, y = r() * h, w = r.zw(12, 60), d = r.zw(3, 12);
      g.fillStyle = `rgba(38,32,30,${r.zw(.6, .95)})`;
      g.beginPath(); g.ellipse(x, y, w / 2, d / 2, r.zw(-.1, .1), 0, TAU); g.fill();
    }
  });
  // Waldboden/Wiese: graues Muster aus Halmen und Blättchen, die Farbe kommt aus dem Gelände
  Tex.boden = malTextur(512, 512, (g, b, h) => {
    g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, b, h);
    for (let i = 0; i < 5200; i++) {
      const x = r() * b, y = r() * h, s = r.zw(3, 11), v = Math.floor(r.zw(158, 255));
      g.fillStyle = `rgba(${v},${v},${v},${r.zw(.12, .5)})`;
      for (const dx of [0, x < 12 ? b : x > b - 12 ? -b : 0]) for (const dy of [0, y < 12 ? h : y > h - 12 ? -h : 0]) {
        g.beginPath(); g.ellipse(x + dx, y + dy, s, s * r.zw(.25, .6), r() * TAU, 0, TAU); g.fill();
      }
    }
  });
  // Holzbretter, Dachziegel und Putz für den Garten
  Tex.holz = malTextur(256, 256, (g, b, h) => {
    for (let i = 0; i < 4; i++) {
      const v = r.zw(180, 215); g.fillStyle = `rgb(${v},${v * .95},${v * .88})`; g.fillRect(i * 64, 0, 64, h);
      for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(70,50,35,${r.zw(.08, .3)})`; const x = i * 64 + r() * 64; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r.zw(-4, 4), 80, x + r.zw(-4, 4), 170, x, h); g.stroke(); }
      g.fillStyle = 'rgba(30,20,14,.75)'; g.fillRect(i * 64, 0, 3, h);
    }
  });
  Tex.ziegel = malTextur(256, 256, (g, b, h) => {
    g.fillStyle = '#5b2a20'; g.fillRect(0, 0, b, h);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) {
      const v = r.zw(.75, 1.1), px = x * 32 + (y % 2 ? 16 : 0);
      g.fillStyle = `rgb(${190 * v},${88 * v},${62 * v})`;
      g.beginPath(); g.roundRect(px + 1, y * 32 - 6, 30, 36, 9); g.fill();
      g.fillStyle = 'rgba(40,10,5,.28)'; g.fillRect(px + 1, y * 32 - 6, 30, 7);
    }
  });

  /* Laubkarten: 2×2-Atlas mit Blattbüscheln.
     0 = Eiche (gebuchtet), 1 = Buche/Birke/Hasel (oval), 2 = Nadelzweig, 3 = einzelne Blätter */
  Tex.laub = malTextur(1024, 1024, (g) => {
    const blatt = (x, y, s, w, form, v) => {
      g.save(); g.translate(x, y); g.rotate(w); g.scale(s, s);
      const l = Math.floor(v * 255);
      g.fillStyle = `rgb(${l},${l},${Math.floor(l * .93)})`;
      g.beginPath();
      if (form === 'eiche') {
        g.moveTo(0, 1);
        for (const [px, py] of [[.2, .7], [.42, .62], [.24, .4], [.56, .25], [.28, .02], [.5, -.25], [.22, -.42], [.26, -.75], [0, -1]]) g.quadraticCurveTo(px * 1.25, py + .12, px, py);
        for (const [px, py] of [[.26, -.75], [.22, -.42], [.5, -.25], [.28, .02], [.56, .25], [.24, .4], [.42, .62], [.2, .7], [0, 1]]) g.quadraticCurveTo(-px * 1.25, py - .12, -px, py);
      } else { g.moveTo(0, 1); g.bezierCurveTo(.75, .45, .55, -.55, 0, -1); g.bezierCurveTo(-.55, -.55, -.75, .45, 0, 1); }
      g.fill();
      g.strokeStyle = `rgba(60,45,25,.35)`; g.lineWidth = .07; g.beginPath(); g.moveTo(0, 1.25); g.lineTo(0, -.85); g.stroke();
      g.restore();
    };
    const bueschel = (ox, oy, form, zahl, gr) => {
      g.save(); g.beginPath(); g.rect(ox + 4, oy + 4, 504, 504); g.clip();
      g.strokeStyle = 'rgb(105,88,70)'; g.lineWidth = 5;
      for (let i = 0; i < 7; i++) { const w = i / 7 * TAU + r(); g.beginPath(); g.moveTo(ox + 256, oy + 256); g.lineTo(ox + 256 + Math.cos(w) * 180, oy + 256 + Math.sin(w) * 180); g.stroke(); }
      for (let i = 0; i < zahl; i++) {
        const w = r() * TAU, d = Math.sqrt(r()) * 205;
        blatt(ox + 256 + Math.cos(w) * d, oy + 256 + Math.sin(w) * d, gr * r.zw(.75, 1.2), w + Math.PI / 2 + r.zw(-.9, .9), form, r.zw(.55, 1) * (.72 + .28 * i / zahl));
      }
      g.restore();
    };
    bueschel(0, 0, 'eiche', 125, 35);
    bueschel(512, 0, 'oval', 175, 25);
    // Nadelzweig: Mittelast mit Seitentrieben voller Nadeln
    const nadeln = (x0, y0, x1, y1, len) => {
      const n = 44, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const t = i / n, px = x0 + dx * t, py = y0 + dy * t, l = len * (1 - t * .5) * r.zw(.8, 1.15), v = Math.floor(r.zw(120, 250));
        g.strokeStyle = `rgb(${v * .92},${v},${v * .9})`; g.lineWidth = 5;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + (dx / L * .6 - s * dy / L * .8) * l, py + (dy / L * .6 + s * dx / L * .8) * l); g.stroke();
      }
    };
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 990 - i * 62, l = (1 - i / 8.5) * 215; nadeln(256, y, 256 + s * l, y - l * .42, 30); }
    nadeln(256, 1010, 256, 530, 44);
    // Einzelblätter (für fallendes Laub und Bodenlaub): 2×2 Unterfelder
    blatt(640, 640, 105, .2, 'eiche', .95); blatt(896, 640, 98, -.3, 'oval', .95);
    blatt(640, 896, 98, 2.6, 'oval', .8); blatt(896, 896, 105, 2.9, 'eiche', .8);
  }, false);

  Tex.fleck = malTextur(64, 64, (g) => { const v = g.createRadialGradient(32, 32, 0, 32, 32, 31); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); }, false);
}

/* ---------- Shader-Bausteine ---------------------------------------- */
const GLSL_RAUSCH = `
float rnd3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float rauschen3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(rnd3(i),rnd3(i+vec3(1,0,0)),f.x),mix(rnd3(i+vec3(0,1,0)),rnd3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(rnd3(i+vec3(0,0,1)),rnd3(i+vec3(1,0,1)),f.x),mix(rnd3(i+vec3(0,1,1)),rnd3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/**
 * Erweitert ein Lambert-Material.
 * opt.schnee: Stärke der Schneedecke auf nach oben zeigenden Flächen
 * opt.laub:   Blatt-Verhalten (Wind, Durchleuchten, Ausblenden vor der Kamera, Frühlingsgrün)
 * opt.nadel:  Nadelbaum, bleibt auch im Frühling dunkelgrün
 */
function naturMaterial(mat, opt = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, Uni);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWelt; varying vec3 vWN; uniform float uZeit, uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp0 = vec4(transformed,1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix*wp0; wn0 = mat3(instanceMatrix)*wn0;
        #endif
        wp0 = modelMatrix*wp0; vWN = mat3(modelMatrix)*wn0;
        ${opt.laub ? `
        float boe = sin(uZeit*1.1+wp0.x*.13+wp0.z*.17)*.5+.5;
        vec3 wackel = vec3(sin(uZeit*2.3+wp0.x*1.7+wp0.y), sin(uZeit*2.9+wp0.z*2.1)*.5, cos(uZeit*2.1+wp0.z*1.3+wp0.y))*(.03+.07*boe)*uWind;
        transformed += wackel; wp0.xyz += wackel;` : ''}
        vWelt = wp0.xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWelt; varying vec3 vWN;
        uniform float uSchnee, uFruehling, uZeit; uniform vec3 uKamera, uSpieler, uSonne, uSonnenfarbe;
        ${GLSL_RAUSCH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opt.laub ? `
        { // Blätter zwischen Kamera und Eichhörnchen rasterartig ausblenden
          vec3 ks = uSpieler-uKamera; float kl = length(ks); vec3 kd = ks/max(kl,.001);
          vec3 v = vWelt-uKamera; float t = dot(v,kd);
          float quer = length(v-kd*t);
          float weg = (t < kl+.4) ? 1.-smoothstep(.55,1.5,quer/(.35+.65*clamp(t/kl,0.,1.))) : 0.;
          weg = max(weg, 1.-smoothstep(.7,2.,length(v)));
          float gitter = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
          if (gitter < weg*1.02) discard;
        }
        ${opt.nadel ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.52,.09)*(.45+dot(diffuseColor.rgb,vec3(.9))), uFruehling);'}` : ''}
        ${opt.ast ? `
        { // Äste, die genau vor dem Eichhörnchen hängen, durchscheinend machen
          vec3 ks = uSpieler+vec3(0.,.3,0.)-uKamera; float kl = length(ks); vec3 kd = ks/max(kl,.001);
          vec3 v = vWelt-uKamera; float t = dot(v,kd);
          float weg = (1.-smoothstep(.3,.75,length(v-kd*t)/(.3+.7*clamp(t/kl,0.,1.))))*(1.-smoothstep(kl-.75,kl-.45,t))*.86;
          if (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) < weg) discard;
        }` : ''}
        ${opt.schnee ? `
        { float sn = uSchnee*${opt.schnee.toFixed(2)}*smoothstep(${opt.laub ? '.3,1.1' : '.22,.62'}, normalize(vWN).y + (rauschen3(vWelt*2.3)-.5)*${opt.nadel ? '1.9' : '.5'});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70,.77,.88), clamp(sn,0.,1.)); }` : ''}`);
    if (opt.laub) s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')  // Rückseiten nicht umdrehen
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float gegen = pow(max(dot(normalize(vWelt-uKamera), uSonne),0.),3.);
          totalEmissiveRadiance += diffuseColor.rgb*uSonnenfarbe*(.10+.55*gegen); }`);
  };
  mat.customProgramCacheKey = () => 'natur' + JSON.stringify(opt);
  return mat;
}

const Mat = {};
function baueMaterialien() {
  const L = (p, o) => naturMaterial(new THREE.MeshLambertMaterial(p), o);
  Mat.rinde = L({ map: Tex.rinde, vertexColors: true }, { schnee: 1, ast: true });
  Mat.birke = L({ map: Tex.birke, vertexColors: true }, { schnee: 1, ast: true });
  Mat.holz = L({ map: Tex.holz, vertexColors: true }, { schnee: 1 });
  Mat.glatt = L({ vertexColors: true }, { schnee: 1 });
  Mat.ohneSchnee = new THREE.MeshLambertMaterial({ vertexColors: true });
  Mat.ziegel = L({ map: Tex.ziegel, vertexColors: true }, { schnee: 1.1 });
  Mat.laub = L({ map: Tex.laub, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }, { laub: true, schnee: .5 });
  Mat.nadel = L({ map: Tex.laub, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }, { laub: true, nadel: true, schnee: .8 });
  Mat.laubSchatten = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: Tex.laub, alphaTest: .4, side: THREE.DoubleSide });
}
