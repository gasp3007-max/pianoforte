// La notte dei Pensieri: le stelle sopra il prato. Quelle comuni sono sparse a caso; quelle calde, un po' piu' grandi, sono i pensieri di Giulio, una per ogni file (vedi pensieri/_leggimi.txt).
// Il cielo buio, la Via Lattea e l'erba di notte stanno in prato.js.
import * as THREE from 'three';
import { CAMPO, sottoLeStelle } from './movimento.js';
import { VIA, versoCielo } from './prato.js';
import { caso, stringi, sfuma } from './oggetti.js';

const LONTANO = 420;
const VERTICI = `attribute vec4 tinta; attribute vec3 modo; uniform float punti, tempo, notte, piano; varying vec4 c;
  void main() { vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + position * ${LONTANO}., 1.); gl_Position = p; float su = normalize(position).y;
    float nasce = smoothstep(modo.z, modo.z + .12, notte), trema = 1. - .32 * modo.y * (.5 + .5 * sin(tempo * (1.3 + 2.6 * fract(modo.z * 71.)) + modo.z * 400.)) * (1. - .7 * smoothstep(.0, .5, su));       // vicino all'orizzonte tremano di piu'
    gl_PointSize = modo.x * punti; c = vec4(tinta.rgb, tinta.a * nasce * trema * smoothstep(-.005, .13, su) * piano); }`;

export function creaNotte({ cam, telefono, pensieri, poco }) {
  const insieme = new THREE.Group(), u = { punti: { value: 1 }, tempo: { value: 0 }, notte: { value: 0 }, piano: { value: 1 } }; insieme.visible = false; insieme.name = 'notte';

  // ------------------------------------------------ le stelle di tutti: molte appena visibili, poche brillanti; piu' fitte lungo la Via Lattea
  const r = caso(2026), pos = [], tinta = [], modo = [], v = new THREE.Vector3(), e = new THREE.Vector3().crossVectors(VIA, new THREE.Vector3(0, 1, 0)).normalize(), n = new THREE.Vector3().crossVectors(e, VIA);
  const CALDE = [[.72, .82, 1], [.86, .92, 1], [1, .97, .92], [1, .86, .7]];
  const quante = telefono ? 11000 : 17000; for (let i = 0; i < quante; i++) {
    const fascia = i > quante * .34; if (fascia) { const a = r() * Math.PI * 2, d = (r() + r() + r() - 1.5) * .24; v.copy(e).multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a)).addScaledVector(VIA, d).normalize(); if (v.y < 0) continue; } else v.copy(versoCielo((r() - .5) * 170, Math.asin(r() * .85) * 180 / Math.PI));
    const f = r() ** (fascia ? 22 : 7.5), c = CALDE[Math.floor(r() * 4)]; pos.push(v.x, v.y, v.z); tinta.push(...c, (fascia ? .05 : .13) + .15 * r() + 1.5 * f); modo.push((fascia ? 1.15 : 1.4) + .4 * r() + 2.4 * f, .4 + .6 * r(), .52 + .36 * (1 - f) * r());
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tinta', new THREE.Float32BufferAttribute(tinta, 4)); g.setAttribute('modo', new THREE.Float32BufferAttribute(modo, 3));
  const stelle = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: VERTICI, fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c.rgb * c.a * (1. - smoothstep(.35, 1., d)), 1.); }' })); stelle.frustumCulled = false; stelle.renderOrder = 7; insieme.add(stelle);

  // ------------------------------------------------ i pensieri: il posto dipende solo da quelli venuti prima, cosi' aggiungerne uno non sposta gli altri
  const N = Math.max(1, pensieri.length), gp = new THREE.BufferGeometry(), dove = new THREE.BufferAttribute(new Float32Array(N * 3), 3), stato = new THREE.BufferAttribute(new Float32Array(N * 3), 3); gp.setAttribute('position', dove); gp.setAttribute('stato', stato); gp.setDrawRange(0, pensieri.length);
  const punti = pensieri.map((p, i) => ({ pensiero: p, i, verso: new THREE.Vector3(), forza: 1, grande: 1 }));
  const calde = new THREE.Points(gp, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec3 stato; uniform float punti; varying float f; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * ${LONTANO}., 1.); gl_PointSize = 74. * stato.y * punti; f = stato.x; }`,
    fragmentShader: `varying float f; void main() { float d = length(gl_PointCoord - .5) * 2.; float cuore = exp(-pow(d / .06, 2.)), alone = exp(-d * 9.) * .42 + exp(-d * 3.6) * .09; gl_FragColor = vec4((vec3(1., .95, .84) * cuore * 1.9 + vec3(1., .72, .36) * alone) * f * (1. - smoothstep(.75, 1., d)), 1.); }` })); calde.frustumCulled = false; calde.renderOrder = 8; insieme.add(calde);

  // dove cadono le stelle nell'inquadratura: ne' sul pianoforte ne' troppo vicine tra loro. Si rifa' quando cambia la forma dello schermo
  const T = Math.tan(CAMPO * Math.PI / 360);
  function disponi(aspetto) {
    const q = sottoLeStelle(aspetto), avanti = new THREE.Vector3(q.guarda[0] - q.camera[0], 0, q.guarda[2] - q.camera[2]).normalize(), destra = new THREE.Vector3(-avanti.z, 0, avanti.x), messi = [], stretto = aspetto < 1;
    for (const p of punti) {
      const s = caso(77 + p.i * 131); let migliore = null, meglio = -1;
      for (let k = 0; k < 14; k++) { const x = stretto ? .1 + .8 * s() : .07 + .86 * s(), y = stretto ? .08 + .34 * s() : .1 + .46 * s(); if (!stretto && x > .5 && x < .87 && y > .38) continue; const d = Math.min(.45, ...messi.map(([a, b]) => Math.hypot((x - a) * aspetto, y - b))); if (d > meglio) { meglio = d; migliore = [x, y]; } }
      const [x, y] = migliore ?? [.3, .3]; messi.push([x, y]); p.verso.copy(avanti).addScaledVector(destra, (2 * (x + q.sposta[0]) - 1) * T * aspetto).addScaledVector(v.set(0, 1, 0), (1 - 2 * (y + q.sposta[1])) * T).normalize(); dove.setXYZ(p.i, p.verso.x, p.verso.y, p.verso.z);
    }
    dove.needsUpdate = true;
  }
  const schermo = p => { v.copy(p.verso).multiplyScalar(LONTANO).add(cam.position).project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, davanti: v.z < 1 }; };
  let tempo = 0;
  return {
    insieme, punti, disponi, schermo,
    sotto(x, y, margine) { let scelta = null, meno = margine; for (const p of punti) { const q = schermo(p), d = Math.hypot(q.x - x, q.y - y); if (q.davanti && d < meno) { meno = d; scelta = p; } } return scelta; },
    // notte: a che punto e' la sera; sopra: la stella sfiorata; letto: quella aperta; cenno: quella che si fa notare da sola
    passo(dt, { notte, sopra, letto, cenno, pixel }) {
      insieme.visible = notte > .3; if (!insieme.visible) return; if (!poco.matches) tempo += dt; u.tempo.value = tempo; u.notte.value = notte; u.punti.value = pixel; const k = 1 - Math.exp(-dt * 5); u.piano.value += ((letto ? .55 : 1) - u.piano.value) * k;
      for (const p of punti) {
        const forza = letto ? p === letto ? 1.25 : .14 : p === sopra ? 1.5 : 1, grande = p === letto ? 1.35 : p === sopra ? 1.4 : p === cenno ? 1.3 : 1; p.forza += (forza - p.forza) * k; p.grande += (grande - p.grande) * k * .8;
        const nasce = sfuma(.8 + .14 * p.i / N, .86 + .14 * p.i / N, notte), respiro = 1 + .09 * Math.sin(tempo * .9 + p.i * 2.1); stato.setXYZ(p.i, p.forza * nasce * respiro, p.grande * (.6 + .4 * stringi(nasce)), 0);
      }
      stato.needsUpdate = true;
    },
  };
}
