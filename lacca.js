// La lacca nera: uno specchio scuro. Nel prato riflette il cielo, l'orizzonte e l'erba; in un paese la fotografia del luogo e il terreno davanti. Sempre lo sgabello e le gambe che le stanno di fronte, sfocati come le cose vicine a uno specchio che si guarda da lontano.
import * as THREE from 'three';
import { INTORNO } from './prato.js';
import { SCATTO } from './scatto.js';

// le forme che si vedono riflesse, come scatole [x, y, z minimi, massimi]: cuscino, telaio, gambe dello sgabello, tastiera, gambe e piedi del pianoforte
const FORME = [[-.262, .425, .432, .262, .5, .748], [-.249, .336, .447, .249, .425, .733], ...[-1, 1].flatMap(x => [.443, .697].map(z => [Math.min(x * .253, x * .213), 0, z, Math.max(x * .253, x * .213), .384, z + .04])), [-.74, .65, .01, .74, .75, .3], ...[-1, 1].flatMap(x => [[Math.min(x * .703, x * .733), .1, .159, Math.max(x * .703, x * .733), .65, .311], [Math.min(x * .67, x * .738), .03, .01, Math.max(x * .67, x * .738), .108, .271]])];
export function creaLacca(modello, prato) {
  const vuota = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); vuota.needsUpdate = true;
  const u = { ...Object.fromEntries(['rumore', 'tempo', 'sole', 'notte'].map(n => [n, prato[n]])), quanto: { value: 0 }, nelPrato: { value: 0 }, scena: { value: vuota }, occhio: { value: new THREE.Vector3() }, lente: { value: new THREE.Vector3(1, 1, 1) }, avanti: { value: new THREE.Vector2(0, -1) }, cimaFerma: { value: 0 } }, v = n => `vec3(${n.map(q => q.toFixed(3))})`;
  let nera; modello.traverse(o => { if (o.material?.name === 'nero_lucido') nera = o.material; });
  nera.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float quanto, nelPrato; ${SCATTO} ${INTORNO}
      float libero(vec3 p, vec3 r, vec3 c, vec3 m) { float t = clamp(dot(c - p, r), 0., 9.); vec3 q = abs(p + r * t - c) - m; float d = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.), w = .004 + .055 * t; return 1. - (1. - smoothstep(-w, w, d)) * smoothstep(.01, .07, t); }       // 0 se una scatola copre il raggio; il bordo si sfoca con la distanza
      float davanti(vec3 p, vec3 r) { float k = 1.; ${FORME.map(f => `k = min(k, libero(p, r, ${v([0, 1, 2].map(i => (f[i] + f[i + 3]) / 2))}, ${v([0, 1, 2].map(i => (f[i + 3] - f[i]) / 2))}));`).join(' ')} return mix(.3, 1., k); }
      float scatola(vec2 p, vec2 c, vec2 m) { vec2 q = abs(p - c) - m; return max(length(max(q, 0.)) + min(max(q.x, q.y), 0.), 0.); }
      vec3 specchio(vec3 p, vec3 r) {
        float terra = r.y < -.001 ? -p.y / r.y : 1e6; vec3 q = p + r * min(terra, 40.); vec2 w = riquadro(terra < 40. ? q - occhio : r), dx = dFdx(w), dy = dFdy(w); float dietro = smoothstep(.4, -.3, dot(normalize(r.xz), avanti)); vec3 c = leggi(w, dx + vec2(9., 0.) * dietro, dy + vec2(0., 9.) * dietro); c = foto(mix(vec3(dot(c, vec3(.3, .6, .1))), c, .6));       // dietro chi guarda la foto non c'e': resta una luce sfumata
        if (terra < 40.) c *= (1. - .7 * exp(-scatola(q.xz, vec2(0., -.13), vec2(.73, .17)) / .13)) * (1. - .55 * exp(-scatola(q.xz, vec2(0., .6), vec2(.24, .13)) / .16));
        return c;
      }`).replace('#include <opaque_fragment>', `if (quanto + nelPrato > 0.) {
        mat3 giro = mat3(viewMatrix); vec3 qui = cameraPosition - vViewPosition * giro, n = normalize(normal * giro), g = normalize(qui - cameraPosition); float f = .042 + .958 * pow(1. - clamp(-dot(n, g), 0., 1.), 5.);
        vec3 r = reflect(g, n), base = vec3(.0016) + reflectedLight.directDiffuse + reflectedLight.directSpecular * .5; f *= davanti(qui, r);
        if (nelPrato > 0.) outgoingLight = mix(outgoingLight, base + intorno(qui, r) * f * (2.1 + notte * 2.), nelPrato);
        if (quanto > 0.) outgoingLight = mix(outgoingLight, base + specchio(qui, r) * f * 1.6, quanto); }
      #include <opaque_fragment>`);
  };
  nera.needsUpdate = true;
  return { prato(k) { u.nelPrato.value = k; }, usa(paese, k) { const vero = !!paese?.scena; u.quanto.value = vero ? k : 0; if (vero) for (const n of ['scena', 'occhio', 'lente', 'avanti', 'cimaFerma']) u[n].value = paese[n].value; } };
}
