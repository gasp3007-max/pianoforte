// Quanto e' alto un oggetto, punto per punto, visto da sopra. Serve ai fogli: si appoggiano davvero sul cuscino dello sgabello, bottoni compresi.
import * as THREE from 'three';

export function creaSuperficie(oggetti, passo = .004) {
  const b = new THREE.Box3(); for (const o of oggetti) b.expandByObject(o); const nx = Math.ceil((b.max.x - b.min.x) / passo) + 1, nz = Math.ceil((b.max.z - b.min.z) / passo) + 1, alto = new Float32Array(nx * nz).fill(-Infinity), v = [0, 1, 2].map(() => new THREE.Vector3());
  for (const o of oggetti) {
    const p = o.geometry.attributes.position, ind = o.geometry.index;
    for (let t = 0; t < ind.count; t += 3) {                                    // ogni triangolo segna la sua altezza sui punti che copre
      const [A, B, C] = v.map((q, i) => { q.fromBufferAttribute(p, ind.getX(t + i)).applyMatrix4(o.matrixWorld); return [(q.x - b.min.x) / passo, (q.z - b.min.z) / passo, q.y]; }), area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      if (Math.abs(area) < 1e-6) continue;
      for (let j = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - .01)); j <= Math.min(nz - 1, Math.max(A[1], B[1], C[1]) + .01); j++) for (let i = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - .01)); i <= Math.min(nx - 1, Math.max(A[0], B[0], C[0]) + .01); i++) {
        const k = ((i - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (j - A[1])) / area, l = ((B[0] - A[0]) * (j - A[1]) - (i - A[0]) * (B[1] - A[1])) / area; if (k < -.02 || l < -.02 || k + l > 1.02) continue;
        const y = A[2] + k * (B[2] - A[2]) + l * (C[2] - A[2]); if (y > alto[j * nx + i]) alto[j * nx + i] = y;
      }
    }
  }
  return (x, z) => {                                                            // -Infinity fuori dall'oggetto
    const i = (x - b.min.x) / passo, j = (z - b.min.z) / passo; if (i < 0 || j < 0 || i > nx - 1 || j > nz - 1) return -Infinity;
    const a = Math.floor(i), c = Math.floor(j), q = (r, s) => alto[Math.min(nz - 1, s) * nx + Math.min(nx - 1, r)], vicini = [q(a, c), q(a + 1, c), q(a, c + 1), q(a + 1, c + 1)]; if (vicini.includes(-Infinity)) return Math.max(...vicini);
    const u = i - a, w = j - c; return (vicini[0] * (1 - u) + vicini[1] * u) * (1 - w) + (vicini[2] * (1 - u) + vicini[3] * u) * w;
  };
}
