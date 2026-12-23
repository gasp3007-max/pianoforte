// I tre pedali: che cosa muovono e che cosa cambia nel suono.
// destro: stacca tutti gli smorzatori. centro: abbassa la striscia di feltro tra martelletti e corde. sinistro: avvicina i martelletti.
import * as THREE from 'three';
const NOMI = { destro: 'pedale_dx', centro: 'pedale_centro', sinistro: 'pedale_sx' }, ABBASSA = .085, FELTRO = [[-.02, -.06], [-.033, -.06]], ASTA = .012, BREVE = 350;      // radianti; barra e feltro: metri in giu' e verso le corde; metri; millesimi

export function preparaPedali({ modello, tasti, voce, poco }) {
  const cerca = n => modello.getObjectByName(n), feltro = ['sordina_barra', 'sordina_feltri'].map(cerca), asta = cerca('sordina_asta'), casa = feltro.map(o => o.position.clone()), casaAsta = asta.position.y;
  const tutti = Object.entries(NOMI).map(([nome, n]) => { const o = cerca(n), b = new THREE.Box3().setFromObject(o).expandByScalar(.012); b.min.z = 0; return { nome, o, b, giu: false, k: 0, da: 0, era: false }; }), punto = new THREE.Vector3();
  const metti = (p, giu, muto, fra) => { if (p.giu === giu) return; p.giu = giu; voce.pedale(p.nome, giu, muto, fra); };
  return {
    sotto: raggio => tutti.find(p => raggio.ray.intersectBox(p.b, punto))?.nome ?? null,
    // tocco breve: resta giu' fino al prossimo. Tenuto premuto: torna su quando lo si lascia
    premi(nome) { const p = tutti.find(p => p.nome === nome); p.era = p.giu; p.da = performance.now(); metti(p, true); },
    lascia(nome) { const p = tutti.find(p => p.nome === nome); if (p.era || performance.now() - p.da > BREVE) metti(p, false); },
    tieni(nome, giu, muto, fra) { metti(tutti.find(p => p.nome === nome), giu, muto, fra); },
    alza() { for (const p of tutti) metti(p, false); },
    passo(dt) {
      let mosso = false; for (const p of tutti) { const v = +p.giu; if (p.k === v) continue; mosso = true; p.k = poco.matches || Math.abs(v - p.k) < .004 ? v : p.k + (v - p.k) * (1 - Math.exp(-dt * 26)); p.o.rotation.x = ABBASSA * p.k; }
      if (!mosso) return; const [d, c, s] = tutti.map(p => p.k); tasti.pedali({ destro: d, centro: c, sinistro: s }); feltro.forEach((o, i) => { o.position.set(casa[i].x, casa[i].y + FELTRO[i][0] * c * c, casa[i].z + FELTRO[i][1] * c); });      // prima indietro e poi giu': passa sopra le teste dei martelletti asta.position.y = casaAsta + ASTA * c;
    },
    get stato() { return Object.fromEntries(tutti.map(p => [p.nome, p.giu])); },
  };
}
