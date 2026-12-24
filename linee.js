// Il pianoforte come disegno: gli spigoli veri del modello, piu' i contorni delle parti tonde visti da dove si guarda. Un solo ordine alla scheda grafica.
// Le linee seguono i pezzi: ogni linea sa di che pezzo e', e le posizioni dei pezzi stanno in un'immagine. Cosi' si muovono anche tasti e martelletti disegnati.
import * as THREE from 'three';

const NIENTE = /^(incavo|feltro_(rosso|verde|nero)|cuoio|viti_|cordoncino|feltro_tappetino|caviglie_|rame_avvolto|corda_)/;      // dettagli minuscoli: disegnati diventerebbero una macchia
const TONDI = /^(nero_lucido|pelle_nera|ottone_pedali|ottone_metronomo)$/, FORTI = /^(nero_lucido|pelle_nera|ottone_pedali|mogano|ottone_metronomo|scala_metronomo)$/, MEDI = /^(bianco_tasti|nero_tasti|oro_scritte)$/, FITTI = /^(acciaio_corde|ghisa_bronzo|legno_acero)$/;
const VOCI = 14, LARGA = 64;                                                 // numeri per ogni linea; pezzi per riga nell'immagine delle posizioni

// gli spigoli di una forma: dove due facce si incontrano ad angolo, o dove una superficie tonda puo' fare da contorno
function spigoli(g, scala, tondo) {
  const p = g.attributes.position, idx = g.index.array, uguali = new Map(), chi = new Int32Array(p.count), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), lati = new Map(), esce = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).multiply(scala); const k = (Math.round(v.x * 2e4) + 4e4) * 8e4 * 8e4 + (Math.round(v.y * 2e4) + 4e4) * 8e4 + Math.round(v.z * 2e4) + 4e4; let u = uguali.get(k); if (u === undefined) uguali.set(k, u = i); chi[i] = u; }
  const metti = (i, j, n) => { esce.push(p.getX(i), p.getY(i), p.getZ(i), p.getX(j), p.getY(j), p.getZ(j), ...n); }, limite = Math.cos(34 * Math.PI / 180);
  for (let t = 0; t < idx.length; t += 3) {
    const q = [chi[idx[t]], chi[idx[t + 1]], chi[idx[t + 2]]]; if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) continue;
    a.fromBufferAttribute(p, q[0]); b.fromBufferAttribute(p, q[1]); c.fromBufferAttribute(p, q[2]); const n = b.clone().sub(a).multiply(scala).cross(c.clone().sub(a).multiply(scala)); if (n.lengthSq() < 1e-20) continue; n.normalize();
    for (let i = 0; i < 3; i++) { const x = q[i], y = q[(i + 1) % 3], k = x < y ? x * p.count + y : y * p.count + x, altra = lati.get(k); if (altra === undefined) { lati.set(k, { x, y, n }); continue; } if (!altra) continue; lati.set(k, null); const angolo = altra.n.dot(n); if (angolo < limite) metti(x, y, [0, 0, 0, 0, 0, 0]); else if (tondo && angolo < .9995) metti(x, y, [altra.n.x, altra.n.y, altra.n.z, n.x, n.y, n.z]); }
  }
  for (const l of lati.values()) if (l) metti(l.x, l.y, [0, 0, 0, 0, 0, 0]); return esce;      // un bordo libero e' sempre uno spigolo
}

export async function creaLinee({ copie, quote, confine, alone, telefono, respiro }) {
  const forme = new Map(), dati = [], scala = new THREE.Vector3(), q = new THREE.Quaternion(), dove = new THREE.Vector3(); let da = performance.now();
  for (const [i, { o }] of copie.entries()) {
    const m = o.material.name; if (NIENTE.test(m) || telefono && /^(telaio_viti|sordina)/.test(o.name)) continue; let s = forme.get(o.geometry);
    if (!s) { o.matrixWorld.decompose(dove, q, scala); forme.set(o.geometry, s = spigoli(o.geometry, scala, TONDI.test(m))); if (performance.now() - da > 14) { await respiro(); da = performance.now(); } }      // un po' per volta: la scena intanto non si ferma
    const forza = FORTI.test(m) ? 1 : MEDI.test(m) ? .85 : FITTI.test(m) ? .36 : .56; for (let k = 0; k < s.length; k += 12) { for (let j = 0; j < 12; j++) dati.push(s[k + j]); dati.push(i, forza); }
  }
  for (let k = 0; k < quote.length; k += 2) dati.push(...quote[k], ...quote[k + 1], 0, 0, 0, 0, 0, 0, copie.length, -1);      // le quote: ferme, e il confine non le taglia
  const righe = Math.ceil((copie.length + 1) / LARGA), posti = new Float32Array(LARGA * 4 * righe * 4), immagine = new THREE.DataTexture(posti, LARGA * 4, righe, THREE.RGBAFormat, THREE.FloatType);
  const forma = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(new Float32Array(dati), VOCI); forma.setIndex([0, 1, 2, 2, 1, 3]); forma.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); forma.instanceCount = dati.length / VOCI;
  [['da', 3, 0], ['a', 3, 3], ['n1', 3, 6], ['n2', 3, 9], ['chi', 2, 12]].forEach(([nome, n, k]) => forma.setAttribute(nome, new THREE.InterleavedBufferAttribute(b, n, k)));
  const u = { posti: { value: immagine }, confine, alone, schermo: { value: new THREE.Vector2(1, 1) }, spessa: { value: 1 }, quote: { value: 0 } }; new THREE.Matrix4().toArray(posti, copie.length * 16);
  const linee = new THREE.Mesh(forma, new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `uniform sampler2D posti; uniform vec2 schermo; uniform float spessa; attribute vec3 da, a, n1, n2; attribute vec2 chi; varying float x, peso, lato, mezza;
      void main() {
        int k = int(chi.x + .5), c = (k % ${LARGA}) * 4, r = k / ${LARGA}; mat4 m = mat4(texelFetch(posti, ivec2(c, r), 0), texelFetch(posti, ivec2(c + 1, r), 0), texelFetch(posti, ivec2(c + 2, r), 0), texelFetch(posti, ivec2(c + 3, r), 0));
        gl_Position = vec4(0., 0., 2., 1.); x = peso = lato = mezza = 0.; if (m[3][3] < .5) return;
        vec3 p = (m * vec4(da, 1.)).xyz, q = (m * vec4(a, 1.)).xyz;
        if (dot(n1, n1) > 0.) { vec3 v = cameraPosition - p; if (dot(mat3(m) * n1, v) * dot(mat3(m) * n2, v) > 0.) return; }                  // parte tonda: solo dove una faccia si vede e l'altra no
        vec4 e = viewMatrix * vec4(p, 1.), f = viewMatrix * vec4(q, 1.); float z = -.12; if (e.z > z && f.z > z) return; float te = e.z > z ? (z - e.z) / (f.z - e.z) : 0., tf = f.z > z ? (z - f.z) / (e.z - f.z) : 0.; vec4 e0 = e; e = mix(e, f, te); f = mix(f, e0, tf);
        e.xyz *= .9975; f.xyz *= .9975; vec4 A = projectionMatrix * e, B = projectionMatrix * f; vec2 d = (B.xy / B.w - A.xy / A.w) * schermo; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.);      // un poco verso chi guarda: la superficie non copre il suo spigolo
        mezza = spessa * (.65 + .35 * abs(chi.y)); gl_Position = mix(A, B, position.x); gl_Position.xy += vec2(-d.y, d.x) * position.y * (mezza + .5) / schermo * gl_Position.w; lato = position.y * (mezza + .5); x = mix(mix(p.x, q.x, te), mix(q.x, p.x, tf), position.x); peso = chi.y;
      }`,
    fragmentShader: `uniform float confine, quote; uniform vec3 alone; varying float x, peso, lato, mezza; void main() { if (peso > 0. && x < confine && distance(gl_FragCoord.xy, alone.xy) > alone.z) discard; float k = clamp(mezza + .5 - abs(lato), 0., 1.) * (peso < 0. ? quote : peso); if (k < .02) discard; gl_FragColor = vec4(vec3(1.), pow(k, 1.9)); }` }));
  linee.frustumCulled = false; linee.renderOrder = 3; linee.raycast = () => {};
  const zero = new Float32Array(16);
  return {
    linee, uniformi: u, quante: forma.instanceCount,
    segui() { copie.forEach((c, i) => { posti.set(c.v ? c.o.matrixWorld.elements : zero, i * 16); }); immagine.needsUpdate = true; },
    misura(w, h, pixel) { u.schermo.value.set(w / 2, h / 2); u.spessa.value = .45 + .28 * pixel; },
  };
}
