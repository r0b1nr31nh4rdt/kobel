/* =====================================================================
   06 – WELT
   Verteilt Bäume, Haus, Zaun, Leitung, Hochsitz, Steine und Fundstücke.
   Gleiche Saat = gleiche Karte, damit man sich Verstecke merken kann.
   ===================================================================== */
const Welt = {
  szene: null, netze: [], kobel: null, kobelNetz: null, vogelhaus: null, laubNetze: [], funde: [], jungbaeume: null, bodenlaub: null
};

/** Fundstücke: acht Schätze an schwer erreichbaren Stellen. pos wird in baueWelt gesetzt. */
const FUNDE = [
  { id: 'loeffel', name: 'Silberlöffel', tipp: 'Irgendwer hat ihn auf dem Schornstein liegen lassen.' },
  { id: 'murmel', name: 'Glasmurmel', tipp: 'Sie liegt auf der kleinen Insel im Teich.' },
  { id: 'schluessel', name: 'Alter Schlüssel', tipp: 'Wer jagt, sitzt hoch. Schau aufs Dach des Hochsitzes.' },
  { id: 'knopf', name: 'Perlmuttknopf', tipp: 'Er klemmt oben auf dem Strommast hinterm Bach.' },
  { id: 'feder', name: 'Häherfeder', tipp: 'Ganz oben in der höchsten Fichte.' },
  { id: 'glocke', name: 'Katzenglöckchen', tipp: 'Die Katze hat es im Gemüsebeet verloren.' },
  { id: 'ring', name: 'Messingring', tipp: 'Auf dem großen Findling im Fichtenwald.' },
  { id: 'muenze', name: 'Glückspfennig', tipp: 'Einsame Eiche auf der Wiese, ganz oben.' }
];

function baueWelt(szene, jungListe) {
  Welt.szene = szene; Kletter.leeren(); Wald.length = 0;
  const r = zufall(20261226), K = new Kacheln(40), F = farbe;
  const belegt = [];                                            // Kreise, in denen kein Baum stehen darf
  const frei = (x, z, d) => belegt.every(b => Math.hypot(b[0] - x, b[1] - z) > b[2] + d);
  const fund = (id, p) => { FUNDE.find(f => f.id === id).pos = p; };

  /* --- Garten: Haus, Schuppen, Zaun, Beet --- */
  baueHaus(K, -8, 61, r); belegt.push([-8, 61, 9]);
  baueSchuppen(K, 15, 63, r); belegt.push([15, 63, 4]);
  baueZaun(K, r); baueBeet(K, 12, 40, r); belegt.push([12, 40, 5]);
  baueVogelhaus(K, -4, 41); belegt.push([-4, 41, 3]);
  baueWaescheleine(K, r); baueHolzstapel(K, -19, 52, r); belegt.push([-19, 52, 3]);
  fund('loeffel', new V3(-3.5, bodenHoehe(-8, 61) + 11.75, 62.2));
  fund('glocke', new V3(12.6, bodenHoehe(12.6, 42) + .1, 41.9));

  /* --- Stromleitung: der Schnellweg über den Bach --- */
  const masten = [[-31, 44], [-15.5, 47.5, 'haus'], [21, 47], [29, 30], [47, 24], [55, 6]].map(([x, z, h]) => h ? null : baueMast(K, x, z));
  const haus = new V3(-14.4, bodenHoehe(-8, 61) + 6.6, 57.5); masten[1] = [haus, haus.clone().add(new V3(1.6, 0, 0))];
  for (let i = 0; i < masten.length - 1; i++) for (const s of [0, 1]) baueLeitung(K, masten[i][s], masten[i + 1][s]);
  fund('knopf', masten[4][0].clone().lerp(masten[4][1], .5).add(new V3(0, .75, 0)));
  for (const [x, z] of [[-31, 44], [21, 47], [29, 30], [47, 24], [55, 6]]) belegt.push([x, z, 2.5]);

  /* --- Wildnis: Hochsitz, Brücken, Findlinge, umgestürzte Bäume --- */
  baueHochsitz(K, 60, -10, r); belegt.push([60, -10, 4]);
  fund('schluessel', new V3(60, bodenHoehe(60, -10) + 8.75, -10));
  baueStamm(K, 29, 5, 45, 9, .55, r); belegt.push([29, 5, 2], [45, 9, 2]);
  baueSteg(K, 33.5, r); belegt.push([bachX(33.5), 33.5, 5]);
  baueStamm(K, 33.5, -31, 41, -35, .3, r);                      // schmaler Stamm Richtung Insel
  for (const [x, z, s] of [[37, -14, .7], [39.5, -14.6, .6], [41.5, -13.6, .75], [35, -13.5, .8]]) baueFelsen(K, x, z, s, r, WASSER_Y - .1);
  baueFelsen(K, -8, -46, 2.6, r); belegt.push([-8, -46, 3.6]); fund('ring', new V3(-8, bodenHoehe(-8, -46) + 3.45, -46));
  for (const [x, z, s] of [[-24, -34, 1.3], [14, -62, 1.6], [-52, 24, 1.2], [-20, 20, .9], [18, -20, 1], [64, 40, 1.4], [-64, -14, 1.5], [22, 12, .8], [-5, -26, .8]]) { baueFelsen(K, x, z, s, r); belegt.push([x, z, s + .8]); }
  baueStamm(K, -38, -20, -29, -26, .45, r); belegt.push([-33, -23, 4]);
  baueStamm(K, 12, -40, 20, -36, .4, r); belegt.push([16, -38, 4]);
  baueStamm(K, -60, 12, -53, 17, .5, r); belegt.push([-57, 14, 4]);
  for (const [x, z] of [[-14, -16], [10, 22], [-30, 30], [24, -48], [-44, -8]]) { baueStumpf(K, x, z, r.zw(.5, .8), r); belegt.push([x, z, 1.4]); }
  fund('murmel', new V3(TEICH.x + 2.2, bodenHoehe(TEICH.x + 2.2, TEICH.z - 1) + .12, TEICH.z - 1));

  /* --- Bäume mit festem Platz --- */
  const eiche = baueBaum(K, 'eiche', 0, 0, 1.55, r, { aeste: 1.45, hoch: .88, laub: 1.25 }); belegt.push([0, 0, 3.2]);
  const walnuss = baueBaum(K, 'walnuss', 8, 50, 1.15, r); belegt.push([8, 50, 4]);
  const allein = baueBaum(K, 'eiche', 63, 16, 1.3, r, { aeste: 1.3 }); belegt.push([63, 16, 4]);
  fund('muenze', wipfelplatz(allein));
  const fichte = baueBaum(K, 'fichte', -14, -58, 1.25, r); belegt.push([-14, -58, 2.5]); fund('feder', wipfelplatz(fichte));
  for (const [x, z] of [[31, -26], [53, -44], [30, -42]]) { baueBaum(K, 'birke', x, z, 1, r); belegt.push([x, z, 2]); }

  /* --- Bäume aus vergessenen Verstecken früherer Jahre --- */
  for (const j of jungListe) if (j.alter >= 3) { if (j.art === 'hasel') baueStrauch(K, j.x, j.z, klemme(.5 + j.alter * .08, .6, 1.1), zufall(Math.round(j.x * 97 + j.z * 31))); else baueBaum(K, j.art, j.x, j.z, klemme(.45 + j.alter * .09, .6, 1), zufall(Math.round(j.x * 97 + j.z * 31))); belegt.push([j.x, j.z, 2.5]); }
  else belegt.push([j.x, j.z, 1.6]);

  /* --- Wald: zufällige Plätze mit Mindestabstand je nach Gebiet --- */
  const gesetzt = Wald.map(b => [b.x, b.z]);
  for (let v = 0; v < 5200; v++) {
    const w = r() * TAU, rad = Math.sqrt(r()) * (WELT_R - 1.5), x = Math.cos(w) * rad, z = Math.sin(w) * rad, g = gebiet(x, z);
    if (g.garten > .02 || g.pfad > .3 || Math.abs(x - bachX(z)) < 4.6 || Math.hypot(x - TEICH.x, z - TEICH.z) < TEICH.r + 1.5) continue;
    let art, ab;
    if (g.fichte > .5) { art = r() < .88 ? 'fichte' : 'birke'; ab = 5.4; }
    else if (g.buche > .5) { art = r() < .9 ? 'buche' : 'eiche'; ab = 6.4; }
    else if (g.wiese > .5) { if (r() > .05) continue; art = r.aus(['birke', 'eiche']); ab = 11; }
    else { art = r.aus(['eiche', 'eiche', 'buche', 'birke', 'birke', 'fichte']); ab = 6.7; }
    if (!frei(x, z, 1.5) || Math.hypot(x, z) < 6.5) continue;
    if (gesetzt.some(p => Math.hypot(p[0] - x, p[1] - z) < ab)) continue;
    gesetzt.push([x, z]); baueBaum(K, art, x, z, r.zw(.85, 1.15), r);
  }
  /* --- Haselsträucher, vor allem am Bach --- */
  let hs = 0;
  for (let v = 0; v < 900 && hs < 26; v++) {
    const z = r.zw(-70, 72), nah = r() < .65, x = nah ? bachX(z) + r.aus([-1, 1]) * r.zw(5.5, 9) : r.zw(-60, 60), g = gebiet(x, z);
    if (Math.hypot(x, z) > WELT_R - 6 || g.garten > .02 || g.fichte > .4 || g.pfad > .2 || !frei(x, z, 2) || bodenHoehe(x, z) < WASSER_Y + .5) continue;
    if (gesetzt.some(p => Math.hypot(p[0] - x, p[1] - z) < 3.4)) continue;
    gesetzt.push([x, z]); baueStrauch(K, x, z, r.zw(.85, 1.2), r); hs++;
  }
  /* --- Kulisse auf den Hügeln --- */
  const uebrig = new Kacheln(40), fern = Stufe.laub < .7 ? 200 : 330;     // auch hier: alle auswürfeln, überzählige verwerfen
  for (let i = 0; i < 330; i++) { const w = i * 2.39996 + r() * .3, rad = WELT_R + 3 + Math.pow(r(), 1.4) * 34; const x = Math.cos(w) * rad, z = Math.sin(w) * rad; if (Math.abs(x - bachX(z)) > 7) baueFernbaum(i < fern ? K : uebrig, x, z, r); }

  baueKobel(K, eiche, r);
  baueKleinkram(K, r, frei);
  Welt.netze = K.fertig(szene);
  Welt.laubNetze = Welt.netze.filter(n => n.material === Mat.laub);
  baueBodenlaub(szene, r);
  Welt.jungbaeume = new THREE.Group(); szene.add(Welt.jungbaeume);
  for (const j of jungListe) if (j.alter < 3) Welt.jungbaeume.add(baueJungbaum(j));
}
/** Höchster Punkt eines Baums, auf dem etwas liegen kann. */
function wipfelplatz(b) { return b.plaetze.reduce((a, p) => p.y > a.y ? p : a).clone().add(new V3(0, .22, 0)); }

/* ---------- Bauwerke -------------------------------------------------- */
const E = (x, y, z) => new THREE.Euler(x, y, z);
function kasten(K, mat, c, h, dreh, f, opt = {}) {
  K.hole(c.x, c.z, mat).quader(c, h, dreh, farbe(f), opt.uv || .25);
  if (!opt.nurBild) Kletter.kasten(c, h, dreh || E(0, 0, 0), .04, opt.ast);     // ast: beim Klettern am Pfosten kein Hindernis
}
function stange(K, mat, a, b, r, f, opt = {}) {
  K.hole(a.x, a.z, mat).rohr([a, b], [r, opt.r2 || r], opt.seiten || 7, farbe(f), .3); if (!opt.nurBild) Kletter.ast(a, b, r, opt.r2 || r, opt);
}

function baueHaus(K, x, z) {
  const y = bodenHoehe(x, z), v = (a, b, c) => new V3(x + a, y + b, z + c);
  kasten(K, 'glatt', v(0, .1, 0), new V3(6.7, .5, 4.7), null, '#8d8378');                         // Sockel
  kasten(K, 'glatt', v(0, 3, 0), new V3(6.5, 2.9, 4.5), null, '#efe3cb');                         // Wände
  // Giebel (nur Bild, das Dach trägt)
  const g = K.hole(x, z, 'glatt'), cf = farbe('#efe3cb');
  for (const s of [-1, 1]) { const o = g.zahl; for (const p of [[-4.5, 5.9], [4.5, 5.9], [0, 9.9]]) g.punkt(x + s * 6.5, y + p[1], z + p[0], s, 0, 0, 0, 0, cf); s > 0 ? g.i.push(o + 1, o, o + 2) : g.i.push(o, o + 1, o + 2); }
  const w = Math.atan2(4, 4.5), L = Math.hypot(4, 4.5) / 2 + .55;
  for (const s of [-1, 1]) {
    const c = v(0, 7.95 - .25, s * 2.47), d = E(s * w, 0, 0);
    kasten(K, 'ziegel', c, new V3(7.2, .16, L), d, '#ffffff', { uv: .42, nurBild: true });
    // Zum Klettern endet das Dach an der Wand; am sichtbaren Überstand bliebe man sonst hängen
    Kletter.kasten(c.clone().add(new V3(0, Math.sin(w) * .36, -s * Math.cos(w) * .36)), new V3(6.62, .16, L - .36), d);
    for (let i = -6; i <= 6; i += 3) Kletter.platz(v(i, 7.95, s * 2.47));
  }
  stange(K, 'glatt', v(-7.2, 9.95, 0), v(7.2, 9.95, 0), .2, '#8a3f2c');                             // First
  kasten(K, 'ziegel', v(4.5, 10, 1.2), new V3(.65, 1.6, .65), null, '#c9a79a', { uv: .55 });                    // Schornstein
  kasten(K, 'glatt', v(4.5, 11.55, 1.2), new V3(.8, .1, .8), null, '#5e4a42');
  // Tür, Fenster, Läden
  const f = (a, b, c, hx, hy, hz, col, mat = 'ohneSchnee') => kasten(K, mat, v(a, b, c), new V3(hx, hy, hz), null, col, { nurBild: true });
  f(0, 1.95, -4.56, .85, 1.5, .06, '#2f6b5a'); f(0, 2, -4.52, 1.02, 1.65, .05, '#f7f1e3'); f(0, 2.75, -4.6, .5, .45, .05, '#39505c'); f(.6, 1.9, -4.62, .08, .08, .06, '#d8b24a');
  kasten(K, 'glatt', v(0, .3, -5.4), new V3(1.4, .22, .8), null, '#a39a8c');
  const fenster = (a, b, seite) => {
    const s = seite === 'v' ? -1 : 1, c = s * 4.52;
    f(a, b, c, .95, .85, .05, '#fdf8ec'); f(a, b, c + s * .03, .8, .7, .05, '#39505c'); f(a, b, c + s * .06, .04, .7, .05, '#fdf8ec'); f(a, b, c + s * .06, .8, .04, .05, '#fdf8ec');
    for (const q of [-1, 1]) f(a + q * 1.45, b, c, .42, .9, .06, '#2f6b5a');
    kasten(K, 'glatt', v(a, b - 1, c + s * .2), new V3(1.1, .09, .24), null, '#fdf8ec');
    for (let i = -3; i <= 3; i++) K.hole(x, z, 'ohneSchnee').form(KUGEL, new THREE.Matrix4().makeScale(.17, .17, .17).setPosition(x + a + i * .28, y + b - .78, z + c + s * .22), farbe(i % 2 ? '#c8442e' : '#e58a35'));
  };
  fenster(-4, 3.2, 'v'); fenster(4, 3.2, 'v'); fenster(-3.5, 3.2, 'h'); fenster(3.5, 3.2, 'h');
  // Regenrinne mit Fallrohr: bequemer Weg aufs Dach
  stange(K, 'glatt', v(6.62, .2, -4.72), v(6.62, 6, -4.72), .11, '#7f8a8c', { stamm: true });
}
function baueSchuppen(K, x, z) {
  const y = bodenHoehe(x, z), v = (a, b, c) => new V3(x + a, y + b, z + c);
  kasten(K, 'holz', v(0, 1.5, 0), new V3(2.4, 1.7, 1.9), null, '#a5714a');
  kasten(K, 'holz', v(0, 3.45, 0), new V3(2.8, .1, 2.35), E(.12, 0, 0), '#6b5442', { nurBild: true }); Kletter.kasten(v(0, 3.45, 0), new V3(2.5, .1, 2), E(.12, 0, 0));
  kasten(K, 'ohneSchnee', v(-.6, 1.35, -1.92), new V3(.65, 1.2, .05), null, '#6a4630', { nurBild: true });
  for (const i of [-2, 0, 2]) Kletter.platz(v(i, 3.6, 0));
  // Regentonne
  stange(K, 'holz', v(3.1, -.1, -1), v(3.1, 1.3, -1), .55, '#7d6a58', { stamm: true, seiten: 12 });
}
function baueZaun(K, r) {
  const { x, z, b, t } = GARTEN, ecken = [[x - b, z - t], [x + b, z - t], [x + b, z + t], [x - b, z + t]];
  for (let e = 0; e < 4; e++) {
    const [ax, az] = ecken[e], [bx, bz] = ecken[(e + 1) % 4], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 3.4), dx = (bx - ax) / n, dz = (bz - az) / n, w = Math.atan2(-dz, dx);
    for (let i = 0; i < n; i++) {
      const x0 = ax + dx * i, z0 = az + dz * i, x1 = x0 + dx, z1 = z0 + dz, y0 = bodenHoehe(x0, z0), y1 = bodenHoehe(x1, z1), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      stange(K, 'holz', new V3(x0, y0 - .3, z0), new V3(x0, y0 + 1.9, z0), .12, '#cfc6b6', { stamm: true, seiten: 6 });
      if (e === 0 && Math.abs(mx + 5) < 1.8) continue;           // Gartentor steht offen
      stange(K, 'holz', new V3(x0, y0 + 1.62, z0), new V3(x1, y1 + 1.62, z1), .085, '#d8cfbf', { seiten: 6 });
      const H = K.hole(mx, mz, 'holz'), f = farbe('#ddd5c6'), m = 7;
      for (let k = 0; k < m; k++) { const q = (k + .5) / m, px = x0 + dx * q, pz = z0 + dz * q; H.quader(new V3(px, bodenHoehe(px, pz) + .78, pz), new V3(.15, .72 + r.zw(-.04, .04), .035), E(0, w, r.zw(-.03, .03)), _farbVar(f, r, .08), .5); }
      Kletter.kasten(new V3(mx, (y0 + y1) / 2 + .7, mz), new V3(Math.hypot(dx, dz) / 2, .85, .05), E(0, w, 0));
    }
  }
}
function baueBeet(K, x, z, r) {
  const y = bodenHoehe(x, z);
  kasten(K, 'glatt', new V3(x, y, z), new V3(4.4, .12, 2.9), null, '#4d3524', { nurBild: true });
  const K1 = K.hole(x, z, 'glatt');
  for (let i = 0; i < 7; i++) {       // Kürbisse zum Draufhüpfen
    const px = x + r.zw(-3.8, 3.8), pz = z + r.zw(-2.4, 1.2), s = r.zw(.35, .72);
    K1.form(KUERBIS, new THREE.Matrix4().makeRotationY(r() * 6).scale(new V3(s, s * .78, s)).setPosition(px, y + s * .62, pz), _farbVar(farbe('#e0761d'), r, .15));
    K1.rohr([new V3(px, y + s * 1.2, pz), new V3(px + .06, y + s * 1.2 + .22, pz)], [.06, .045], 5, farbe('#6d7a34'));
    Kletter.ast(new V3(px, y + s * .5, pz), new V3(px, y + s * .62, pz), s * .8, s * .8, { ohnePlatz: true });
  }
  for (let i = 0; i < 9; i++) { const px = x - 3.8 + i * .95, pz = z + 2.3; for (let k = 0; k < 7; k++) { const w = k / 7 * TAU; _ay.set(Math.cos(w) * .7, .7, Math.sin(w) * .7); _ax.set(-Math.sin(w), 0, Math.cos(w)); _nn.set(Math.cos(w) * .3, 1, Math.sin(w) * .3).normalize(); K.hole(x, z, 'laub').karte(new V3(px + Math.cos(w) * .16, y + .3, pz + Math.sin(w) * .16), .55, _ax, _ay, _nn, 1, _farbVar(farbe('#7ea04a'), r, .15)); } }
  // Vogelscheuche
  const sx = x + 1.5, sz = z - 1.6;
  stange(K, 'holz', new V3(sx, y - .2, sz), new V3(sx, y + 3.3, sz), .09, '#9a8064', { stamm: true });
  stange(K, 'holz', new V3(sx - 1.3, y + 2.4, sz), new V3(sx + 1.3, y + 2.4, sz), .08, '#9a8064');
  K1.rohr([new V3(sx, y + 1.35, sz), new V3(sx, y + 2.55, sz)], [.55, .3], 9, farbe('#41699a'));
  K1.rohr([new V3(sx - 1.15, y + 2.36, sz), new V3(sx + 1.15, y + 2.36, sz)], [.17, .17], 7, farbe('#41699a'));
  K1.form(KUGEL, new THREE.Matrix4().makeScale(.36, .4, .36).setPosition(sx, y + 3.05, sz), farbe('#dcc08a'));
  K1.rohr([new V3(sx, y + 3.26, sz), new V3(sx, y + 3.3, sz), new V3(sx, y + 3.32, sz), new V3(sx, y + 3.75, sz)], [.65, .65, .34, .26], 10, farbe('#7a5a34'));
  Kletter.ast(new V3(sx, y + 1.5, sz), new V3(sx, y + 3.5, sz), .3, .3, { stamm: true });
}
function baueVogelhaus(K, x, z) {
  const y = bodenHoehe(x, z);
  stange(K, 'holz', new V3(x, y - .2, z), new V3(x, y + 3.2, z), .13, '#b08c66', { stamm: true });
  kasten(K, 'holz', new V3(x, y + 3.05, z), new V3(.95, .07, .75), null, '#b98f62', { ast: true });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.hole(x, z, 'holz').rohr([new V3(x + a * .8, y + 3.1, z + b * .6), new V3(x + a * .8, y + 4.15, z + b * .6)], [.05, .05], 5, farbe('#8d6a48'));
  for (const s of [-1, 1]) kasten(K, 'holz', new V3(x, y + 4.4, z + s * .47), new V3(1.15, .05, .62), E(s * .6, 0, 0), '#7c4632');
  Kletter.platz(new V3(x, y + 3.15, z));
  Welt.vogelhaus = new V3(x, y + 3.15, z);
  const H = K.hole(x, z, 'ohneSchnee'), r = zufall(3);
  for (let i = 0; i < 40; i++) H.form(KUGEL, new THREE.Matrix4().makeScale(.05, .03, .08).setPosition(x + r.zw(-.6, .6), y + 3.15, z + r.zw(-.45, .45)), farbe(i % 2 ? '#3a342e' : '#d8c08a'));
}
function baueWaescheleine(K, r) {
  const a = new V3(3.5, 0, 56), b = new V3(3.5, 0, 66); for (const p of [a, b]) { p.y = bodenHoehe(p.x, p.z); stange(K, 'holz', p.clone().setY(p.y - .2), p.clone().setY(p.y + 3.4), .1, '#c9beac', { stamm: true }); p.y += 3.3; }
  const c = a.clone().lerp(b, .5); c.y -= .25; for (const [p, q] of [[a, c], [c, b]]) stange(K, 'glatt', p, q, .035, '#e8e4da');
  ['#d9e4ea', '#c65a43', '#e8c86a', '#7fa3b5'].forEach((f, i) => kasten(K, 'glatt', new V3(3.5, a.y - .95 - r() * .1, 57.6 + i * 2.2), new V3(.03, .7, .75), null, f, { nurBild: true }));
}
function baueHolzstapel(K, x, z, r) {
  const y = bodenHoehe(x, z); for (let e = 0; e < 4; e++) for (let i = 0; i < 6 - e; i++) stange(K, 'rinde', new V3(x - 1.2, y + .28 + e * .48, z - 1.5 + i * .56 + e * .28), new V3(x + 1.2, y + .28 + e * .48, z - 1.5 + i * .56 + e * .28), .28, i % 2 ? '#b59a80' : '#9b8068', { seiten: 8 });
}
function baueMast(K, x, z) {
  const y = bodenHoehe(x, z), h = 9.5;
  stange(K, 'holz', new V3(x, y - .5, z), new V3(x, y + h, z), .22, '#8a7460', { stamm: true, r2: .16 });
  stange(K, 'holz', new V3(x - 1.1, y + h - .6, z), new V3(x + 1.1, y + h - .6, z), .1, '#8a7460');
  for (const s of [-1, 1]) K.hole(x, z, 'ohneSchnee').rohr([new V3(x + s * .85, y + h - .55, z), new V3(x + s * .85, y + h - .25, z)], [.09, .06], 7, farbe('#d9e6e2'));
  return [new V3(x - .85, y + h - .28, z), new V3(x + .85, y + h - .28, z)];
}
function baueLeitung(K, a, b) {
  const n = Math.ceil(a.distanceTo(b) / 3.5), p = []; for (let i = 0; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t); q.y -= Math.sin(t * Math.PI) * a.distanceTo(b) * .04; p.push(q); }
  for (let i = 0; i < n; i++) { K.hole(p[i].x, p[i].z, 'ohneSchnee').rohr([p[i], p[i + 1]], [.04, .04], 4, farbe('#2b2a2c'), .3, false); Kletter.ast(p[i], p[i + 1], .045, .045); }
}
function baueHochsitz(K, x, z) {
  const y = bodenHoehe(x, z), h = 5.2, f = '#a5835e';
  for (const a of [-1, 1]) for (const b of [-1, 1]) stange(K, 'holz', new V3(x + a * 1.9, bodenHoehe(x + a * 1.9, z + b * 1.9) - .3, z + b * 1.9), new V3(x + a * 1.35, y + h + 3.3, z + b * 1.35), .13, f, { stamm: true });
  kasten(K, 'holz', new V3(x, y + h, z), new V3(1.6, .1, 1.6), null, f);
  for (const [dx, dz, hx, hz] of [[0, -1.5, 1.5, .05], [-1.5, 0, .05, 1.5], [1.5, 0, .05, 1.5]]) kasten(K, 'holz', new V3(x + dx, y + h + .75, z + dz), new V3(hx, .6, hz), null, '#8f6e4c');
  kasten(K, 'holz', new V3(x, y + h + 3.1, z), new V3(2, .1, 2), E(-.12, 0, 0), '#5f6b4a', { ast: true });
  for (const s of [-1, 1]) stange(K, 'holz', new V3(x + s * .45, bodenHoehe(x, z + 3.6) - .1, z + 3.6), new V3(x + s * .45, y + h + .1, z + 1.65), .075, f, { ohnePlatz: true, stamm: true });
  for (let i = 1; i < 11; i++) { const t = i / 11, py = mische(bodenHoehe(x, z + 3.6), y + h, t), pz = mische(z + 3.6, z + 1.65, t); stange(K, 'holz', new V3(x - .45, py, pz), new V3(x + .45, py, pz), .05, f, { ohnePlatz: true, seiten: 5 }); }
  Kletter.platz(new V3(x, y + h + .15, z)); Kletter.platz(new V3(x, y + h + 3.25, z));
}
function baueStamm(K, x0, z0, x1, z1, rad, r) {
  const a = new V3(x0, bodenHoehe(x0, z0) + rad * .75, z0), b = new V3(x1, bodenHoehe(x1, z1) + rad * .6, z1), m = a.clone().lerp(b, .5); m.y += .12;
  K.hole(m.x, m.z, 'rinde').rohr([a, m, b], [rad, rad * .92, rad * .78], 11, farbe('#8f7c66'), .25);
  Kletter.ast(a, m, rad, rad * .92); Kletter.ast(m, b, rad * .92, rad * .78);
  for (let i = 0; i < 3; i++) { const p = a.clone().lerp(b, r.zw(.55, .92)), d = p.clone().add(new V3(r.zw(-.9, .9), r.zw(.5, 1.1), r.zw(-.9, .9))); stange(K, 'rinde', p, d, rad * .22, '#8f7c66', { r2: .04, ast: true, seiten: 5 }); }
}
function baueStumpf(K, x, z, rad) {
  const y = bodenHoehe(x, z); K.hole(x, z, 'rinde').rohr([new V3(x, y - .4, z), new V3(x, y + .1, z), new V3(x, y + .8, z)], [rad * 1.5, rad * 1.15, rad], 12, farbe('#9a8268'), .3);
  K.hole(x, z, 'glatt').rohr([new V3(x, y + .7, z), new V3(x, y + .815, z)], [rad * .93, rad * .93], 12, farbe('#d9b98a'));
  Kletter.ast(new V3(x, y - .3, z), new V3(x, y + .8 - rad * .1, z), rad * 1.15, rad * .95, { stamm: true }); Kletter.kasten(new V3(x, y + .45, z), new V3(rad * .75, .37, rad * .75)); Kletter.platz(new V3(x, y + .85, z));
}
function baueFelsen(K, x, z, s, r, yFest) {
  const y = yFest !== undefined ? yFest : bodenHoehe(x, z), geo = new THREE.IcosahedronGeometry(1, 12), P = geo.attributes.position, v = new V3(), k = r() * 50, c = farbe('#8b8a84');
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const f = 1 + rausch2(v.x * 1.7 + k, v.y * 1.7 + v.z * 1.3) * .13 + rausch2(v.x * 4 + k, v.z * 4 + v.y * 3) * .05; v.multiplyScalar(f); P.setXYZ(i, v.x, v.y, v.z); }
  const g2 = verschweissen(geo); g2.computeVertexNormals();
  const H = K.hole(x, z, 'glatt'), ab = H.c.length, moos = farbe('#6d7436');
  H.form(g2, new THREE.Matrix4().makeRotationY(r() * 6).scale(new V3(s * 1.12, s, s * 1.05)).setPosition(x, y + s * .3, z), _farbVar(c, r, .12));
  for (let i = ab, j = ab; i < H.c.length; i += 3, j += 3) {           // Maserung und Moos direkt in die Punktfarben
    const a = H.p[j], b = H.p[j + 1], d = H.p[j + 2], f = 1 + rausch2(a * 2.6 + b, d * 2.6 - b) * .22 + rausch2(a * 9 + b * 5, d * 9 + b * 4) * .16, m = weich(.35, .85, H.n[j + 1] + rausch2(a * 2.2, d * 2.2) * .4) * .8;
    H.c[i] = mische(H.c[i], moos.r, m) * f; H.c[i + 1] = mische(H.c[i + 1], moos.g, m) * f; H.c[i + 2] = mische(H.c[i + 2], moos.b, m) * f;
  }
  Kletter.ast(new V3(x - s * .12, y + s * .28, z), new V3(x + s * .12, y + s * .28, z), s, s, { ohnePlatz: true }); Kletter.platz(new V3(x, y + s * 1.3, z));
}
/** Fügt gleiche Punkte zusammen, damit Normalen weich werden. */
function verschweissen(geo) {
  const P = geo.attributes.position, m = new Map(), p = [], ix = [];
  for (let i = 0; i < P.count; i++) { const s = [P.getX(i), P.getY(i), P.getZ(i)].map(a => a.toFixed(3)).join(); let k = m.get(s); if (k === undefined) { k = p.length / 3; m.set(s, k); p.push(P.getX(i), P.getY(i), P.getZ(i)); } ix.push(k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
function baueSteg(K, z) {
  const x = bachX(z), ya = bodenHoehe(x - 5.4, z), yb = bodenHoehe(x + 5.4, z), y = Math.max(ya, yb) + .12, H = K.hole(x, z, 'holz'), r = zufall(8);
  for (let i = 0; i < 20; i++) H.quader(new V3(x - 5.4 + i * .57, y, z), new V3(.25, .07, 1.25), E(0, r.zw(-.04, .04), 0), _farbVar(farbe('#b89a74'), r, .12), .3);
  Kletter.kasten(new V3(x, y, z), new V3(5.7, .07, 1.25));
  for (const s of [-1, 1]) { for (const d of [-5, 0, 5]) stange(K, 'holz', new V3(x + d, y - 1.4, z + s * 1.2), new V3(x + d, y + 1.35, z + s * 1.2), .09, '#9c8060', { stamm: true }); stange(K, 'holz', new V3(x - 5.1, y + 1.3, z + s * 1.2), new V3(x + 5.1, y + 1.3, z + s * 1.2), .08, '#9c8060'); }
}

/* ---------- Kobel ----------------------------------------------------- */
function baueKobel(K, eiche, r) {
  // Astgabel suchen, die etwa in zwei Dritteln der Höhe sitzt
  let best = null; const ziel = eiche.y0 + eiche.h * .62;
  for (const k of Kletter.alleGrund) if (k.basis && Math.hypot(k.basis.x - eiche.x, k.basis.z - eiche.z) < 2 && k.dir.z > .2) { const d = Math.abs(k.basis.y - ziel); if (!best || d < best.d) best = { d, k }; }
  const k = best.k, p = k.a.clone().lerp(k.b, .8); p.y += .75; Welt.kobel = p;
  const H = K.hole(p.x, p.z, 'rinde'), L = K.hole(p.x, p.z, 'laub');
  for (let i = 0; i < 230; i++) {                                  // Reisigkugel aus Zweigen
    const u = r() * TAU, c = r.zw(-1, 1), s = Math.sqrt(1 - c * c), n = new V3(Math.cos(u) * s, c, Math.sin(u) * s); if (n.z > .72 && Math.abs(n.y) < .55) continue;
    const m = p.clone().addScaledVector(n, .82 + r() * .12), t = new V3(r() - .5, r() - .5, r() - .5).cross(n).normalize().multiplyScalar(r.zw(.35, .6));
    H.rohr([m.clone().sub(t), m.clone().addScaledVector(n, .08), m.clone().add(t)], [.028, .035, .02], 4, _farbVar(farbe('#9c7a58'), r, .3), .3, false);
  }
  K.hole(p.x, p.z, 'ohneSchnee').form(KUGEL, new THREE.Matrix4().makeScale(.78, .78, .78).setPosition(p.x, p.y, p.z), farbe('#3a271a'));
  for (let i = 0; i < 26; i++) { const u = r() * TAU, n = new V3(Math.cos(u), r.zw(.1, 1), Math.sin(u)).normalize(); if (n.z > .6 && n.y < .6) continue; _ax.set(r() - .5, r() - .5, r() - .5).cross(n).normalize(); _ay.crossVectors(n, _ax); L.karte(p.clone().addScaledVector(n, .95), .75, _ax, _ay, n, 0, _farbVar(farbe('#a8672a'), r, .2)); }
  Kletter.ast(p.clone(), p.clone().add(new V3(0, .05, 0)), .88, .88, { ohnePlatz: true }); Kletter.platz(p.clone().add(new V3(0, .95, 0)));
}

/* ---------- Pilze, Farne, Blätter am Boden ---------------------------- */
const KUGEL = new THREE.SphereGeometry(1, 12, 8);
const KUERBIS = (() => { const g = new THREE.SphereGeometry(1, 24, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const w = Math.atan2(P.getZ(i), P.getX(i)), f = 1 - .1 * Math.pow(Math.abs(Math.cos(w * 5)), 3); P.setX(i, P.getX(i) * f); P.setZ(i, P.getZ(i) * f); } g.computeVertexNormals(); return g; })();
function baueKleinkram(K, r, frei) {
  const hut = [[0, .1], [.55, .06], [.95, -.1], [1, -.22], [.5, -.16], [0, -.12]].reverse().map(p => new THREE.Vector2(p[0], p[1])), HUT = new THREE.LatheGeometry(hut, 12); HUT.computeVertexNormals();
  let n = 0;
  for (let v = 0; v < 1200 && n < 150; v++) {
    const x = r.zw(-76, 76), z = r.zw(-76, 76), g = gebiet(x, z); if (Math.hypot(x, z) > 77 || g.garten > .1 || g.ufer > .2 || g.pfad > .2 || !frei(x, z, .4)) continue;
    const y = bodenHoehe(x, z), H = K.hole(x, z, 'glatt'), giftig = r() < .4, m = 1 + Math.floor(r() * 4);
    for (let i = 0; i < m; i++) {
      const px = x + r.zw(-.6, .6), pz = z + r.zw(-.6, .6), py = bodenHoehe(px, pz), h = r.zw(.22, .5), R = h * r.zw(.45, .7);
      H.rohr([new V3(px, py - .05, pz), new V3(px + r.zw(-.04, .04), py + h, pz)], [h * .2, h * .13], 6, farbe('#eee4d0'), 1, false);
      H.form(HUT, new THREE.Matrix4().makeRotationZ(r.zw(-.15, .15)).scale(new V3(R, R * 1.5, R)).setPosition(px, py + h, pz), farbe(giftig ? '#c42a18' : r.aus(['#8a5a32', '#b07a42', '#6f4628'])));
      if (giftig) for (let k = 0; k < 7; k++) { const w = k * 2.4, q = .25 + k * .09; H.form(KUGEL, new THREE.Matrix4().makeScale(R * .1, R * .06, R * .1).setPosition(px + Math.cos(w) * R * q, py + h + R * (.17 - q * q * .22), pz + Math.sin(w) * R * q), farbe('#fbf4e6')); }
    }
    n++;
  }
  // Farne
  const cF = ['#8f9a3c', '#a88f38', '#7c8f3e', '#b5863a']; n = 0;
  for (let v = 0; v < 1500 && n < 190; v++) {
    const x = r.zw(-76, 76), z = r.zw(-76, 76), g = gebiet(x, z); if (Math.hypot(x, z) > 78 || g.garten > .05 || g.wiese > .4 || g.pfad > .2 || !frei(x, z, .8) || Math.hypot(x, z) < 4 || bodenHoehe(x, z) < WASSER_Y + .3) continue;
    const y = bodenHoehe(x, z), L = K.hole(x, z, 'nadel'), f = r.aus(cF), s = r.zw(.8, 1.25);
    for (let i = 0; i < 7; i++) { const w = i / 7 * TAU + r.zw(-.2, .2); _ay.set(Math.cos(w) * .8, .62, Math.sin(w) * .8).normalize(); _ax.set(-Math.sin(w), 0, Math.cos(w)).multiplyScalar(.7); _nn.set(0, 1, 0); L.karte(new V3(x + Math.cos(w) * .38 * s, y + .3 * s, z + Math.sin(w) * .38 * s), s, _ax, _ay, _nn, 2, _farbVar(farbe(f), r, .15)); }
    n++;
  }
}
/** Tausende einzelne Blätter auf dem Waldboden (ein einziger Zeichenaufruf). */
function baueBodenlaub(szene, r) {
  const n = Stufe.bodenlaub, H = new Haufen(), art = ['#c9701f', '#e0a52e', '#a34a1a', '#d98c2a', '#8c5a26'];
  for (let i = 0; i < n; i++) {
    const w = r() * TAU, d = Math.sqrt(r()) * 78, x = Math.cos(w) * d, z = Math.sin(w) * d, g = gebiet(x, z); if (g.ufer > .4 || r() < Math.max(g.wiese * .9, g.fichte * .8, g.garten * .6)) continue;
    const y = bodenHoehe(x, z) + .03, a = r() * TAU, s = r.zw(.13, .24), feld = Math.floor(r() * 4), o = H.zahl, f = _farbVar(farbe(r.aus(art)), r, .2);
    const u0 = .5 + (feld % 2) * .25, v0 = feld < 2 ? .25 : 0;
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) H.punkt(x + (Math.cos(a) * p - Math.sin(a) * q) * s, y + r() * .05, z + (Math.sin(a) * p + Math.cos(a) * q) * s, 0, 1, 0, u0 + (p + 1) * .12 + .005, v0 + (q + 1) * .12 + .005, f);
    H.i.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  Welt.bodenlaub = new THREE.Mesh(H.geometrie(), naturMaterial(new THREE.MeshLambertMaterial({ map: Tex.laub, vertexColors: true, alphaTest: .45 }), { schnee: 1.4 }));
  Welt.bodenlaub.receiveShadow = true; szene.add(Welt.bodenlaub);
}
/** Kleiner Trieb (1–2 Jahre) aus einem vergessenen Versteck. */
function baueJungbaum(j) {
  const H = new Haufen(), L = new Haufen(), r = zufall(Math.round(j.x * 97 + j.z * 31)), h = j.alter <= 1 ? .9 : 2.1, gr = new THREE.Group(), art = ARTEN[j.art] || ARTEN.eiche;
  H.rohr([new V3(0, -.1, 0), new V3(.04, h * .5, .02), new V3(0, h, 0)], [.05 * h, .035 * h, .015], 6, farbe('#8a7a58'));
  for (let i = 0; i < 9 * h; i++) { const w = i * 2.4, m = new V3(Math.cos(w) * .16 * h, h * mische(.4, 1.02, (i % 9) / 8), Math.sin(w) * .16 * h); laubKarte(L, m, .3 * (.6 + h * .5), new V3(0, h * .4, 0), { laub: art.laub, feld: j.art === 'fichte' ? 2 : art.feld }, r, art.laub[0]); }
  const a = new THREE.Mesh(H.geometrie(), Mat.rinde), b = new THREE.Mesh(L.geometrie(), Mat.laub); a.castShadow = b.castShadow = true; b.customDepthMaterial = Mat.laubSchatten;
  gr.add(a, b); gr.position.set(j.x, bodenHoehe(j.x, j.z), j.z); return gr;
}

/** Schaltet die Welt zwischen Herbst, Winter und Frühling um. */
function setzeJahreszeit(z) {
  Uni.uSchnee.value = z === 'winter' ? 1 : 0; Uni.uFruehling.value = z === 'fruehling' ? 1 : 0;
  for (const n of Welt.netze) if (n.userData.laub) n.visible = z !== 'winter';
  Welt.bodenlaub.visible = z === 'herbst'; Klang.stimmung = z;
}
