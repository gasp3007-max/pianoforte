// Il passaggio da un luogo all'altro. Il pianoforte non si muove: il prato si ritira fino a lasciarlo solo in uno spazio bianco, poi attorno si costruisce la sala. Tornando si percorre la stessa strada al contrario.
// Qui ci sono i tempi (secondi dal clic), il bianco, e i riflessi nel nero lucido che passano piano da un luogo all'altro.
import * as THREE from 'three';

const stringi = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a))), dolce = x => x * x * (3 - 2 * x);
export const SCAMBIO = 2.75, INGRESSO = 6.65, TUTTO = 7.8, RITORNO = 2.4, FARI = [6.35, 6.68];     // quando il prato lascia il posto alla sala (tutto e' bianco); quando arrivano gli spartiti; quanto dura; quanto piu' svelto si torna; quando scattano i due fari
// quanto in fretta scorre il passaggio: poco piu' di tre secondi per ogni luogo. In sala rallenta alla fine, per lasciare un respiro tra i due fari
export const svelto = (dove, p) => dove === 'limbo' ? 1.35 : dove !== 'sala' ? 2 : p < 6.2 ? 2.5 : 1.5;
export function tempi(p) {
  return {
    cielo: dolce(stringi(0, 1.15, p)),                                        // il bianco scende dal cielo fino all'orizzonte...
    raggio: p <= .7 ? 1e5 : 260 * (.08 / 260) ** (1 - (1 - stringi(.7, 2.65, p)) ** 1.35),       // ...e da li' corre sull'erba verso il pianoforte: metri di prato rimasti
    pianoforte: p <= 1 ? null : 2.78 * (1 - stringi(1, 3.4, p)),        // a che punto dell'apertura e' il pianoforte: si richiude mentre resta solo. null: non lo tocca
    bianco: dolce(stringi(.3, 2, p)),                                         // la luce diventa quella bianca del limbo
    palco: stringi(3.2, 4.8, p), muri: stringi(3.6, 5.4, p), tende: stringi(4.1, 5.5, p), poltrone: stringi(4, 6, p),
    sala: dolce(stringi(5.35, 6.25, p)),                                      // il bianco si abbassa: resta la penombra delle lampade...
    fari: FARI.reduce((a, q) => a + (p > q ? .5 * (1 - Math.exp((q - p) / .07)) : 0), 0),      // ...e poi scattano i fari, uno alla volta
  };
}

export const LIMBO = `
  uniform float bianco;                                                       // quanto e' luminoso, gia' corretto per l'esposizione
  float lcassa(vec2 p, vec2 c, vec2 m) { vec2 q = abs(p - c) - m; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
  vec3 limboFondo(vec3 v) { return mix(vec3(.6, .6, .605), vec3(1., .995, .985), smoothstep(-.42, .12, v.y)) * bianco; }
  vec3 limbo(vec3 p, vec3 v) {                                                // il pavimento bianco, con l'ombra morbida di pianoforte e sgabello
    float a = max(lcassa(p.xz, vec2(0., -.13), vec2(.73, .17)), 0.), b = max(lcassa(p.xz, vec2(0., .6), vec2(.24, .13)), 0.);
    float o = (1. - .62 * exp(-a / .1)) * (1. - .5 * exp(-a / .62)) * (1. - .45 * exp(-b / .08)) * (1. - .36 * exp(-b / .4)); return limboFondo(v) * mix(vec3(1.), vec3(o, o, o * 1.01), step(-.2, p.y) * step(p.y, .2));
  }`;

// i riflessi del limbo: uno studio bianco, un po' piu' scuro in basso e dietro, cosi' i bordi del nero lucido si leggono
export function riflessiBianchi(renderer) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 d; void main() { vec3 v = normalize(d); float c = mix(.5, 1., smoothstep(-.5, .1, v.y)) * mix(.5, 1.15, smoothstep(-.6, .7, dot(v, normalize(vec3(-.8, .35, .5))))); gl_FragColor = vec4(vec3(1., .995, .985) * c, 1.); }' })));
  const rt = pm.fromScene(s, .03, .1, 100); pm.dispose(); return rt;
}

// una terza immagine dei riflessi, via di mezzo tra due: si ricalcola solo durante il passaggio
export function creaMiscela(renderer) {
  const rt = riflessiBianchi(renderer), lato = rt.width, livelli = Math.max(1, rt.texture.mipmaps.length), u = { a: { value: null }, b: { value: null }, k: { value: 0 }, faccia: { value: 0 }, livello: { value: 0 } }, cam = new THREE.OrthographicCamera();
  const quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 q; uniform samplerCube a, b; uniform float k, livello; uniform int faccia; void main() {
      vec3 d = faccia == 0 ? vec3(1., -q.y, -q.x) : faccia == 1 ? vec3(-1., -q.y, q.x) : faccia == 2 ? vec3(q.x, 1., q.y) : faccia == 3 ? vec3(q.x, -1., -q.y) : faccia == 4 ? vec3(q.x, -q.y, 1.) : vec3(-q.x, -q.y, -1.);
      gl_FragColor = vec4(mix(textureLod(a, d, livello).rgb, textureLod(b, d, livello).rgb, k), 1.); }` })); quadro.frustumCulled = false;
  return function (a, b, k) {
    if (k <= 0) return a; if (k >= 1) return b; u.a.value = a; u.b.value = b; u.k.value = k; const era = renderer.getRenderTarget();
    for (let l = 0; l < livelli; l++) for (let f = 0; f < 6; f++) { const n = lato >> l; rt.viewport.set(0, 0, n, n); rt.scissor.set(0, 0, n, n); u.faccia.value = f; u.livello.value = l; renderer.setRenderTarget(rt, f, l); renderer.render(quadro, cam); }
    renderer.setRenderTarget(era); return rt.texture;
  };
}
