// L'erba lontana. Disegnare ogni filo fino all'orizzonte sarebbe troppo: qui si disegna una volta sola una striscia di fili fitti
// (un'immagine fatta da noi all'avvio, non una fotografia) e la si ripete su migliaia di strisce in piedi, una dietro l'altra.
// Colore, altezza e vento sono gli stessi dei fili veri, cosi' il passaggio non si nota.
import * as THREE from 'three';

const LUNGA = 2.4;                                                            // metri di prato in una striscia

function striscia(renderer, telefono, caso) {
  const lato = telefono ? 1024 : 2048, rt = new THREE.WebGLRenderTarget(lato, lato / 8, { samples: 4, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: 8 });
  const fili = 2300, nodi = 5, pos = [], tinta = [], ind = [];
  for (let i = 0; i < fili; i++) {
    const davanti = i / fili, alto = (.98 - .5 * davanti) * (.62 + .38 * caso()), x0 = caso(), piega = (caso() - .42) * .11, largo = (.0011 + .0011 * caso()) / LUNGA * (1 + .5 * davanti), luce = (.5 + .5 * davanti) * (.62 + .5 * caso()), secco = caso(), tipo = caso();
    for (const giro of [-1, 0, 1]) {                                          // i fili che escono da un lato rientrano dall'altro: la striscia si ripete senza tagli
      if (giro && x0 + giro > -.12 === false && giro < 0 || giro > 0 && x0 + giro > 1.12) continue;
      const k = pos.length / 3; for (let n = 0; n <= nodi; n++) { const t = n / nodi, x = x0 + giro + piega * t ** 1.8, y = alto * t * (1 - .12 * Math.abs(piega) * 9 * t), l = largo * (1 - .85 * t * t); for (const s of [-1, 1]) { pos.push(x + s * l, y, 0); tinta.push(luce * (.3 + .7 * t) * (s > 0 ? 1.1 : .86), secco, tipo); } if (n < nodi) { const a = k + n * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tinta', new THREE.Float32BufferAttribute(tinta, 3)); g.setIndex(ind);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 tinta; varying vec3 c; void main() { c = tinta; gl_Position = vec4(position.x * 2. - 1., position.y * 2. - 1., 0., 1.); }', fragmentShader: 'varying vec3 c; void main() { gl_FragColor = vec4(c, 1.); }' })); m.frustumCulled = false;
  const prima = renderer.getClearColor(new THREE.Color()), era = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(m, new THREE.Camera()); renderer.setRenderTarget(null); renderer.setClearColor(prima, era);
  g.dispose(); m.material.dispose(); return rt.texture;
}

let foto = null;                                                              // la striscia si disegna una volta sola, anche se il telefono si gira
export function creaCiuffi({ ampio, renderer, u, telefono, camere, vento, parti: { COMUNI, ARIA, TERRA, RITIRO, VERSO_NOTTE } }) {
  let seme = 11; const caso = () => { seme = seme * 1664525 + 1013904223 >>> 0; return seme / 4294967296; };
  foto ??= striscia(renderer, telefono, caso);
  const [occhio, dopo] = camere, verso = Math.atan2(-occhio[0], -occhio[2]), quanti = telefono ? 5500 : 9000, lista = [];
  while (lista.length < quanti) {                                             // sempre piu' larghe e distanziate verso l'orizzonte, quanto basta a coprirsi una con l'altra
    const r = 5.5 * (170 / 5.5) ** caso(), a = verso + (caso() - ampio[0]) * (ampio[1] + .15), x = occhio[0] + Math.sin(a) * r, z = occhio[2] + Math.cos(a) * r, d = Math.hypot(x - dopo[0], z - dopo[2]);
    const nasce = Math.min((r - 5.5) / 5, (d - 4) / 4, (Math.hypot(x, z - .2) - 2) / 3.2); if (nasce < .06 + .5 * caso() ** 2) continue;      // vicino restano i fili veri: le strisce cominciano rade, basse e scure, e crescono piano
    lista.push({ r, posto: [x, z, Math.min(9, Math.max(.7, r * .075)), a + (caso() - .5) * .9], sorte: [caso(), caso(), (caso() < .5 ? -1 : 1) * Math.min(1, nasce), caso()] });
  }
  lista.sort((a, b) => a.r - b.r);                                            // prima le vicine: quelle dietro, coperte, non costano
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 1, 6, 2); base.translate(0, .5, 0); g.index = base.index; g.setAttribute('position', base.attributes.position); g.instanceCount = quanti;
  g.setAttribute('posto', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap(e => e.posto)), 4)); g.setAttribute('sorte', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap(e => e.sorte)), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...u, fili: { value: foto } },
    vertexShader: `attribute vec4 posto, sorte; uniform float vento; varying vec2 q; varying vec3 verde, velo; varying float secco, luce, foschiaQui; ${COMUNI} ${ARIA} ${TERRA} ${RITIRO}
      void main() {
        float resto = resta(posto.xy); if (resto < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float t = position.y; vec2 asse = vec2(cos(posto.w), -sin(posto.w)); vec3 w = vec3(posto.x + asse.x * position.x * posto.z * .5, 0., posto.y + asse.y * position.x * posto.z * .5); vec3 via = w - cameraPosition; float dist = length(via.xz);
        vec4 a = textureLod(rumore, w.xz * .021, 0.), b = textureLod(rumore, w.xz * .11, 0.), l = textureLod(rumore, w.xz * .0043, 0.); float ciuffo = smoothstep(.44, .64, b.r * .7 + a.g * .3), h = (.14 + .3 * ciuffo) * (.8 + .4 * sorte.y) * mix(.3, 1., abs(sorte.z)) * smoothstep(0., .8, resto);
        vec2 vv = vec2(${vento.map(v => v.toFixed(3))}); float raffica = smoothstep(.36, .72, textureLod(rumore, w.xz * .045 - vv * tempo * .085, 0.).r);
        w.y = quota(w.xz) + h * t - .02; w.xz += vv * h * t * t * (.15 + vento * (raffica * .55 + .05 * sin(tempo * 3. + sorte.x * 40.)));
        q = vec2(sorte.x + sign(sorte.z) * position.x * posto.z * .5 / ${LUNGA}, t);
        secco = smoothstep(.49, .64, arido(a, l, dist) + ciuffo * .05); verde = mix(mix(VERDE, FREDDO, smoothstep(.5, .7, b.b)), OLIVA, .3 * sorte.w + .1) * (.72 + .5 * b.r);
        luce = (.8 + .34 * raffica * t * vento) * (.84 + .36 * t * max(0., dot(normalize(via), sole) * .5 + .5)) * luceIn(w) * mix(.55, 1., abs(sorte.z)); velo = aria(vec3(via.x, 0., via.z)); foschiaQui = 1. - exp(-dist / 330.);
        float pieno = smoothstep(0., .55, resto); velo = mix(limbo(vec3(w.x, 0., w.z), normalize(via)), velo, pieno); foschiaQui = mix(1., foschiaQui, pieno);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `uniform sampler2D fili; varying vec2 q; varying vec3 verde, velo; varying float secco, luce, foschiaQui; ${VERSO_NOTTE} ${TERRA.match(/const vec3 PAGLIA[^;]*;/)[0]}
      void main() {
        vec4 f = texture2D(fili, q); vec2 s = vec2(textureSize(fili, 0)), dx = dFdx(q) * s, dy = dFdy(q) * s; float rimpicciolita = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
        float a = f.a * (1. + rimpicciolita * .28); a = clamp((a - .5) / max(fwidth(a), .001) + .5, 0., 1.); if (a < .02) discard;      // da lontano i fili sottili sparirebbero: si tengono pieni
        vec3 k = f.rgb / max(f.a, .01), punta = mix(verde, PAGLIA * (.55 + .5 * k.b), clamp(secco + (k.g - .5) * .55, 0., 1.) * (.35 + .65 * smoothstep(.1, .8, q.y)));
        vec3 c = mix(FONDO, punta, clamp(k.r * 1.7 - .06, .04, 1.4)) * luce; gl_FragColor = vec4(mix(dinotte(c), velo, foschiaQui), a);
      }` }));
  m.frustumCulled = false; m.name = 'ciuffi'; return m;
}
