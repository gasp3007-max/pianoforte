// I pezzi che si muovono durante l'apertura: coperchio, pannello, tasti, martelletti e le quattro corde che si accendono.
// Usato dal sito e dal visualizzatore di controllo. La camera e i pulsanti stanno altrove.
import * as THREE from 'three';
import { ACCENSIONE, CORDE, stato, traspare } from './movimento.js';
import { smorza } from './nota.js';

const rad = Math.PI / 180;

// alone attorno a una corda: la stessa corda ingrossata, che sfuma verso i bordi. Un velo piu' largo traspare anche
// attraverso la meccanica, ma non sotto la tastiera. La luce corre dal punto colpito verso le estremita'
// [ingrossa di (m), forza, traspare attraverso la meccanica]
const VELI = [[.004, 1.8, false], [.004, 1.7, true], [.024, .85, true]];
const alone = ([spessore, forza, dietro]) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, depthTest: !dietro, side: THREE.FrontSide,
  uniforms: { luce: { value: 0 }, tempo: { value: 0 }, spessore: { value: spessore }, forza: { value: forza }, basso: { value: dietro ? .8 : -1 }, quanto: { value: 1 } },
  vertexShader: `uniform float tempo, spessore, luce; varying vec3 n, v; varying float alto;
    void main() { vec4 p = modelMatrix * vec4(position, 1.); vec3 g = normalize(mat3(modelMatrix) * normal); alto = p.y; p.xyz += g * spessore;
      p.x += .0022 * sin(tempo * 70.) * sin((p.y - .3) * 4.) * luce * exp(-max(tempo, 0.) * 3.);
      n = normalize(mat3(viewMatrix) * g); p = viewMatrix * p; v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float luce, forza, basso, quanto; varying vec3 n, v; varying float alto;
    void main() { float f = pow(max(dot(normalize(n), normalize(v)), 0.), 3.), r = smoothstep(0., .12, luce * 1.05 - abs(alto - 1.02)); gl_FragColor = vec4(vec3(1., .74, .36) * f * r * luce * forza * quanto * smoothstep(basso - .06, basso + .06, alto), 1.); }`,
});

export function preparaPezzi({ modello, cam, tasti }) {
  const cerca = n => modello.getObjectByName(n), frontale = cerca('frontale'), coperchio = cerca('coperchio');
  const casa = frontale.position.clone();
  const corde = CORDE.map(nome => {
    const gruppo = []; cerca(nome).traverse(o => { if (o.isMesh) gruppo.push(o); });
    const veli = gruppo.flatMap(o => VELI.map(d => { const m = new THREE.Mesh(o.geometry, alone(d)); m.raycast = () => {}; m.visible = false; m.frustumCulled = false; m.renderOrder = 10; m.userData.dietro = d[2]; o.add(m); return m; }));
    const p = gruppo[0].geometry.attributes.position, v = new THREE.Vector3(), cima = new THREE.Vector3(0, -9, 0), fondo = new THREE.Vector3(0, 9, 0); let x = 0, k = 0; gruppo[0].updateWorldMatrix(true, false);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(gruppo[0].matrixWorld); if (v.y > .75) { x += v.x; k++; } if (v.y > cima.y) cima.copy(v); if (v.y < fondo.y) fondo.copy(v); }
    const nota = cerca(nome).userData.nota;
    return { nome, nota, veli, cima, fondo, x: x / k, luce: 0 };       // x: dove sta la parte alta della corda
  });
  // ogni fotogramma: chi guarda puo' girare attorno al pianoforte aperto.
  // forza(i): quanto e' accesa la corda i oltre al normale; tempo(i): secondi da quando e' stata colpita
  function vela(t, forza = () => 1, tempo = i => t - ACCENSIONE(i)) {
    corde.forEach((c, i) => { const vista = traspare(cam.position, c.x); c.veli.forEach(m => {
      const u = m.material.uniforms, f = forza(i) * (m.userData.dietro ? vista : 1); m.visible = c.luce * f > .002; u.luce.value = c.luce; u.quanto.value = f; u.tempo.value = tempo(i); }); });
  }
  function posa(t, torna) {
    const s = stato(t, torna);
    coperchio.rotation.x = -s.coperchio * rad;                              // il perno e' gia' sull'asse delle cerniere
    frontale.position.copy(casa); frontale.position.y += s.pannello.su / 100; frontale.visible = s.pannello.visibile;
    for (let n = 1; n <= 88; n++) { const k = s.tasto(n); tasti.posa(n, { tasto: k, martello: s.martello(n), cavalletto: k, smorzatore: smorza(k), corda: 0 }); }
    s.corde.forEach((k, i) => { corde[i].luce = k; });
    return s;
  }
  return { corde, posa, vela };
}
