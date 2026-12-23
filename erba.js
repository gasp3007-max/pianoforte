// L'erba, un filo per volta. Dove cresce, quanto e' alta e di che colore si decide una volta sola all'inizio;
// a ogni fotogramma la scheda grafica deve soltanto piegarla col vento.
// Tre gruppi: vicino al pianoforte (fitta, a cespi, con la piega della foglia), a media distanza, lontano (fili semplici).
import * as THREE from 'three';

const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const misto = (a, b, t) => a + (b - a) * t;
const cassa = (x, z, cx, cz, mx, mz) => { const a = Math.abs(x - cx) - mx, b = Math.abs(z - cz) - mz; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };
const quota = (x, z) => { const r = Math.hypot(x, z), g = liscio(9, 140, r); return g * (1.5 * Math.sin(x * .021 + 1.3) * Math.cos(z * .017 - .4) + 1.1 * Math.sin(x * .009 - z * .013 + .8) + .35 * Math.sin(x * .051 + z * .043)) + .05 * g; };   // come in prato.js

const PAGLIA = '#c4a86c', VERDE = '#5f7433', OLIVA = '#80803f', FREDDO = '#4f6a48', TENERO = '#7d8f3c';
const colore = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// legge il rumore del prato anche da qui: serve per decidere i fili e per il suono del vento
export function lettore(renderer, rt) {
  const n = rt.width, d = new Uint8Array(n * n * 4); renderer.readRenderTargetPixels(rt, 0, 0, n, n, d);
  return (u, v, c) => {
    const x = (u - Math.floor(u)) * n - .5, y = (v - Math.floor(v)) * n - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = (i, j) => d[(((j + n) % n) * n + (i + n) % n) * 4 + c];
    return misto(misto(p(i, j), p(i + 1, j), a), misto(p(i, j + 1), p(i + 1, j + 1), a), b) / 255;
  };
}

export function creaErba({ ampio, u, telefono, camere, leggi, vento, parti: { COMUNI, ARIA, TERRA, FOSCHIA, RITIRO } }) {
  const [verde, oliva, freddo, tenero, paglia] = [VERDE, OLIVA, FREDDO, TENERO, PAGLIA].map(colore);
  let seme = 7; const caso = () => { seme = seme * 1664525 + 1013904223 >>> 0; return seme / 4294967296; };
  const [occhio, dopo] = camere;

  // ------------------------------------------------ un filo: dove, quanto alto, che colore
  function filo(lista, x, z, verso, denso) {
    const s2 = caso(), s3 = caso(), s4 = caso(), a = c => leggi(x * .021, z * .021, c), m = c => leggi(x * .11, z * .11, c), mr = m(0), mb = m(2);
    const lontano = Math.min(cassa(x, z, 0, -.13, .75, .18), cassa(x, z, 0, .62, .25, .14)), sotto = cassa(x, z, 0, -.16, .74, .15); if (sotto < -.05) return;      // sotto la cassa non cresce niente
    const libero = liscio(.5, 2.7, lontano + (mb - .5) * 1.6), spiga = s3 > (denso ? .985 : .9) && lontano > .7 ? 1 : 0;
    const q = (cx, cz, l) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / l), alto = q(-3.5, .1, .8) + .7 * q(-2.7, 1.5, .35);                                        // il ciuffo alto a sinistra, come nell'immagine
    const ciuffo = Math.max(liscio(.44, .64, mr * .7 + a(1) * .3), Math.min(alto * 1.3, 1));
    let h = misto((.045 + .1 * s2 * s2 + .02 * s4) * (.6 + .9 * mr), (.1 + .3 * ciuffo) * (.45 + .8 * s2), libero) * (1 + .6 * spiga * libero) * (1 + .45 * alto);
    h *= misto(.5, 1, liscio(1.6, 4.6, Math.hypot(x - occhio[0], z - occhio[2]))) * misto(.35, 1, liscio(-.03, .1, sotto));                                         // bassa davanti a chi guarda e contro la cassa
    const dist = Math.hypot(x - occhio[0], z - occhio[2]), secco = liscio(.49, .64, a(0) * .62 + leggi(x * .0043, z * .0043, 1) * .38 + liscio(12, 90, dist) * .09 + (s2 - .5) * .22 + spiga * .4 + ciuffo * .05 + alto * .1 + (denso ? s3 < .07 ? .2 : -.035 : 0));
    const f = liscio(.5, .7, mb), o = s4 * s4, giovane = denso && s3 > .8 ? .55 : 0, luce = (.62 + .6 * caso()) * (.72 + .5 * mr), c = [0, 1, 2].map(i => misto(misto(misto(verde[i], freddo[i], f), oliva[i], o), tenero[i], giovane) * luce);
    lista.dove.push(x, quota(x, z), z, h); lista.verso.push(verso); lista.tinta.push(...c.map(v => Math.min(255, v * 255)), secco * 255); lista.modo.push(ciuffo * 255, spiga * 255, s2 * 255, s4 * 255);
  }
  // un cespo: i fili partono vicini e si aprono verso l'esterno
  function cespo(lista, x, z, quanti, largo, denso) {
    for (let i = 0; i < quanti; i++) { const g = caso(), r = largo * Math.sqrt(caso()); filo(lista, x + Math.cos(g * 6.28318) * r, z + Math.sin(g * 6.28318) * r, (g + (caso() - .5) * .3 + 1) % 1, denso); }
  }
  const nuova = () => ({ dove: [], verso: [], tinta: [], modo: [] }), vicini = nuova(), medi = nuova(), lontani = nuova();
  const larghi = telefono ? 64000 : 100000, fitti = telefono ? 26000 : 95000;
  for (let i = 0; i < larghi;) {                                              // il prato intero: si dirada piano verso l'orizzonte; piu' largo a sinistra, dove sta lo spazio vuoto
    const c = camere[i % 2], verso = Math.atan2(-c[0], -c[2]), r = 2.2 * Math.sqrt((1 + (110 / 2.2) ** 2) ** (caso() ** 1.1) - 1), a = verso + (caso() - ampio[0]) * Math.min(6.28, ampio[1] + 6 / (r * r)), x = c[0] + Math.sin(a) * r, z = c[2] + Math.cos(a) * r;
    if (r > 13) { if (i % 2 && r < 38) filo(lontani, x, z, caso(), false); i++; } else { const n = 1 + Math.floor(caso() * 6); cespo(medi, x, z, n, .05, false); i += n; }
  }
  for (let i = 0; i < fitti;) {                                               // attorno al pianoforte, dove poi ci si avvicina
    const verso = Math.atan2(-dopo[0], -dopo[2]), r = 1.7 + 6.3 * caso() ** 1.35, a = verso + .17 + (caso() - .5) * 1.3 + (caso() + caso() - 1) * .35, n = 8 + Math.floor(caso() * 12);
    cespo(vicini, dopo[0] + Math.sin(a) * r, dopo[2] + Math.cos(a) * r, n, .02 + .05 * caso(), true); i += n;
  }

  // ------------------------------------------------ come si disegna
  const VERTICI = `attribute vec4 dove, tinta, modo; attribute float verso; uniform float vento, pixel; varying vec3 colore; varying float lato; ${COMUNI} ${ARIA} ${TERRA} ${RITIRO}
    void main() {
      float resto = resta(dove.xz); if (resto < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }                                    // qui e' gia' tutto bianco
      float t = position.y, h = dove.w * smoothstep(0., .8, resto), ciuffo = modo.x, spiga = modo.y, s2 = modo.z, s4 = modo.w, g = verso * 6.28318; vec3 b = dove.xyz, via = b - cameraPosition; float dist = length(via);
      vec2 vv = vec2(${vento.map(v => v.toFixed(3))}), corre = b.xz * .045 - vv * tempo * .085;
      float raffica = smoothstep(.36, .72, textureLod(rumore, corre, 0.).r), fremito = sin(tempo * (2.6 + 2.4 * s2) + verso * 40. + dot(b.xz, vv) * 1.7);
      vec2 piega = vec2(cos(g), sin(g)) * (.2 + .55 * s4) + vv * (.2 + .16 * ciuffo + vento * (raffica * .62 + fremito * (.03 + .07 * raffica)));
      float lp = length(piega), curva = pow(t, 1.7); vec3 p = b + vec3(piega.x, 0., piega.y) * h * curva; p.y += h * t * (1. - .36 * min(lp, 1.4) * t);
      vec3 destra = normalize(cross(via, vec3(0., 1., 0.))), suo = vec3(sin(g), 0., -cos(g)); suo *= sign(dot(suo, destra) + 1e-4);
      float forma = mix(1. - .8 * t * t, .42 + 1.5 * smoothstep(.72, .84, t) * (1. - smoothstep(.93, 1., t)), spiga), largo = max((.0011 + .0016 * s4 + .0016 * step(.9, s4)) * forma, dist * pixel * .62 * mix(1., forma, .5));
      p += normalize(mix(suo, destra, .6)) * position.x * largo * (1. - step(.999, t)); lato = position.x;
      vec3 punta = mix(tinta.rgb, PAGLIA * (.55 + .5 * s2), tinta.a * (.35 + .65 * smoothstep(.1, .8, t))), radice = mix(FONDO, punta, .06 + .5 * smoothstep(8., 45., dist));
      float contro = max(0., dot(normalize(via), sole) * .5 + .5);            // la luce che attraversa la foglia quando il sole e' davanti
      vec3 c = mix(radice, punta, smoothstep(-.05, .95, t)); c *= (.8 + .34 * raffica * t * vento) * (.84 + .36 * t * contro) * luceIn(p);
      vec3 foschia = aria(vec3(via.x, 0., via.z)); ${FOSCHIA} colore = mix(limbo(vec3(b.x, 0., b.z), normalize(via)), c, smoothstep(.0, .55, resto)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`;
  function disegna(lista, nodi, foglia) {
    const punti = [], tri = []; for (let i = 0; i < nodi; i++) punti.push(-1, i / nodi, 0, 1, i / nodi, 0); punti.push(0, 1, 0);
    for (let i = 0; i < nodi - 1; i++) tri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tri.push(nodi * 2 - 2, nodi * 2 - 1, nodi * 2);
    const g = new THREE.InstancedBufferGeometry(), A = THREE.InstancedBufferAttribute; g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(punti, 3)); g.instanceCount = lista.verso.length;
    g.setAttribute('dove', new A(new Float32Array(lista.dove), 4)); g.setAttribute('verso', new A(new Float32Array(lista.verso), 1)); g.setAttribute('tinta', new A(new Uint8Array(lista.tinta), 4, true)); g.setAttribute('modo', new A(new Uint8Array(lista.modo), 4, true));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: VERTICI,
      fragmentShader: `varying vec3 colore; varying float lato; void main() { gl_FragColor = vec4(colore${foglia ? ' * (.8 + .42 * smoothstep(-.25, .25, lato) - .16 * smoothstep(.5, 1., lato))' : ''}, 1.); }` }));      // foglia: piegata a meta', un lato prende piu' luce
    m.frustumCulled = false; return m;
  }
  return [disegna(vicini, 3, true), disegna(medi, telefono ? 2 : 3, true), disegna(lontani, 2, false)];
}
