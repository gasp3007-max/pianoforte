// Il prato, il cielo velato e il vento. Tutto calcolato: nessuna fotografia.
// I colori sono misurati sull'immagine di riferimento (immagine privata), che resta privata.
import * as THREE from 'three';
import { creaCiuffi } from './ciuffi.js';
import { creaErba, lettore } from './erba.js';
import { LIMBO } from './limbo.js';

const lin = hex => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(5)).join(',')})`; };
// il sole è basso, dietro il velo di nubi, appena fuori dall'inquadratura a sinistra
export const versoSole = new THREE.Vector3(-1, .2, .06).normalize();
const VENTO = [.82, -.57];                                                    // da sinistra a destra, un po' verso il fondo

// ------------------------------------------------ rumore: un'immagine che si ripete senza bordi, calcolata una volta sola
function rumore(renderer, lato) {
  const rt = new THREE.WebGLRenderTarget(lato, lato, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 q;
    float caso(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
    vec2 verso(vec2 p) { float a = caso(p) * 6.28318; return vec2(cos(a), sin(a)); }
    float onda(vec2 p, float n) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
      #define V(a) dot(verso(mod(i + a, n)), f - a)
      return mix(mix(V(vec2(0.)), V(vec2(1., 0.)), u.x), mix(V(vec2(0., 1.)), V(vec2(1.)), u.x), u.y); }
    float somma(vec2 p, float n, int giri, vec2 s) { float r = 0., a = .5; for (int i = 0; i < giri; i++) { r += a * onda(p * n + s * n, n); n *= 2.; a *= .52; } return r; }
    void main() { vec2 w = vec2(somma(q, 3., 4, vec2(.1)), somma(q, 3., 4, vec2(.53, .27)));
      gl_FragColor = vec4(somma(q + w * .16, 4., 8, vec2(.31)), somma(q, 6., 6, vec2(.77, .12)), somma(q + w * .09, 9., 7, vec2(.05, .61)), somma(q, 24., 4, vec2(.4))) * 1.05 + .5; }` }));
  const cam = new THREE.OrthographicCamera(); renderer.setRenderTarget(rt); renderer.render(m, cam); renderer.setRenderTarget(null); m.geometry.dispose(); m.material.dispose();
  return rt;
}

// ------------------------------------------------ cielo: nubi alte e stirate, viste quasi di taglio, che scorrono piano
// notte: da 0 (giorno) a 1. sera() spegne il colore del giorno e accende quello della notte; dinotte() e' la stessa cosa per l'erba, che al buio perde quasi tutto il colore
export const VERSO_NOTTE = `uniform float notte;
  vec3 sera(vec3 giorno, vec3 buio) { return notte <= 0. ? giorno : giorno * mix(vec3(1.), vec3(.62, .5, .7), notte) * pow(1. - notte, 2.2) + buio * smoothstep(.1, 1., notte); }
  vec3 dinotte(vec3 c) { return sera(c, mix(vec3(dot(c, vec3(.3, .6, .1))), c, .22) * vec3(.13, .205, .34)); }`;
const COMUNI = `uniform sampler2D rumore; uniform float tempo; uniform vec3 sole; ${VERSO_NOTTE}`;
// la Via Lattea sale dal pianoforte aperto verso sinistra. [gradi attorno, gradi in alto], rispetto a dove guarda la camera
export const versoCielo = (giro, su) => { const a = (32 - giro) * Math.PI / 180, b = su * Math.PI / 180; return new THREE.Vector3(-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)); };
export const VIA = new THREE.Vector3().crossVectors(versoCielo(13, 0), versoCielo(-19, 27)).normalize();
const ARIA = `
  vec3 ariaNotte(vec3 v) { float h = max(v.y, 0.), s = smoothstep(-.3, 1., dot(normalize(v.xz + 1e-5), normalize(sole.xz)));       // piu' chiara all'orizzonte, dove il sole e' sceso: il pianoforte ci si staglia contro
    return mix(mix(${lin('#33485f')}, ${lin('#5d6b78')}, s), ${lin('#0b1631')}, 1. - exp(-h * 5.5)); }
  vec3 tramonto(vec3 v) { float k = smoothstep(.12, .95, dot(normalize(v.xz + 1e-5), normalize(sole.xz))); return vec3(.55, .17, .05) * exp(-max(v.y, 0.) * 11.) * k * k * notte * (1. - notte) * 1.6; }          // mentre scende la sera
  vec3 ariaGiorno(vec3 v) {                                                   // il cielo senza nubi
    float h = max(v.y, 0.), s = dot(normalize(v.xz + 1e-5), normalize(sole.xz)), caldo = smoothstep(.12, .95, s);
    vec3 basso = mix(${lin('#a2a9b1')}, ${lin('#f3dcc0')}, caldo), alto = mix(${lin('#8fa4b9')}, ${lin('#a9b9c8')}, caldo);
    return mix(basso, alto, 1. - exp(-h * 10.));
  }
  vec3 aria(vec3 v) { vec3 c = ariaGiorno(v); if (notte > 0.) c = sera(c, ariaNotte(v)) + tramonto(v); return c; }
`;
const CIELO = `${ARIA}
  vec3 cieloNotte(vec3 v) {
    float h = max(v.y, 0.); vec3 c = ariaNotte(v), N = vec3(${VIA.toArray().map(q => q.toFixed(4))}); float d = dot(v, N); vec3 e = normalize(cross(N, vec3(0., 1., 0.))); vec2 q = vec2(atan(dot(v, cross(e, N)), dot(v, e)), d);
    float a = texture2D(rumore, q * vec2(.31, .5) + .13).r, b = texture2D(rumore, q * vec2(1.1, 1.9) + .4).b, m = texture2D(rumore, q * vec2(4.3, 6.) + .7).b, z = texture2D(rumore, q * vec2(15., 19.) + .2).b;
    float s = d + .05 * (a - .5) + .03 * (b - .5), cuore = exp(-pow(s / .06, 2.)), fascia = exp(-pow(s / .13, 2.)), largo = exp(-pow(s / .27, 2.));
    float vena = exp(-pow((s + .016 * sin(q.x * 5.) + .05 * (b - .5)) / .021, 2.)) * smoothstep(.36, .6, b * .55 + m * .45), polvere = smoothstep(.5, .7, b * .5 + m * .35 + z * .15) * fascia, grana = .62 + .76 * m * (.5 + z);        // la vena scura e i filamenti di polvere
    vec3 via = ${lin('#46598c')} * largo * .42 + mix(${lin('#6f86b8')}, ${lin('#b9a9a4')}, cuore * .75) * (fascia * .42 + cuore * .5) * grana * (1. - .74 * max(vena, polvere * .75));
    c += via * .27 * smoothstep(.01, .2, h); vec2 p = v.xz / (h + .075) * vec2(.03, .05) + tempo * vec2(.0005, -.0002);
    float n = smoothstep(.5, .74, texture2D(rumore, p).r * .7 + texture2D(rumore, p * 2.9).b * .3) * smoothstep(.0, .05, h) * (1. - smoothstep(.08, .2, h)); return mix(c, ${lin('#3d4f69')}, n * .4);       // qualche velo di nube, basso
  }
  vec3 cieloGiorno(vec3 v) {
    float h = max(v.y, 0.), s = dot(normalize(v.xz + 1e-5), normalize(sole.xz)), caldo = smoothstep(.0, .95, s);
    vec3 c = ariaGiorno(v); vec2 p = v.xz / (h + .075), luce = normalize(sole.xz);
    // velo alto, sottile e a strisce
    vec2 a = p * vec2(.022, .05) + tempo * vec2(.00035, -.0001); float velo = smoothstep(.34, .72, texture2D(rumore, a).r * .7 + texture2D(rumore, a * 3.1 + .3).b * .3);
    c = mix(c, mix(${lin('#c3c8cf')}, ${lin('#efe1d5')}, caldo), velo * .62);
    // nubi piu' basse e morbide, con il lato verso il sole piu' chiaro
    vec2 b = p * vec2(.034, .047) + vec2(.37, .11) + tempo * vec2(.0008, -.0003);
    float n = texture2D(rumore, b).r * .62 + texture2D(rumore, b * 2.7 + .17).b * .28 + texture2D(rumore, b * 9.).g * .1, n2 = texture2D(rumore, b + luce * .02).r * .62 + texture2D(rumore, b * 2.7 + .17 + luce * .035).b * .28 + .05;
    float d = smoothstep(.45, .66, n), rilievo = clamp((n - n2) * 5. + .5, 0., 1.);
    vec3 ombra = mix(${lin('#8f9bab')}, ${lin('#b9b1b6')}, caldo), chiaro = mix(${lin('#d6d5dc')}, ${lin('#fbe9d6')}, caldo);
    c = mix(c, mix(ombra, chiaro, rilievo * .75 + .25 * (1. - d)), d * .8);
    c = mix(ariaGiorno(vec3(v.x, 0., v.z)), c, smoothstep(.0, .085, h));            // verso l'orizzonte le nubi si perdono nella foschia
    float vicino = max(dot(v, sole), 0.); c += ${lin('#ffcf9a')} * (pow(vicino, 24.) * .35 + pow(vicino, 5.) * .06); return c;
  }
  vec3 cielo(vec3 v) { vec3 c = vec3(0.); if (notte < 1.) c = cieloGiorno(v); if (notte > 0.) c = sera(c, cieloNotte(v)) + tramonto(v); return c; }`;

// ------------------------------------------------ terreno, ombre morbide e colori, comuni a terra ed erba
const TERRA = `
  float quota(vec2 p) { float r = length(p), g = smoothstep(9., 140., r); return g * (1.5 * sin(p.x * .021 + 1.3) * cos(p.y * .017 - .4) + 1.1 * sin(p.x * .009 - p.y * .013 + .8) + .35 * sin(p.x * .051 + p.y * .043)) + .05 * g; }
  float cassa(vec2 p, vec2 c, vec2 m) { vec2 q = abs(p - c) - m; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
  float strumento(vec2 p) { return min(cassa(p, vec2(0., -.13), vec2(.75, .18)), cassa(p, vec2(0., .62), vec2(.25, .14))); }        // distanza da pianoforte e sgabello
  float copre(vec3 p, vec3 c, vec3 m, float sfuma) {                          // ombra di una scatola, con il bordo sfumato come sotto un cielo velato
    vec3 o = p - c, g = 1. / sole, n = g * o, k = abs(g) * m, a = -n - k, b = -n + k; float vicino = max(max(a.x, a.y), a.z), lontano = min(min(b.x, b.y), b.z); if (lontano < 0.) return 1.;
    float t = clamp(-dot(o, sole), 0., 12.); vec3 q = abs(o + sole * t) - m; float d = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); return smoothstep(-sfuma * (.12 + t * .2), sfuma * (.12 + t * .2), d);
  }
  float luceIn(vec3 p) {
    float s = min(copre(p, vec3(0., .62, -.15), vec3(.75, .58, .16), 1.), copre(p, vec3(0., .44, .59), vec3(.26, .06, .16), 1.));
    return mix(.5, 1., s) * mix(.3, 1., smoothstep(-.2, .42, strumento(p.xz) + p.y * .6));
  }
  const vec3 PAGLIA = ${lin('#c4a86c')}, VERDE = ${lin('#5f7433')}, FONDO = ${lin('#1d2410')}, OLIVA = ${lin('#80803f')}, FREDDO = ${lin('#4f6a48')};
  float arido(vec4 a, vec4 l, float dist) { return a.r * .62 + l.g * .38 + smoothstep(12., 90., dist) * .09; }                                          // dove l'erba e' secca: chiazze larghe, di piu' lontano
`;
// il prato che si ritira nel bianco: quanto ne resta in un punto, da 0 a 1. Il bordo segue le chiazze dell'erba
const RITIRO = `${LIMBO} uniform float raggio, velato;
  float resta(vec2 p) { if (raggio > 9e4) return 1.; float d = (length(p - vec2(0., .1)) + .3) * (.72 + .56 * textureLod(rumore, p * .043, 0.).r) ; return 1. - smoothstep(raggio * .62, raggio, d); }`;
const FOSCHIA = `c = dinotte(c); c = mix(c, foschia, 1. - exp(-dist / 330.));`;

// lo stesso prato e lo stesso cielo, visti lungo un raggio che parte dal pianoforte: servono alla lacca nera (lacca.js)
export const INTORNO = `${COMUNI} ${CIELO} ${TERRA}
  vec3 erbaRiflessa(vec3 p, vec3 r) {
    float t = min(max(p.y - .12, .02) / max(-r.y, 1e-4), 400.); vec3 q = p + r * t; float giro = atan(r.x, r.z); vec4 a = texture2D(rumore, q.xz * .021), l = texture2D(rumore, q.xz * .0043);
    float fili = texture2D(rumore, vec2(giro * 3.1, r.y * 2.4 + .3)).b * .5 + texture2D(rumore, vec2(giro * 9., r.y * 6.)).b * .5;                      // ciuffi sfocati: strisce lunghe e fitte sembrerebbero venature del legno
    vec3 c = mix(mix(VERDE, OLIVA, .5), PAGLIA, smoothstep(.45, .62, arido(a, l, t))) * .73 * mix(.68, 1.32, smoothstep(.36, .64, fili)) * luceIn(vec3(q.x, 0., q.z)); c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .62) * (.38 + .42 * exp(r.y * 7.));      // nel nero i colori si spengono; piu' chiaro verso l'orizzonte, dove si guarda l'erba di taglio
   
    vec3 foschia = aria(vec3(r.x, 0., r.z)); ${FOSCHIA.replace('dist /', 't /')} return c;
  }
  vec3 intorno(vec3 p, vec3 r) { float bordo = .012 + .018 * (texture2D(rumore, vec2(atan(r.x, r.z) * 9., .37)).b - .5); return mix(erbaRiflessa(p, r), cielo(r), smoothstep(bordo - .006, bordo + .006, r.y)); }`;

export function creaPrato({ renderer, telefono, camere }) {
  const insieme = new THREE.Group(), nubi = rumore(renderer, telefono ? 512 : 1024), leggi = lettore(renderer, nubi); insieme.name = 'prato';
  const u = { rumore: { value: nubi.texture }, tempo: { value: 0 }, vento: { value: 1 }, sole: { value: versoSole }, pixel: { value: .001 }, bianco: { value: 1.7 }, raggio: { value: 1e5 }, velato: { value: 0 }, notte: { value: 0 } };
  const volta = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; ${COMUNI} ${CIELO} ${RITIRO} void main() { vec3 v = normalize(d); float giu = mix(.62, -.16, velato), k = smoothstep(giu - .12, giu + .12, v.y + .16 * (texture2D(rumore, v.xz / (abs(v.y) + .3) * .09).r - .5)) * step(.0001, velato);
      gl_FragColor = vec4(k > .999 ? limboFondo(v) : mix(cielo(v), limboFondo(v), k), 1.); }` })); volta.renderOrder = 5;     /* dopo l'erba: si calcola solo dove si vede */  insieme.add(volta);

  // terra: anelli sempre piu' larghi fino all'orizzonte
  const anelli = telefono ? 70 : 110, spicchi = telefono ? 120 : 200, pos = [], ind = [];
  for (let i = 0; i <= anelli; i++) { const r = i ? .4 * (480 / .4) ** ((i - 1) / (anelli - 1)) : 0; for (let j = 0; j < spicchi; j++) { const a = j / spicchi * Math.PI * 2; pos.push(r * Math.cos(a), 0, r * Math.sin(a)); } }
  for (let i = 0; i < anelli; i++) for (let j = 0; j < spicchi; j++) { const a = i * spicchi + j, b = i * spicchi + (j + 1) % spicchi; ind.push(a, b, a + spicchi, b, b + spicchi, a + spicchi); }
  const gt = new THREE.BufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gt.setIndex(ind);
  const terra = new THREE.Mesh(gt, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `${COMUNI} ${TERRA} varying vec3 w; void main() { w = position; w.y = quota(w.xz); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec3 w; ${COMUNI} ${CIELO} ${TERRA} ${RITIRO} void main() {
      float resto = resta(w.xz); vec3 vuoto = limbo(vec3(w.x, 0., w.z), normalize(w - cameraPosition)); if (resto < .002) { gl_FragColor = vec4(vuoto, 1.); return; }
      float dist = distance(w, cameraPosition); vec4 a = texture2D(rumore, w.xz * .021), b = texture2D(rumore, w.xz * .11), e = texture2D(rumore, w.xz * 1.3), l = texture2D(rumore, w.xz * .0043);
      float secco = smoothstep(.49, .64, arido(a, l, dist));
      vec3 pieno = mix(mix(VERDE, OLIVA, b.r), PAGLIA, secco) * (.42 + .62 * b.b) * (.8 + .4 * e.b), c = mix(FONDO * (.55 + .7 * e.a), pieno, smoothstep(3., 20., dist) * .8 + .2 * smoothstep(15., 40., dist)) * luceIn(w);
      vec3 foschia = aria(vec3(w.x - cameraPosition.x, 0., w.z - cameraPosition.z)); ${FOSCHIA} gl_FragColor = vec4(mix(vuoto, c, resto), 1.); }` })); terra.frustumCulled = false; insieme.add(terra);

  const erba = [];
  // ampio: verso dove e quanto largo si semina; col telefono dritto si vede una fetta stretta, e i fili vanno tutti li'
  function semina(camere) { for (const m of erba.splice(0)) { insieme.remove(m); m.geometry.dispose(); m.material.dispose(); } const comune = { ampio: innerWidth < innerHeight ? [.5, 1.15] : [.42, 1.95], renderer, u, telefono, camere, leggi, vento: VENTO, parti: { COMUNI, ARIA, TERRA, FOSCHIA, RITIRO, VERSO_NOTTE } }; erba.push(...creaErba(comune), creaCiuffi(comune)); insieme.add(...erba); }
  semina(camere);
  // quanto soffia adesso davanti al pianoforte, da 0 a 1: la stessa folata che piega l'erba (per il suono)
  const folata = (x = 0, z = 1) => { const f = [0, 1].map(i => [x, z][i] * .045 - VENTO[i] * u.tempo.value * .085), t = Math.min(1, Math.max(0, (leggi(f[0], f[1], 0) - .36) / .36)); return t * t * (3 - 2 * t); };

  // quello che si riflette nel nero lucido: lo stesso cielo sopra, il prato sfumato sotto
  function riflessi() {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), m = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: volta.material.vertexShader,
      fragmentShader: `varying vec3 d; ${COMUNI} ${CIELO} void main() { vec3 v = normalize(d), prato = mix(${lin('#23240f')}, ${lin('#6f6439')}, smoothstep(-.35, -.02, v.y)); gl_FragColor = vec4(mix(dinotte(prato), cielo(v), smoothstep(-.012, .004, v.y)), 1.); }` }));
    s.add(m); const t = pm.fromScene(s, .003, .1, 100).texture; pm.dispose(); return t;
  }
  return { insieme, erba, semina, folata, uniformi: u, riflessi };
}
