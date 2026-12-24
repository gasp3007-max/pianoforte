// I paesi di Giulio attorno al pianoforte: Orléans sulla Loira, il Bund di Shanghai, il Valentino a Torino. Il pianoforte non e' qui: e' sempre lo stesso, fermo al suo posto.
// Ogni luogo e' una sola fotografia, intera, appoggiata su forme vere: il terreno, l'acqua piu' in basso, il parapetto, gli alberi in piedi, il cielo lontano. Girando attorno al pianoforte ogni cosa si sposta quanto deve.
import * as THREE from 'three';
import { LIMBO } from './limbo.js';
import { ALTA, LARGA, SCATTO } from './scatto.js';
import { foglia } from './oggetti.js';
import { nelMondo } from './movimento.js';

const L = Math.cos(32 * Math.PI / 180), S = Math.sin(32 * Math.PI / 180), dalLato = (destra, su, dietro) => new THREE.Vector3(destra * L - dietro * S, su, -destra * S - dietro * L).normalize();       // da dove viene il sole, per chi guarda
// bordo: dove finisce il terreno nella foto (colonna, riga). Oltre: quinta = alberi e palazzi in piedi li'; muro = un parapetto fino a quella riga; ciuffi = l'erba della riva, che sta in piedi davanti all'acqua, alta fino a tanti punti. panca = un ritaglio da tenere in piedi: riquadro nella foto, e la riga dove tocca terra. ombra: quanto resta della luce nell'ombra del pianoforte
export const PAESI = {
  orleans: { nome: 'Orléans', oggetto: 'loira', orizzonte: 366, stretto: 560, luce: { colore: 0xfff1dc, forza: 2.6, verso: dalLato(.85, .62, .35) }, ombra: [.4, .44, .5], ciuffi: 46,
    bordo: [[0, 447], [100, 455], [200, 468], [300, 483], [400, 497], [500, 512], [640, 527], [740, 534], [800, 546], [880, 560], [1000, 566], [1100, 573], [1200, 586], [1290, 584], [1400, 606]] },
  shanghai: { nome: 'Shanghai', oggetto: 'shanghai', orizzonte: 365, stretto: 780, cimaFerma: 1, luce: { colore: 0xffd6a4, forza: 2.4, verso: dalLato(-.9, .42, -.12) }, ombra: [.46, .49, .55], muro: 410, foglie: true,
    bordo: [[0, 542], [1400, 542]] },
  torino: { nome: 'Torino', oggetto: 'torino', orizzonte: 366, stretto: 470, luce: { colore: 0xfff0d8, forza: 2, verso: dalLato(-.45, .85, -.1) }, ombra: [.62, .64, .66], quinta: true, panca: [1200, 425, 1370.83, 508.33, 501],
    bordo: [[0, 446], [120, 446], [185, 430], [310, 421], [470, 421], [525, 436], [560, 447], [600, 467], [660, 467], [695, 440], [745, 428], [840, 438], [1000, 447], [1200, 462], [1400, 472]] },
};
const FOTO = { largo: 1250, dritto: 1340 };                                    // quanto ingrandisce la foto, su schermo largo e in verticale

export async function creaPaese(id, { renderer, telefono, rumore, bianco }) {
  const P = PAESI[id], scena = await new THREE.TextureLoader().loadAsync(new URL(`./luoghi/${id}.webp`, import.meta.url).href); scena.colorSpace = THREE.SRGBColorSpace; scena.anisotropy = 8; renderer.initTexture(scena);
  const insieme = new THREE.Group(); insieme.name = id;
  const u = { rumore, bianco, scena: { value: scena }, occhio: { value: new THREE.Vector3() }, lente: { value: new THREE.Vector3() }, avanti: { value: new THREE.Vector2(-S, -L) }, cimaFerma: { value: P.cimaFerma ?? 0 }, tempo: { value: 0 }, chiaro: { value: 1 }, siPalco: { value: 0 }, siMuri: { value: 0 }, siLontano: { value: 0 }, ombra: { value: new THREE.Vector3(...P.ombra) }, riva: { value: null } };
  const riga = x => { x = ((x % (2 * LARGA)) + 2 * LARGA) % (2 * LARGA); x = LARGA - Math.abs(x - LARGA); let i = 1; while (i < P.bordo.length - 1 && P.bordo[i][0] < x) i++; const [a, y] = P.bordo[i - 1], [b, z] = P.bordo[i]; return y + (z - y) * (x - a) / (b - a); };
  if (P.ciuffi) { const t = new THREE.DataTexture(Float32Array.from({ length: 512 }, (_, i) => Math.max(402, riga((i + .5) / 512 * LARGA) - P.ciuffi)), 512, 1, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; u.riva.value = t; }
  const COMUNE = `uniform float chiaro, siPalco, siMuri, siLontano, tempo; uniform sampler2D rumore; ${LIMBO} ${SCATTO}
    vec3 colore(vec2 p) {                                                     // la foto, con l'acqua che si muove e le foglie che respirano
      vec2 dx = dFdx(p), dy = dFdy(p); vec3 c = leggi(p, dx, dy); float giu = p.y - lente.y;
      ${P.quinta ? '' : `float acqua = smoothstep(4., 16., giu) * (1. - smoothstep(${P.muro ? '40., 44.' : '190., 230.'}, giu)) * ${P.ciuffi ? 'smoothstep(-.02, .05, c.b - c.r)' : '1.'}; if (acqua > .01) { vec2 q = vec2(texture2D(rumore, vec2(p.x * .0032 + tempo * .006, giu * .035 - tempo * .02)).b, texture2D(rumore, vec2(p.x * .0021 - tempo * .005, giu * .028 + tempo * .015)).a) - .5; c = leggi(p + vec2(5., 2.4) * q * acqua * min(1.6, .35 + giu * .02), dx, dy); }`}
      ${P.muro ? '' : `float verde = smoothstep(.0, .05, c.g - max(c.r * .96, c.b)) * smoothstep(4., 60., -giu); if (verde > .01) { vec2 q = vec2(texture2D(rumore, p * .0016 + tempo * vec2(.011, .004)).b, texture2D(rumore, p * .0021 - tempo * vec2(.007, .009)).a) - .5; c = leggi(p + q * vec2(5., 3.) * verde, dx, dy); }`}
      return c;
    }
    vec3 nasce(vec3 c, vec3 l, float k) { return mix(l, mix(foto(c), mix(c * 1.5 * l, l, .35), chiaro), k); }`;
  const VERTICI = 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const metti = (g, m) => { const o = new THREE.Mesh(g, m); o.raycast = () => {}; o.frustumCulled = false; insieme.add(o); return o; };

  // il lontano: cielo, citta', fiume. Non ha distanza: conta solo dove si guarda. Dietro il parapetto continua l'acqua
  metti(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: VERTICI, fragmentShader: `varying vec3 w; uniform sampler2D riva; ${COMUNE}
    void main() { vec3 v = normalize(w - cameraPosition); vec2 p = riquadro(v); ${P.muro ? `{ float a = ${P.muro - 4}.; if (p.y > a) p.y = a - 6. + 6. * cos((p.y - a) * .16); }` : P.ciuffi ? 'float r = texture2D(riva, vec2(piega(p).x, .5)).r; if (p.y > r) p.y = r - 7. * (1. - exp(-(p.y - r) / 14.));' : ''}
      float alto = max(v.y, 0.) * 2.6 + .4 * (texture2D(rumore, vec2(p.x * .0011, v.y * 1.3)).r - .5); gl_FragColor = vec4(nasce(colore(p), limboFondo(v), smoothstep(0., .55, siLontano * 1.8 - alto - .1)), 1.); }` })).renderOrder = -2;

  // quello che sta in piedi o piu' in basso
  const oltre = new THREE.BufferGeometry(), TOP = P.muro ? `float t = (${P.muro + 5}. - lente.y) / lente.z;` : '';
  if (P.muro || P.quinta || P.ciuffi) metti(oltre, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: !!P.ciuffi, depthWrite: !P.ciuffi, uniforms: u, vertexShader: `attribute vec2 dato; uniform float siMuri; varying vec2 d; ${VERTICI.replace('vec4 p =', `d = dato; float su = clamp(siMuri * 1.7 - .5 * fract(sin(floor(dato.x * 9.)) * 437.5) - .2 * abs(dato.x), 0., 1.); vec4 p =`).replace('w = p.xyz;', `w = p.xyz; ${P.muro ? 'p.y -= .72 * pow(1. - su, 3.);' : ''}`)}`,
    fragmentShader: `varying vec3 w; varying vec2 d; ${COMUNE}
    void main() { vec3 v = normalize(w - cameraPosition), q = w - occhio; ${P.muro ? `if (d.y > .5) { ${TOP} q = vec3(avanti.x, -t, avanti.y) + vec3(-avanti.y, 0., avanti.x) * dot(q.xz, vec2(-avanti.y, avanti.x)) / dot(q.xz, avanti); }` : ''}
      float n = texture2D(rumore, vec2(d.x * .4, w.y * .11)).r, k = ${P.muro ? '1.' : P.quinta ? 'smoothstep(0., .22, siMuri * 1.5 - .16 * clamp(w.y / 6., 0., 1.6) - .5 * n)' : 'smoothstep(0., .3, siMuri * 1.5 - .6 * n - .2)'};
      vec3 c = colore(riquadro(q)); gl_FragColor = vec4(nasce(c, limboFondo(v), k), ${P.ciuffi ? 'k * smoothstep(-.005, .045, max(c.g, c.r) - c.b) * (1. - smoothstep(.8, 1., d.y))' : '1.'}); }` })).renderOrder = P.ciuffi ? 1 : 0;

  // la panchina di Torino, in piedi al suo posto
  const panca = new THREE.BufferGeometry(); if (P.panca) { const t = await new THREE.TextureLoader().loadAsync(new URL('./luoghi/torino-panca.webp', import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    metti(panca, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...u, ritaglio: { value: t } }, vertexShader: `varying vec2 q; ${VERTICI.replace('w = p.xyz;', 'w = p.xyz; q = uv;')}`, fragmentShader: `varying vec3 w; varying vec2 q; uniform sampler2D ritaglio; ${COMUNE}
    void main() { vec4 c = texture2D(ritaglio, q); gl_FragColor = vec4(nasce(c.rgb, limboFondo(normalize(w - cameraPosition)), 1.), c.a * smoothstep(.6, 1., siMuri)); }` })).renderOrder = 2; }

  // il terreno: la foto stessa, con sopra l'ombra vera del pianoforte
  const suolo = new THREE.BufferGeometry(), terra = new THREE.MeshStandardMaterial({ roughness: 1 });
  terra.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 posto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nposto = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 posto; uniform vec3 ombra; ${COMUNE}`).replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(.5);')
      .replace('#include <opaque_fragment>', `{ float piena = .5 * directionalLights[0].color.g * max(dot(normal, directionalLights[0].direction), 0.) / PI, sole = clamp(reflectedLight.directDiffuse.g / max(piena, 1e-4), 0., 1.);
        float a = max(lcassa(posto.xz, vec2(0., -.13), vec2(.73, .17)), 0.), b = max(lcassa(posto.xz, vec2(0., .6), vec2(.24, .13)), 0.), chiuso = (1. - .55 * exp(-a / .07)) * (1. - .42 * exp(-a / .42)) * (1. - .22 * exp(-b / .06)) * (1. - .3 * exp(-b / .26));
        vec3 v = normalize(posto - cameraPosition), l = limbo(posto, v); vec2 p = riquadro(posto - occhio); float n = texture2D(rumore, posto.xz * .33).r * .7 + texture2D(rumore, posto.xz * 1.3).b * .3, k = smoothstep(0., .35, siPalco * 5.4 - min(length(posto.xz), 3.4) * .6 - 1.5 * n);
        outgoingLight = nasce(colore(p) * mix(ombra, vec3(1.), sole) * chiuso, l, k); }
      #include <opaque_fragment>`);
  };
  metti(suolo, terra).receiveShadow = true;

  // tutto si misura dalla foto: ogni punto del bordo e' a terra, nella direzione in cui si vede
  function disponi(aspetto) {
    const { camera } = nelMondo(aspetto), f = aspetto < 1 ? FOTO.dritto : FOTO.largo * Math.min(1, 16 / 9 / aspetto), cx = aspetto < 1 ? P.stretto : 952, h = camera[1]; u.occhio.value.set(...camera); u.lente.value.set(cx, P.orizzonte, f);
    const giri = 420, punti = []; for (let i = 0; i <= giri; i++) { const s = Math.tan((i / giri * 2 - 1) * 1.36), z = h * f / (riga(cx + f * s) - P.orizzonte); punti.push([camera[0] - S * z + L * s * z, camera[2] - L * z - S * s * z, s, z]); }
    const fan = [camera[0], 0, camera[2]], tri = []; punti.forEach(([x, z], i) => { fan.push(x, 0, z); if (i) tri.push(0, i + 1, i); }); { const n = punti.length, dietro = [[8, 9], [-8, 9]]; for (const [d, q] of dietro) fan.push(camera[0] + S * q + L * d, 0, camera[2] + L * q - S * d); tri.push(0, n + 1, n, 0, n + 2, n + 1, 0, 1, n + 2); }
    suolo.setIndex(tri); suolo.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3)); suolo.setAttribute('normal', new THREE.Float32BufferAttribute(fan.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const pos = [], dato = [], ind = [], file = P.muro ? 3 : 2; for (const [x, z, s, lontano] of punti) {
      if (P.muro) { const y = h - (P.muro - P.orizzonte) / f * lontano; pos.push(x, 0, z, x, y, z, x - S * .36, y, z - L * .36); dato.push(s, 0, s, 0, s, 1); }
      else if (P.quinta) { pos.push(x, 0, z, x, 60, z); dato.push(s, 0, s, 0); }
      else { pos.push(x, 0, z, x, P.ciuffi / f * lontano, z); dato.push(s, 0, s, 1); } }
    for (let i = 0; i < punti.length - 1; i++) for (let j = 0; j < file - 1; j++) { const a = i * file + j, b = a + file; ind.push(a, b, a + 1, b, b + 1, a + 1); } oltre.setIndex(ind); oltre.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); oltre.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 2));
    if (P.panca) { const [x0, y0, x1, y1, piedi] = P.panca, z = h * f / (piedi - P.orizzonte), v = []; for (const [x, y] of [[x0, y1], [x1, y1], [x0, y0], [x1, y0]]) { const s = (x - cx) / f; v.push(camera[0] - S * z + L * s * z, h - (y - P.orizzonte) / f * z, camera[2] - L * z - S * s * z); } panca.setIndex([0, 1, 2, 1, 3, 2]); panca.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); panca.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); }
  }

  // a Shanghai qualche foglia di platano cade piano; quelle a terra sono gia' nella foto
  let volanti = null; const SU = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), dove = new THREE.Vector3(), grande = new THREE.Vector3();
  if (P.foglie) { const secca = foglia(telefono ? 60 : 84, telefono ? 7 : 9); secca.material.color.setRGB(1.5, 1.35, 1.25); volanti = new THREE.InstancedMesh(secca.geometry, secca.material, 3); volanti.frustumCulled = false; volanti.raycast = () => {}; volanti.castShadow = false; insieme.add(volanti); }
  function cadi(t, k) {                                                       // scende dondolando, si posa, resta un poco e ricomincia altrove
    for (let i = 0; i < 3; i++) { const T = 27, da = i * 9 + 2, v = i * 1.7, s = (t + T - da) % T, g = Math.floor((t + T - da) / T), giu = Math.min(1, s / 9.5), l = 1 - giu ** 6, x = [-2, 1.7, -3.4][i] + .8 * Math.sin(g * 2.3 + i), z = [-1.4, -2.2, .2][i] + .5 * Math.cos(g * 1.7 + i), via = Math.min(1, s * 2) * Math.min(1, (T - s) * 1.5);
      dove.set(x + (.34 * Math.sin(s * 1.5 + v) + .55 * giu) * l + .55 * (1 - l), 3.1 * (1 - giu) + .001 + .05 * l * Math.abs(Math.cos(s * 1.5 + v)), z + .16 * Math.sin(s * 1.1 + v) * l); q.setFromAxisAngle(SU, v + s * .5 * l + (1 - l) * 4.75); q2.setFromAxisAngle(grande.set(0, 0, 1), .75 * Math.cos(s * 1.5 + v) * l); volanti.setMatrixAt(i, m.compose(dove, q.multiply(q2), grande.setScalar(Math.max(1e-4, 1.05 * via * k)))); } volanti.instanceMatrix.needsUpdate = true;
  }

  // la luce che la fotografia manda su tasti, ottoni e cuscino
  function riflessi() {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; ${SCATTO} void main() { vec2 p = riquadro(normalize(d)); vec3 c = leggi(p, vec2(3., 0.), vec2(0., 3.)); gl_FragColor = vec4(mix(vec3(dot(c, vec3(.3, .6, .1))), c, .45) * 1.15, 1.); }` })));
    const t = pm.fromScene(s, .01, .1, 100).texture; pm.dispose(); return t;
  }
  disponi(innerWidth / innerHeight); let nato = 0; if (volanti) cadi(0, 1);
  return {
    insieme, u, riflessi, disponi, luce: { ...P.luce, colore: new THREE.Color(P.luce.colore) },
    nasce({ palco, muri, poltrone, sala }) { nato = sala; u.siPalco.value = palco; u.siMuri.value = muri; u.siLontano.value = poltrone; u.chiaro.value = 1 - sala; },
    passo(dt, fermo) { if (!fermo) u.tempo.value += dt; if (volanti) { volanti.visible = !fermo && nato > 0; if (volanti.visible) cadi(u.tempo.value, nato); } },
  };
}
