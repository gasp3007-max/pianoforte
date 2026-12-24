// Il metronomo a piramide, sul coperchio del pianoforte: legno di mogano, la scala d'ottone, l'asta che oscilla con il suo peso. Si vede solo nella stanza In cantiere.
// Fa parte del modello (va aggiunto prima di raggruppa): cosi' il confine del cantiere taglia e disegna anche lui.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ALTO = .205, SOTTO = .058, SOPRA = .021, PIEDE = .012, CAMERA = .011;      // metri: altezza del corpo, mezza larghezza in basso e in cima, zoccolo, quanto rientra il davanti
const TEMPI = [40, 44, 48, 52, 56, 60, 66, 72, 80, 88, 96, 104, 112, 120, 132, 144, 160, 176, 192, 208];
const BATTITO = 1.2, AMPIO = .4, RIPRENDE = 3;                               // secondi tra un colpo e l'altro (50 al minuto); quanto oscilla; dopo quanto silenzio riparte
const lato = y => SOTTO + (SOPRA - SOTTO) * y / ALTO;

function tela(w, h, fai) { const c = document.createElement('canvas'); c.width = w; c.height = h; fai(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function mogano() {
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  return tela(256, 512, (g, w, h) => { g.fillStyle = '#6b3520'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = r() * w, d = 5 + r() * 9, f = r() * 6; g.strokeStyle = r() < .6 ? `rgb(48 18 9 / ${.06 + r() * .16})` : `rgb(176 98 56 / ${.05 + r() * .12})`; g.lineWidth = .5 + r() * 1.8; g.beginPath(); for (let y = 0; y <= h; y += 16) g.lineTo(x + d * Math.sin(y / 130 + f) + 2 * Math.sin(y / 37 + f * 3), y); g.stroke(); } });
}
const scala = () => tela(256, 1024, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#b98f4a'); s.addColorStop(.5, '#dcb873'); s.addColorStop(1, '#b48a45'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#2c1c0b'; g.lineWidth = 3; g.textBaseline = 'middle'; g.font = '500 30px "Segoe UI", Roboto, sans-serif';
  TEMPI.forEach((n, i) => { const y = h - 110 - (i / (TEMPI.length - 1)) ** .9 * (h - 190), sx = i % 2; g.beginPath(); g.moveTo(w / 2 + (sx ? -46 : 10), y); g.lineTo(w / 2 + (sx ? -10 : 46), y); g.stroke(); g.textAlign = sx ? 'right' : 'left'; g.fillText(n, w / 2 + (sx ? -54 : 54), y); });
});

export function creaMetronomo(modello) {
  const legno = Object.assign(new THREE.MeshStandardMaterial({ map: mogano(), roughness: .36 }), { name: 'mogano' }), ottone = Object.assign(new THREE.MeshStandardMaterial({ color: 0xc9a05a, roughness: .28, metalness: 1 }), { name: 'ottone_metronomo' }), targa = Object.assign(new THREE.MeshStandardMaterial({ map: scala(), roughness: .42, metalness: .55 }), { name: 'scala_metronomo' });
  // un pezzo a tronco di piramide: [mezza x, z dietro, z davanti] in basso e in cima
  const tronco = (y0, y1, a, b, x = 0) => { const p = [a, b].flatMap(([m, d, f], i) => [[-m, d], [m, d], [m, f], [-m, f]].map(([u, z]) => [u + x, i ? y1 : y0, z])), dove = [], uv = []; for (const [i, j, k, l] of [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]]) for (const q of [i, j, k, i, k, l]) { dove.push(...p[q]); uv.push((p[q][0] + p[q][2]) * 5 + .5, p[q][1] * 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dove, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([...Array(dove.length / 3).keys()]); g.computeVertexNormals(); return g; };
  const L = lato, dentro = y => L(y) - CAMERA, bordo = .0085, sbarra = (s) => { const p = [0, ALTO].map(y => [L(y) - bordo, L(y)]), g = tronco(0, ALTO, [bordo / 2, L(0) - CAMERA - .001, L(0)], [bordo / 2, L(ALTO) - CAMERA - .001, L(ALTO)]), v = g.attributes.position; for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) + s * (v.getY(i) > .1 ? p[1][0] + bordo / 2 : p[0][0] + bordo / 2)); g.computeVertexNormals(); return g; };
  const corpo = [tronco(0, ALTO, [L(0), -L(0), dentro(0)], [L(ALTO), -L(ALTO), dentro(ALTO)]), sbarra(-1), sbarra(1),
    tronco(0, .034, [L(0) - bordo, dentro(0) - .001, L(0)], [L(.034) - bordo, dentro(.034) - .001, L(.034)]), tronco(ALTO - .008, ALTO, [L(ALTO - .008) - bordo, dentro(ALTO) - .002, L(ALTO - .008)], [L(ALTO) - bordo, dentro(ALTO) - .002, L(ALTO)]),
    tronco(-PIEDE, -.003, [SOTTO + .006, -SOTTO - .006, SOTTO + .006], [SOTTO + .006, -SOTTO - .006, SOTTO + .006]), tronco(-.003, .0005, [SOTTO + .006, -SOTTO - .006, SOTTO + .006], [SOTTO + .001, -SOTTO - .001, SOTTO + .001]),
    tronco(ALTO, ALTO + .004, [SOPRA + .003, -SOPRA - .003, SOPRA + .003], [SOPRA + .003, -SOPRA - .003, SOPRA + .003]), tronco(ALTO + .004, ALTO + .013, [SOPRA + .003, -SOPRA - .003, SOPRA + .003], [.004, -.004, .004])];
  const piedini = [-1, 1].flatMap(x => [-1, 1].map(z => new THREE.CylinderGeometry(.006, .005, .006, 14).translate(x * SOTTO * .85, -PIEDE - .003, z * SOTTO * .85))), chiave = [new THREE.CylinderGeometry(.0022, .0022, .02, 10).rotateZ(Math.PI / 2).translate(SOTTO + .004, .03, 0), new THREE.CylinderGeometry(.0095, .0095, .0022, 20).rotateX(Math.PI / 2).translate(SOTTO + .019, .03, 0)];
  const pendio = Math.atan((SOTTO - SOPRA) / ALTO), y0 = .04, y1 = ALTO - .012, piastra = new THREE.PlaneGeometry(1, 1), v = piastra.attributes.position; for (let i = 0; i < v.count; i++) { const y = v.getY(i) > 0 ? y1 : y0; v.setXYZ(i, Math.sign(v.getX(i)) * Math.min(.021, L(y) - bordo - .001), y, dentro(y) + .0008); } piastra.computeVertexNormals();
  const insieme = new THREE.Group(), asta = new THREE.Group(); insieme.name = 'metronomo'; asta.name = 'metronomo_asta';
  const mesh = (l, m, g) => { const o = new THREE.Mesh(mergeGeometries(l.map(q => { const n = q.index ? q : q.clone(); return n; })), m); g.add(o); return o; };
  mesh(corpo, legno, insieme); mesh([...piedini, ...chiave], ottone, insieme); mesh([piastra], targa, insieme);
  const lunga = .158, peso = tronco(.088, .112, [.0105, -.0028, .0034], [.0068, -.0028, .0034]); mesh([new THREE.CylinderGeometry(.0016, .0016, lunga, 8).translate(0, lunga / 2, 0), peso, new THREE.CylinderGeometry(.004, .004, .004, 14).rotateX(Math.PI / 2)], ottone, asta); insieme.add(asta);
  const perno = .04; asta.position.set(0, perno, dentro(perno) + .0055); const piega = -pendio; asta.traverse(o => { o.userData.leggero = true; });        // leggero: muovendosi non rifa' le ombre
  const CASA = new THREE.Vector3(-.47, 1.2 + PIEDE + .006, -.16); insieme.position.copy(CASA); insieme.rotation.y = .3; insieme.visible = false; modello.add(insieme); modello.updateMatrixWorld(true); { const b = new THREE.Box3().setFromObject(modello.getObjectByName('coperchio')); CASA.y = b.max.y + PIEDE + .006; }
  let fase = 0, forza = 0, voluto = true, zitto = 0, detto = -1;
  const posa = () => { asta.rotation.set(piega, 0, 0); asta.rotateZ(-AMPIO * forza * Math.sin(fase * Math.PI)); }; posa();
  return {
    insieme, get acceso() { return voluto; }, get forza() { return forza; }, tocca() { voluto = !voluto; zitto = 0; },
    // k: quanto e' arrivato, scende sul coperchio; suona: qualcuno sta suonando; tic(fra): il colpo, tra quanti secondi
    passo(dt, { k, suona, fermo, tic }) {
      insieme.visible = k > 0; if (!k) { forza = 0; zitto = 0; voluto = true; return; } insieme.position.copy(CASA); insieme.position.y += .55 * (1 - k) ** 2;
      zitto = suona ? RIPRENDE : Math.max(0, zitto - dt); const va = voluto && !zitto && k === 1 && !fermo;
      if (va && forza < .02) { fase = 0; detto = 0; } forza += ((va ? 1 : 0) - forza) * (1 - Math.exp(-dt * (va ? 2.5 : 5))); if (forza < .002) forza = 0;
      if (forza) { fase += dt / BATTITO; const poi = Math.ceil(fase); if (va && poi !== detto && (poi - fase) * BATTITO < .13) { detto = poi; tic((poi - fase) * BATTITO, poi % 2); } } posa();      // il colpo cade quando l'asta passa dal centro; si prenota un attimo prima, cosi' e' puntuale
    },
  };
}
