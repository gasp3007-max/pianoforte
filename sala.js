// La sala da concerto vista dal palco: assi consumate, una sola luce calda, la platea vuota nel buio. Tutto calcolato: nessuna fotografia.
// Il pianoforte non e' qui: e' sempre lo stesso, nel mezzo del palco. La sala si ricorda dei brani ascoltati: per ognuno resta accesa una piccola luce tra le poltrone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIMBO } from './limbo.js';

export const LUCE = { colore: 0xffe2bd, forza: 9, verso: new THREE.Vector3(-.34, 1, .3).normalize() };       // l'unico faro, dall'alto a sinistra di chi guarda
const LAMPADE = [-1, 1].flatMap(s => [2.0, 5.9].flatMap(y => [-6.9, -11.4].map(z => [s * 9.3, y, z]))), RICORDI = 8;
// dove si accendono i ricordi: una poltrona vicina a questi punti (x, z), nell'ordine dei brani. Ai lati del pianoforte, che altrimenti le copre; sul telefono dritto in balconata
const PLATEA = [[-8.2, -5.5], [-2.1, -10.8], [-7.7, -5.9], [-1.5, -8], [-7.6, -4.8], [-3, -13.5], [-8.6, -5.2], [-1.2, -9]], BALCONATA = [[-7.3, -11.4], [-6.3, -13.4], [-8.7, -11.2], [-7.7, -13.5], [-6.5, -12.1], [-8.6, -12.7], [-7.1, -12.8], [-8.3, -14.2]];
const col = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// la sala si costruisce nel bianco: le assi del palco corrono via dal pianoforte, i muri salgono tavola per tavola, le tende scendono, le poltrone salgono dal basso, una fila dopo l'altra
const NASCE = `${LIMBO} uniform float chiaro, siMuri, siTende, siPosti;         // chiaro: 1 tutto e' nella luce bianca, 0 c'e' solo la luce della sala
  float sorte(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  vec3 giorno(vec3 c, vec3 n, vec3 v, float d) { return mix(c * (.62 + .3 * n.y + .22 * n.z + .16 * abs(n.x)) * bianco * 1.7, limboFondo(v), .05 + .3 * (1. - exp(-d / 26.))); }`;
const LUCI = `
  uniform vec3 lampade[8]; uniform vec4 ricordi[${RICORDI}]; uniform float palco, muri, piena;
  vec3 luce(vec3 p, vec3 n) {                                                 // il riverbero del palco, le lampade ai muri, i ricordi; piena: tutta la sala accesa
    vec3 o = vec3(-.4, 1.2, .4) - p; float d = dot(o, o); vec3 c = vec3(1., .76, .54) * palco * .72 * max(dot(n, o / sqrt(d)) * .85 + .15, 0.) / (1. + d * .034);
    c += vec3(1., .8, .62) * (.004 + .05 * palco * 2.2 * pow(max(n.y, 0.), 1.5) / (1. + d * .012)) + vec3(1., .7, .42) * piena * .5 * (.62 + .38 * n.y);
    for (int i = 0; i < 8; i++) { o = lampade[i] - p; d = dot(o, o); c += vec3(1., .52, .2) * muri * .42 * max(dot(n, o / sqrt(d)) * .65 + .35, 0.) / (.12 + d); }
    for (int i = 0; i < ${RICORDI}; i++) if (ricordi[i].w > .001) { o = ricordi[i].xyz - p; d = dot(o, o); c += vec3(1., .6, .26) * ricordi[i].w * .3 * max(dot(n, o / sqrt(d)) * .6 + .4, 0.) / (.05 + d); }
    return c;
  }`;

// una striscia tra due linee di punti: muri, balconata, cornici. uv in metri
function fascia(a, b, colore) {
  const pos = [], uv = [], ind = [], tinta = []; let s = 0;
  a.forEach((p, i) => { if (i) s += Math.hypot(p[0] - a[i - 1][0], p[2] - a[i - 1][2]); pos.push(...p, ...b[i]); uv.push(s, 0, s, Math.hypot(...p.map((q, k) => q - b[i][k]))); tinta.push(...colore, ...colore); if (i) { const k = i * 2; ind.push(k - 2, k, k - 1, k, k + 1, k - 1); } });
  const g = new THREE.BufferGeometry(); g.setIndex(ind); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(tinta, 3)); g.computeVertexNormals(); return g;
}
function tingi(g, colore) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(colore, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

function poltrona(telefono) {                                                  // guarda verso +z; il sedile e' ribaltato, come in una sala vuota
  const forma = new THREE.Shape(), l = .255, r = .11; forma.moveTo(-l, 0); forma.lineTo(-l + .015, .56 - r); forma.quadraticCurveTo(-l + .02, .56, -l + r, .57); forma.quadraticCurveTo(0, .6, l - r, .57); forma.quadraticCurveTo(l - .02, .56, l - .015, .56 - r); forma.lineTo(l, 0);
  const velluto = col('#7c2c31'), legno = col('#7a4c28'), giri = telefono ? 1 : 2, morbido = { bevelEnabled: true, bevelThickness: .022, bevelSize: .018, bevelSegments: giri, curveSegments: telefono ? 3 : 6 };
  const schiena = new THREE.ExtrudeGeometry(forma, { depth: .035, ...morbido }).rotateX(-.16).translate(0, .4, -.1), guscio = new THREE.ExtrudeGeometry(forma, { depth: .012, bevelEnabled: false, curveSegments: 4 }).scale(1.06, 1.05, 1).rotateX(-.16).translate(0, .385, -.142);
  const sedile = new THREE.Shape(); sedile.moveTo(-.22, 0); sedile.lineTo(-.225, .36); sedile.quadraticCurveTo(0, .4, .225, .36); sedile.lineTo(.22, 0); const seduta = new THREE.ExtrudeGeometry(sedile, { depth: .05, ...morbido }).rotateX(-.1).translate(0, .41, .02);
  const braccio = [-1, 1].flatMap(s => [new THREE.BoxGeometry(.05, .035, .34).translate(s * .282, .645, .06), new THREE.BoxGeometry(.035, .62, .22).translate(s * .282, .31, .02)]);
  const tutta = mergeGeometries([[schiena, velluto], [seduta, velluto], [guscio, legno], ...braccio.map(g => [g, legno])].map(([g, c]) => tingi(g.index ? g.toNonIndexed() : g, c))), p = tutta.attributes.position, t = tutta.attributes.color, sfuma = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let i = 0; i < p.count; i++) { const k = (.1 + .9 * sfuma(.5, .98, p.getY(i))) * (1 - .55 * sfuma(.17, .27, Math.abs(p.getX(i))) * (p.getY(i) > .7 ? .7 : 1)); t.setXYZ(i, t.getX(i) * k, t.getY(i) * k, t.getZ(i) * k); } return tutta;      // piu' scura in basso e ai lati: cosi' si distinguono una dall'altra
}

export function creaSala({ renderer, telefono, dritto, rumore, pixel, bianco }) {
  const insieme = new THREE.Group(); insieme.name = 'sala'; insieme.visible = false; const POZZA = dritto ? [.75, 1.35, 2.6] : [-.8, .35, 2.4];      // il cerchio di luce sul palco: centro (x, z) e raggio
  const u = { rumore, pixel, lampade: { value: LAMPADE.map(l => new THREE.Vector3(...l)) }, ricordi: { value: Array.from({ length: RICORDI }, () => new THREE.Vector4()) }, palco: { value: 1 }, muri: { value: 1 }, piena: { value: 0 }, tempo: { value: 0 }, faro: { value: 1 }, bianco, chiaro: { value: 0 }, siPalco: { value: 1 }, siMuri: { value: 1 }, siTende: { value: 1 }, siPosti: { value: 1 }, pozza: { value: new THREE.Vector3(...POZZA) } };
  const stoffa = legno => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: u,
    vertexShader: `varying vec3 w, n, t; varying vec2 q; varying float fermo, nata; uniform float siPosti; void main() { q = uv; t = color; mat4 m = modelMatrix; vec3 o = position; fermo = 1.; nata = 1.;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix; fermo = 0.; if (siPosti < 1.) { vec3 c = instanceMatrix[3].xyz; float k = clamp(siPosti * 2. + (c.z + 4.4) * .062, 0., 1.); nata = k * k * k * (k * (6. * k - 15.) + 10.); if (c.y > 3.) fermo = -1.; if (k <= 0.) o = vec3(0.); else m[3].y -= (1. - nata) * (c.y > 3. ? 1.15 : 1.9); }
      #endif
      vec4 p = m * vec4(o, 1.); w = p.xyz; n = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `varying vec3 w, n, t; varying vec2 q; varying float fermo, nata; uniform sampler2D rumore; ${LUCI} ${NASCE} void main() {
      if (fermo < -.5 && nata < 1. && w.y < 3.3) discard;                      // quelle in balconata salgono da dietro il parapetto
      if (abs(w.x) > 9.65 && w.z < -4.31) discard;                              // oltre i muri di lato non c'e' niente da vedere: mentre si costruisce, la balconata spuntava
      if (fermo > .5) { if (w.z > -3.12 && abs(w.x) > 7.8) { if (w.y < 9.2 * (1. - siTende * siTende * (3. - 2. * siTende)) - .01) discard; } else if (w.y > 8.1 && siTende < 1.) discard; else if (siMuri < 1.) { float s = clamp(siMuri * 2.1 - 1.1 * ${legno ? 'sorte(floor(q.x / 1.16) + floor(w.z))' : '.4'}, 0., 1.); if (w.y > mix(-1.3, 9.3, s * s * (3. - 2. * s))) discard; } }
      vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.), v = normalize(cameraPosition - w), c = t; float lucido = 0.;
      ${legno ? `float asse = floor(q.x / 1.16), f = abs(fract(q.x / 1.16) - .5) * 1.16, vena = texture2D(rumore, vec2(q.x * .9 + asse * .37, q.y * .045 + asse * .21)).r, fine = texture2D(rumore, vec2(q.x * 5.3, q.y * .16 + asse * .4)).b;
      c *= (.45 + .75 * vena + .35 * fine) * (.82 + .36 * fract(sin(asse * 12.99) * 437.58)) * mix(.16, 1., smoothstep(.006, .016 + fwidth(q.x), .58 - f)); lucido = .05;` : `c *= .75 + .5 * texture2D(rumore, w.xz * .7 + w.y).b; c += t * pow(1. - abs(dot(N, v)), 2.) * 1.6;`}
      vec3 l = luce(w, N), r = reflect(-v, N); gl_FragColor = vec4(c * l + lucido * luce(w, normalize(r + N * .4)) * pow(1. - abs(dot(N, v)), 2.), 1.); if (chiaro > .001) gl_FragColor.rgb = gl_FragColor.rgb * (1. - chiaro) + mix(limboFondo(-v), giorno(c, N, -v, distance(w, cameraPosition)), .35 + .65 * nata) * chiaro * chiaro; }` });
  const metti = (g, m) => { const o = new THREE.Mesh(g, m); o.raycast = () => {}; insieme.add(o); return o; }, LEGNO = col('#6b3a1c'), SCURO = col('#3a1f10'), OTTONE = col('#b98a4a'), legno = stoffa(true), velluto = stoffa(false);

  // ------------------------------------------------ muri, balconata, arco del palco
  const passi = telefono ? 48 : 96, curva = (fuori, y) => Array.from({ length: passi + 1 }, (_, i) => { const a = (i / passi - .5) * Math.PI; return [(8.3 + fuori) * Math.sin(a), y, -4.3 - (8.4 + fuori) * Math.cos(a)]; });
  const linea = (y, ...p) => p.map(([x, z]) => [x, y, z]), giro = [[-9.6, -3.6], [-9.6, -20], [9.6, -20], [9.6, -3.6]];
  metti(mergeGeometries([
    fascia(curva(0, 3.2), curva(0, 4.06), LEGNO), fascia(linea(-1.2, ...giro), linea(9, ...giro), SCURO),
    ...[-1, 1].map(s => { const p = [[s * 9.7, -3.3], [s * 7.75, -3.3], [s * 7.75, -4.3], [s * 9.7, -4.3]]; return fascia(linea(-.02, ...p), linea(9, ...p), LEGNO); }),
    fascia([[-9.7, 7.4, -3.3], [9.7, 7.4, -3.3]], [[-9.7, 9, -3.3], [9.7, 9, -3.3]], SCURO),
  ]), legno);
  const tenda = s => { const p = Array.from({ length: 121 }, (_, i) => { const k = i / 120; return [s * (7.95 + k * 4), 0, -2.95 + .11 * Math.sin(k * 62) + .04 * Math.sin(k * 141 + 1)]; }); return fascia(p, p.map(([x, , z]) => [x, 9, z]), col('#4a0b12')); };
  const gradini = Array.from({ length: 6 }, (_, i) => fascia(curva(.5 + .94 * i, 3.4 + .42 * i), curva(1.44 + .94 * i, 3.4 + .42 * i), SCURO));
  metti(mergeGeometries([
    fascia(curva(0, 3.2), curva(6.5, 3.35), SCURO), fascia(curva(-.07, 3.12), curva(-.07, 3.25), LEGNO), fascia(curva(-.07, 3.25), curva(0, 3.27), LEGNO), fascia(curva(-.07, 3.12), curva(0, 3.12), LEGNO), fascia(curva(-.05, 4.06), curva(-.05, 4.12), LEGNO), fascia(curva(-.05, 4.12), curva(.16, 4.12), LEGNO), ...gradini,
    fascia([[-12, -1.05, -3.6], [12, -1.05, -3.6]], [[-12, 1.55, -20], [12, 1.55, -20]], SCURO), fascia([[-12, 8.7, 0], [12, 8.7, 0]], [[-12, 8.7, -20], [12, 8.7, -20]], col('#2a1a12')), fascia(curva(-3, 8.2), curva(-2.5, 8.68), SCURO), tenda(-1), tenda(1),
    fascia([[-12, .004, -3.62], [12, .004, -3.62]], [[-12, .004, -3.5], [12, .004, -3.5]], SCURO),
  ]), velluto);
  const corrimano = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curva(.05, 4.36).filter((_, i) => i % 4 === 0).map(p => new THREE.Vector3(...p))), passi, .017, 6), pali = curva(.05, 4.24).filter((_, i) => i % (passi / 24) === 0).map(p => new THREE.CylinderGeometry(.011, .011, .25, 6).translate(...p)); metti(mergeGeometries([corrimano, ...pali].map(g => tingi(g.toNonIndexed(), OTTONE))), velluto);

  // ------------------------------------------------ poltrone: platea in file curve verso il palco, e in balconata
  const sedie = [], fila = (n, dove) => { for (let i = 0; i < n; i++) { const p = dove(i); if (p) sedie.push(p); } };
  for (let i = 0; i < 15; i++) { const r = 11.3 + .94 * i, passo = .6 / r, n = Math.floor(2.2 / passo); fila(n, k => { const a = (k - (n - 1) / 2) * passo + (i % 2) * passo * .5, x = r * Math.sin(a), z = 6 - r * Math.cos(a), corsia = Math.abs(Math.abs(a) - .3) * r; return Math.abs(x) < 8.7 && z < -4.4 && corsia > .62 ? [x, -1.02 + .16 * (-z - 4), z, -a, true] : null; }); }
  for (let i = 0; i < 6; i++) { const R = 9.3 + .94 * i, n = Math.floor(R * 2.9 / .6); fila(n, k => { const a = ((k + .5) / n - .5) * 2.9, x = (R - .1) * Math.sin(a), z = -4.3 - R * Math.cos(a); return Math.abs(x) < 9.2 && Math.abs(Math.abs(a) - .34) * R > .6 ? [x, 3.4 + .42 * i, z, -a, false] : null; }); }
  const platea = new THREE.InstancedMesh(poltrona(telefono), velluto, sedie.length), m = new THREE.Matrix4(), g = new THREE.Quaternion(), SU = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1);
  sedie.forEach(([x, y, z, a], i) => platea.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), g.setFromAxisAngle(SU, a), uno))); platea.frustumCulled = false; platea.raycast = () => {}; insieme.add(platea);

  // ------------------------------------------------ palco: assi vere, illuminate dal faro e con l'ombra del pianoforte
  const assi = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 });
  assi.onBeforeCompile = s => {
    Object.assign(s.uniforms, { rumore: u.rumore, faro: u.faro, pozza: u.pozza, piena: u.piena, bianco: u.bianco, chiaro: u.chiaro, siPalco: u.siPalco });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 posto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nposto = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 posto; uniform sampler2D rumore; uniform float faro, piena; uniform vec3 pozza; uniform float chiaro, siPalco; ${LIMBO} float usura, posata = 1.; vec3 tavola; float caso(float n) { return fract(sin(n * 91.345) * 47453.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = posto.xz; float larga = .118, r = floor(p.y / larga), x = p.x + caso(r) * 2.6, a = floor(x / 2.6), id = r * 7.3 + a * 3.1, f = (.5 - abs(fract(p.y / larga) - .5)) * larga, g = (.5 - abs(fract(x / 2.6) - .5)) * 2.6, sfuma = fwidth(p.y) + .0008, giunto = smoothstep(.0008, .0012 + sfuma, f) * smoothstep(.0008, .0012 + fwidth(p.x), g);
        float vena = texture2D(rumore, vec2(p.x * .11 + caso(id), p.y * 1.7 + caso(id + 4.))).r, fine = texture2D(rumore, vec2(p.x * .5 + caso(id + 2.), p.y * 9.)).b, graffi = texture2D(rumore, vec2(p.x * .8 + p.y * .35, p.y * 2.3 - p.x * .22)).a; usura = smoothstep(.36, .7, texture2D(rumore, p * .071 + .3).r * .6 + texture2D(rumore, vec2(p.x * .31 + p.y * .12, p.y * .43)).b * .25 + fine * .15);
        vec3 c = mix(${`vec3(${col('#33231a')})`}, ${`vec3(${col('#7a5a41')})`}, vena * .8 + fine * .45 - .15) * (.72 + .5 * caso(id + 9.));
        if (siPalco < 1.) { float verso = abs((a + .5) * 2.6 - caso(r) * 2.6) + 1.1 * abs((r + .5) * larga), k = clamp(siPalco * 5.2 - verso * .3 - .55 * caso(id + 5.), 0., 1.), da = fract(x / 2.6); da = p.x > 0. ? da : 1. - da; posata = 1. - smoothstep(k - fwidth(p.x) / 2.6 - .001, k + .001, da); if (k <= 0.) posata = 0.; } c = mix(c, ${`vec3(${col('#967a5e')})`} * (.7 + .5 * fine), usura * .34); c += .045 * smoothstep(.61, .68, graffi) * usura; diffuseColor.rgb = c * mix(.16, 1., mix(1., giunto, smoothstep(.03, .004, sfuma) * .85 + .15)); tavola = diffuseColor.rgb; }`)
      .replace('#include <opaque_fragment>', `if (chiaro > .001) { vec3 v = normalize(posto - cameraPosition), l = limbo(posto, v); outgoingLight = outgoingLight * (1. - chiaro) + chiaro * chiaro * mix(l, mix(tavola * 1.7 * l, l, .05 + .3 * (1. - exp(-distance(posto, cameraPosition) / 26.))), posata); }
      #include <opaque_fragment>`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .4 + .3 * usura;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float d = length((posto.xz - pozza.xy) * vec2(.88, 1.)) / pozza.z, k = (1. - smoothstep(.62, 1.12, d)) * (.62 + .38 * exp(-d * d * 1.8)) * faro; reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k;
        vec2 q = posto.xz - pozza.xy; reflectedLight.indirectDiffuse *= .25; reflectedLight.indirectDiffuse += diffuseColor.rgb * (vec3(1., .78, .56) * (.5 + .5 * faro) * .07 / (1. + dot(q, q) * .07) + vec3(1., .72, .46) * piena * .12); reflectedLight.indirectSpecular *= .3; }`);
  };
  const palco = metti(new THREE.PlaneGeometry(24, 14).rotateX(-Math.PI / 2).translate(0, 0, 3.5), assi); palco.receiveShadow = true;

  // il bianco attorno, finche' la sala non e' finita
  const volta = metti(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main() { d = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; uniform float chiaro; ${LIMBO} void main() { gl_FragColor = vec4(limboFondo(normalize(d)) * chiaro * chiaro, 1.); }` })); volta.renderOrder = 5; volta.frustumCulled = false;

  // ------------------------------------------------ il fascio di luce, la polvere, i lumi
  const cima = new THREE.Vector3(POZZA[0], 0, POZZA[1]).addScaledVector(LUCE.verso, 8.2), base = new THREE.Vector3(POZZA[0], 0, POZZA[1]), aggiungi = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u };
  const cono = new THREE.CylinderGeometry(.16, POZZA[2] * .98, 8.2, 64, 1, true); cono.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(SU, LUCE.verso)).translate(...cima.clone().add(base).multiplyScalar(.5).toArray());
  const fascio = metti(cono, new THREE.ShaderMaterial({ ...aggiungi, side: THREE.FrontSide, vertexShader: 'varying vec3 w, n; varying float k; void main() { w = position; n = normal; k = uv.y; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 w, n; varying float k; uniform float faro, tempo; uniform sampler2D rumore; void main() { vec3 v = cameraPosition - w; float f = pow(abs(dot(normalize(n.xz), normalize(v.xz))), 2.4), fumo = texture2D(rumore, w.xy * .07 + vec2(tempo * .004, -tempo * .002)).r; gl_FragColor = vec4(vec3(1., .78, .5) * f * faro * (.55 + .9 * fumo) * (.012 + .1 * k * k) * smoothstep(0., .25, k), 1.); }` })); fascio.renderOrder = 6;
  const punti = (n, dati, vert, frag, ordine) => { const f = new THREE.BufferGeometry(); for (const [nome, v, k] of dati) f.setAttribute(nome, new THREE.Float32BufferAttribute(v, k)); const o = new THREE.Points(f, new THREE.ShaderMaterial({ ...aggiungi, vertexShader: vert, fragmentShader: frag })); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = ordine; insieme.add(o); return o; };
  const quanta = telefono ? 110 : 240, granelli = [], semi = []; for (let i = 0; i < quanta; i++) { const h = .15 + 4.6 * Math.random(), r = Math.sqrt(Math.random()) * POZZA[2] * (1 - h / 8.6) * .9, a = Math.random() * 6.283, c = base.clone().addScaledVector(LUCE.verso, h); granelli.push(c.x + r * Math.cos(a), c.y, c.z + r * Math.sin(a)); semi.push(Math.random(), Math.random()); }
  punti(quanta, [['position', granelli, 3], ['seme', semi, 2]], `attribute vec2 seme; uniform float tempo, pixel; varying float k; void main() { vec3 p = position + vec3(sin(tempo * .11 + seme.x * 40.), .8 * sin(tempo * .07 + seme.y * 50.), cos(tempo * .09 + seme.x * 70.)) * .22; k = (.35 + .65 * pow(.5 + .5 * sin(tempo * (.3 + seme.x) + seme.y * 60.), 3.)); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(1.6, (.002 + .003 * seme.y) / (pixel * -v.z)); }`,
    'varying float k; uniform float faro; void main() { gl_FragColor = vec4(vec3(1., .82, .58) * k * faro * .34 * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }', 7);
  // lumi: lampade ai muri, due luci sopra le porte in fondo, e i ricordi
  const porte = [[-2.4, 3, -19.8], [2.4, 3, -19.8]], lumi = [...LAMPADE, ...porte], scelte = (dritto ? BALCONATA : PLATEA).map(([x, z]) => sedie.filter(s => s[4] !== dritto).reduce((a, b) => Math.hypot(a[0] - x, a[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? a : b)).map(([x, y, z, a]) => [x + .29 * Math.cos(a) + .1 * Math.sin(a), y + .9, z - .29 * Math.sin(a) + .1 * Math.cos(a)]);
  scelte.forEach((p, i) => u.ricordi.value[i].set(...p, 0));
  const vivi = new Float32Array(lumi.length + RICORDI), aloni = punti(vivi.length, [['position', [...lumi, ...scelte].flat(), 3], ['grande', [...lumi.map((_, i) => i < 8 ? 1.5 : .7), ...scelte.map(() => .85)], 1], ['forza', vivi, 1]], `attribute float grande, forza; uniform float pixel; varying float k; void main() { k = forza; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = k > .001 ? grande / (pixel * -v.z) : 0.; }`,
    'varying float k; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .58, .24) * k * (.16 * pow(max(1. - d, 0.), 2.4) + .5 * exp(-d * d * 260.)), 1.); }', 6);
  const vetro = new THREE.MeshBasicMaterial(), corpi = mergeGeometries([...LAMPADE.map(([x, y, z]) => new THREE.CylinderGeometry(.075, .055, .24, 12).translate(x, y, z)), ...porte.map(p => new THREE.BoxGeometry(.34, .13, .04).translate(...p))]), lampadine = metti(corpi, vetro);
  const lumini = scelte.map(p => { const o = metti(new THREE.SphereGeometry(.03, 14, 10).translate(...p), new THREE.MeshBasicMaterial({ color: 0x000000 })); o.visible = false; return o; });

  // quello che si riflette nel nero lucido: il buio della sala, il palco caldo, il faro, le lampade
  function riflessi() {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), o = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { lampade: u.lampade, faro: { value: LUCE.verso } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 lampade[8], faro; void main() { vec3 v = normalize(d), c = mix(vec3(.022, .012, .007), vec3(.008, .005, .004), smoothstep(0., .7, v.y));
        c += vec3(.07, .032, .014) * exp(-pow((v.y - .13) * 16., 2.)) * step(v.z, .1); if (v.y < 0.) { vec2 p = v.xz / max(-v.y, .02) * .8 - vec2(-.4, .4); c = mix(vec3(.02, .011, .006), vec3(.62, .36, .18), exp(-dot(p, p) * .32)); }
        for (int i = 0; i < 8; i++) c += vec3(3., 1.5, .55) * smoothstep(.9985, .9997, dot(v, normalize(lampade[i] - vec3(0., .9, 0.)))); c += vec3(16., 11., 6.5) * smoothstep(.985, .993, dot(v, faro)); c += vec3(.95, .68, .45) * smoothstep(.8, .97, dot(v, normalize(vec3(-.62, .5, .6)))) + vec3(.16, .11, .075) * smoothstep(.1, 1., dot(v, normalize(vec3(-.7, .25, .65)))) * smoothstep(-.05, .3, v.y);      // un chiarore di quinta, dietro chi guarda: disegna i bordi del nero lucido
         gl_FragColor = vec4(c, 1.); }` }));
    s.add(o); const t = pm.fromScene(s, .002, .1, 100).texture; pm.dispose(); return t;
  }
  let accese = Array(RICORDI).fill(0), ora = Array(RICORDI).fill(0), tutto = 0, piena = 0, concerto = 0, notte = 1, fari = 1;      // notte: quanto e' scesa la luce bianca; fari: quanto sono accesi
  return {
    insieme, riflessi, get poltrone() { return sedie.length; }, u,
    ricorda(quali, tutti) { accese = accese.map((_, i) => quali.includes(i) ? 1 : 0); tutto = tutti ? 1 : 0; },        // quali: numeri dei brani gia' ascoltati fino in fondo
    nasce({ palco, muri, tende, poltrone, sala, fari: f }) { fari = f; u.siPalco.value = palco; u.siMuri.value = muri; u.siTende.value = tende; u.siPosti.value = poltrone; notte = sala; u.chiaro.value = 1 - sala; volta.visible = sala < 1; lampadine.visible = muri > .97; platea.visible = poltrone > 0; },
    // suona: mentre c'e' musica le luci in sala si abbassano e resta il palco
    passo(dt, { suona, fermo }) {
      const verso = (a, b, v) => fermo ? b : a + (b - a) * (1 - Math.exp(-dt * v)); u.tempo.value += fermo ? 0 : dt; concerto = verso(concerto, suona ? 1 : 0, 1.3); piena = verso(piena, tutto * (1 - .88 * concerto), .8);
      u.piena.value = piena * notte; u.muri.value = (1 - .86 * concerto) * (1 + .8 * piena) * notte; u.palco.value = (1 - .3 * concerto) * (.5 + .5 * fari); u.faro.value = (1 - .06 * concerto) * fari; vetro.color.setRGB(3, 1.9, .95).multiplyScalar(.2 + .8 * u.muri.value);
      ora = ora.map((v, i) => verso(v, accese[i], .9)); const f = aloni.geometry.attributes.forza; lumi.forEach((_, i) => { f.array[i] = u.muri.value * (i < 8 ? 1 : .5); }); ora.forEach((v, i) => { const k = notte * v * (fermo ? 1 : .94 + .06 * Math.sin(u.tempo.value * (1.7 + i * .3) + i * 2)); f.array[lumi.length + i] = k * 1.3; u.ricordi.value[i].w = k; lumini[i].visible = k > .01; lumini[i].material.color.setRGB(4, 2.5, 1.1).multiplyScalar(k); }); f.needsUpdate = true;
    },
  };
}
