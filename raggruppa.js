// Disegna insieme tutti i pezzi dello stesso materiale: circa 40 ordini alla scheda grafica invece di oltre 1200.
// I pezzi originali restano al loro posto, con nome e perno: si muovono, si nascondono e si toccano come prima, ma non
// vengono disegnati. A ogni fotogramma aggiorna() copia le loro posizioni nei gruppi. Servira' anche al sito.
import * as THREE from 'three';

export const NASCOSTO = 1;                                  // strato che la camera non vede; per toccare i pezzi: raggio.layers.enable(NASCOSTO)

// su telefono i dettagli minuscoli non fanno ombra: la differenza non si vede e i disegni calano
const MINUTI = /^(oro_scritte|corda_|acciaio_corde|rame_avvolto|viti_|capotasto_|incavo|cordoncino_|cuoio|feltro_(rosso|verde)|lamiera_)/;

export function raggruppa(modello, { telefono = false } = {}) {
  const perMateriale = new Map(), copie = [], gruppi = [], insieme = new THREE.Group(); insieme.name = 'gruppi';
  modello.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial) (perMateriale.get(o.material) ?? perMateriale.set(o.material, []).get(o.material)).push(o); });
  for (const [materiale, pezzi] of perMateriale) {
    const forme = new Map(pezzi.map(o => [o.geometry, 0])); let vertici = 0, indici = 0;
    for (const g of forme.keys()) { vertici += g.attributes.position.count; indici += g.index.count; }
    const b = new THREE.BatchedMesh(pezzi.length, vertici, indici, materiale); b.name = materiale.name;
    b.castShadow = !(telefono && MINUTI.test(materiale.name)); b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = false; b.raycast = () => {};
    for (const g of forme.keys()) forme.set(g, b.addGeometry(g));
    for (const o of pezzi) { copie.push({ o, b, id: b.addInstance(forme.get(o.geometry)), m: new THREE.Matrix4().makeScale(0, 0, 0), v: true }); o.layers.set(NASCOSTO); }
    gruppi.push(b); insieme.add(b);
  }
  function aggiorna() {                                     // vero se qualcosa si e' mosso: solo allora servono ombre nuove. I pezzi "leggeri" si muovono senza rifarle
    let mosso = false; modello.updateMatrixWorld();
    for (const c of copie) {
      let v = true; for (let p = c.o; p; p = p.parent) if (!p.visible) { v = false; break; }
      if (v !== c.v) { c.v = v; c.b.setVisibleAt(c.id, v); mosso = true; }
      if (v && !c.m.equals(c.o.matrixWorld)) { c.m.copy(c.o.matrixWorld); c.b.setMatrixAt(c.id, c.m); if (!c.o.userData.leggero) mosso = true; }
    }
    return mosso;
  }
  return { insieme, gruppi, copie, aggiorna };
}
