// Il leggio: chiuso sta contro la ribalta, aperto sporge verso chi suona e regge lo spartito. Misure e cernierine dalle foto di Giulio (IMG_0637-0640): 80 x 5 cm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PENDE = -.434, CERNIERE = [-.271, .271], RIENTRA = .0126;               // inclinazione della ribalta (radianti); dove stanno le cernierine; di quanto rientra il ripiano per toccare la ribalta
export const SUL_LEGGIO = { pos: new THREE.Vector3(0, 1.0062, .0522), giro: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.1815), scala: 1 };      // il foglio sta sul ripiano e si appoggia al bordo della ribalta

export function preparaLeggio(modello) {
  const cerca = n => modello.getObjectByName(n), leggio = cerca('leggio'), chiuse = [cerca('leggio_cernierine'), cerca('leggio_supporti')], casa = leggio.position.clone(), ottone = chiuse[0].material, buio = new THREE.MeshStandardMaterial({ color: 0x2a1c08, roughness: .6, metalness: .8 });
  const fuori = new THREE.Vector3(0, -Math.sin(PENDE), Math.cos(PENDE)), su = new THREE.Vector3(0, Math.cos(PENDE), Math.sin(PENDE));
  // cernierina aperta, nel piano della ribalta: x di lato, y in su, z in fuori. Un'ala sulla ribalta con tre viti, lo snodo, l'altra ala sul ripiano
  const scatola = (l, a, p, x, y, z) => new THREE.BoxGeometry(l, a, p).translate(x, y, z), vite = (x, y, z, piatta) => { const g = new THREE.CylinderGeometry(.0024, .0027, .0011, 14); if (!piatta) g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
  const viti = [-.0165, 0, .0165], pezzi = CERNIERE.flatMap(x => [scatola(.045, .0125, .0011, x, .0175, .0009), scatola(.045, .0011, .011, x, .0102, .009), ...[-2, -1, 0, 1, 2].map(i => new THREE.CylinderGeometry(.0017, .0017, .0084, 12).rotateZ(Math.PI / 2).translate(x + i * .009, .0106, .0024)), ...viti.flatMap(v => [vite(x + v, .0178, .0017), vite(x + v, .011, .0095, true)])]);
  const tagli = CERNIERE.flatMap(x => viti.flatMap((v, i) => { const g = new THREE.BoxGeometry(.0036, .0006, .0004).rotateZ(i * 1.1 + x * 9); return [g.clone().translate(x + v, .0178, .0023), g.rotateX(-Math.PI / 2).translate(x + v, .0116, .0095)]; }));
  const aperte = new THREE.Group(); aperte.name = 'leggio_aperto'; for (const [l, m] of [[pezzi, ottone], [tagli, buio]]) { const o = new THREE.Mesh(mergeGeometries(l), m); o.receiveShadow = true; aperte.add(o); }
  aperte.position.copy(casa).addScaledVector(fuori, -.0093); aperte.rotation.x = PENDE; aperte.visible = false; leggio.parent.add(aperte);
  let ora = 0; leggio.position.copy(casa);
  return {
    get aperto() { return ora; },
    posa(k) { if (k === ora) return; ora = k; const e = k * k * (3 - 2 * k); leggio.rotation.x = Math.PI / 2 * e; leggio.position.copy(casa).addScaledVector(fuori, -RIENTRA * Math.min(1, e * 1.6)).addScaledVector(su, 0); aperte.visible = k > .25; for (const o of chiuse) o.visible = k < .25; },
  };
}
