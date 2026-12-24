// I quattro oggetti sul pianoforte, uno per ogni luogo: un sasso della Loira, una foglia di platano di Shanghai, una conchiglia di Pescara, un biglietto del tram di Torino.
// Forme e colori sono calcolati qui, senza foto. Misure in metri; ogni oggetto poggia a y = 0. I disegni di sasso, foglia e biglietto sono immagini gia' pronte in oggetti/.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const stringi = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sfuma = (a, b, x) => { const k = stringi((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// caso sempre uguale: gli oggetti sono gli stessi a ogni visita
export const caso = seme => () => { seme = seme + 0x6D2B79F5 | 0; let t = Math.imul(seme ^ seme >>> 15, 1 | seme); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sorte = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export function rumore(x, y, z) {                                                     // da 0 a 1, morbido
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), l = v => v * v * (3 - 2 * v), u = l(x - a), v = l(y - b), w = l(z - c), m = (p, q, k) => p + (q - p) * k;
  const s = (i, j, k) => sorte(a + i, b + j, c + k); return m(m(m(s(0, 0, 0), s(1, 0, 0), u), m(s(0, 1, 0), s(1, 1, 0), u), v), m(m(s(0, 0, 1), s(1, 0, 1), u), m(s(0, 1, 1), s(1, 1, 1), u), v), w);
}
export const strati = (x, y, z, n = 4) => { let s = 0, f = .5; for (let i = 0; i < n; i++) { s += f * rumore(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; f /= 2; } return s / (1 - .5 ** n); };
const pronte = new Map(), immagine = nome => { if (!pronte.has(nome)) { const t = new THREE.TextureLoader().load(new URL(`./oggetti/${nome}.webp`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; pronte.set(nome, t); } return pronte.get(nome); };
const mesh = (forma, materiale) => { const m = new THREE.Mesh(forma, materiale); m.castShadow = m.receiveShadow = true; return m; };
const posa = forma => { forma.computeBoundingBox(); return forma.translate(0, -forma.boundingBox.min.y, 0); };
function modella(forma, dove) { const p = forma.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); dove(v); p.setXYZ(i, v.x, v.y, v.z); } forma.computeVertexNormals(); return posa(forma); }

// ------------------------------------------------ la Loira: un sasso piatto, di quelli da far rimbalzare sull'acqua, con una vena chiara
export const doveSasso = v => {
  const g = .93 + .16 * rumore(v.x * 1.1 + 4, v.y * 1.1, v.z * 1.1 + 9), a = Math.atan2(v.z, v.x), largo = 1 + .06 * Math.cos(2 * a + .7) + .035 * Math.cos(3 * a), piatto = Math.sign(v.y) * Math.abs(v.y) ** .82, fine = 1 + .012 * (strati(v.x * 6, v.y * 6, v.z * 6, 3) - .5);
  return v.set(v.x * .034 * g * largo * fine, piatto * .0105 * (.95 + .1 * g) * fine, v.z * .027 * g * largo * fine);
};
function sasso() {
  const forma = modella(new THREE.SphereGeometry(1, 96, 48), doveSasso), n = forma.attributes.normal, riga = 97; for (let j = 0; j <= 48; j++) { const p = j * riga, q = p + 96, m = new THREE.Vector3().fromBufferAttribute(n, p).add(new THREE.Vector3().fromBufferAttribute(n, q)).normalize(); for (const i of [p, q]) n.setXYZ(i, m.x, m.y, m.z); }      // la cucitura della sfera non si vede
  return mesh(forma, new THREE.MeshStandardMaterial({ map: immagine('sasso'), roughness: .7, metalness: 0 }));
}

// ------------------------------------------------ Shanghai: una foglia secca di platano, caduta e un po' accartocciata
// il bordo di mezza foglia, dal picciolo alla punta: angolo (gradi dalla punta) e distanza. Tre lobi grandi e due piccoli, con i denti
const BORDO = [[0, 1], [4, .9], [8, .84], [12, .85], [15, .76], [20, .7], [25, .63], [30, .64], [34, .74], [37, .76], [40, .87], [45, .98], [49, .87], [53, .82], [57, .81], [60, .71], [66, .62], [72, .56], [78, .56], [84, .62], [89, .63], [95, .73], [100, .78], [105, .66], [111, .6], [117, .55], [125, .43], [135, .35], [147, .27], [160, .2], [172, .13], [180, .08]];
export const VENE = [[0, 1], [46, .96], [-47, .95], [100, .7], [-99, .69]].map(([a, l]) => [a * Math.PI / 180, l]);
export const distanza = gradi => { const g = Math.abs(gradi); let i = 1; while (i < BORDO.length - 1 && BORDO[i][0] < g) i++; const [a, r] = BORDO[i - 1], [b, s] = BORDO[i]; return r + (s - r) * stringi((g - a) / (b - a)); };
export const FOGLIA = .088, SULLA_TELA = 1.12;                                       // metri dal picciolo alla punta; quanto spazio resta attorno nel disegno
function lamina(giri, anelli) {
  const dove = [], uv = [], indici = [], alto = (a, d) => {                                   // la foglia secca si chiude a coppa, si piega sulle vene e ha il bordo mosso
    let vicino = 1; for (const [q, l] of VENE) { const lungo = d * Math.cos(a - q); if (lungo > 0 && lungo < l * 1.05) vicino = Math.min(vicino, Math.abs(d * Math.sin(a - q))); }
    const x = Math.sin(a) * d, y = Math.cos(a) * d; return .52 * Math.max(0, x) ** 1.8 + .24 * Math.max(0, -x) ** 1.8 + .42 * Math.max(0, y - .3) ** 1.7 + .1 * sfuma(0, .14, vicino) * d + .06 * Math.sin(a * 9 + 1) * d ** 2.2 + .03 * Math.sin(a * 23) * d ** 3 + .16 * (strati(x * 4, y * 4, 8, 3) - .5) * d;
  };
  for (let j = 0; j <= anelli; j++) for (let i = 0; i <= giri; i++) { const a = (i / giri * 2 - 1) * Math.PI, d = distanza(a * 180 / Math.PI + (a > 0 ? 1.5 : 0)) * (1 + (a > 0 ? .03 : -.03)) * j / anelli, x = Math.sin(a) * d, y = Math.cos(a) * d; dove.push(x * FOGLIA * (1 - .1 * d), alto(a, d) * FOGLIA, -y * FOGLIA * (1 - .06 * d)); uv.push(.5 + x / SULLA_TELA / 2, .5 + y / SULLA_TELA / 2); }
  for (let j = 0; j < anelli; j++) for (let i = 0; i < giri; i++) { const k = j * (giri + 1) + i, l = k + giri + 1; if (j) indici.push(k, k + 1, l); indici.push(k + 1, l + 1, l); }
  const forma = new THREE.BufferGeometry(); forma.setAttribute('position', new THREE.Float32BufferAttribute(dove, 3)); forma.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); forma.setIndex(indici); forma.computeVertexNormals();
  const curva = new THREE.CatmullRomCurve3([[0, .0006, 0], [.0015, .0012, .014], [.0005, .004, .029], [-.0045, .0095, .044]].map(p => new THREE.Vector3(...p)));
  const gambo = new THREE.TubeGeometry(curva, 16, .00095, 6), g = gambo.attributes.uv; for (let i = 0; i < g.count; i++) g.setXY(i, .5, .497);       // il gambo ha il colore della vena
  forma.computeBoundingBox(); return mergeGeometries([forma, gambo]).translate(0, -Math.min(0, forma.boundingBox.min.y) + .0006, 0);
}
export const foglia = (giri = 200, anelli = 18) => mesh(lamina(giri, anelli), new THREE.MeshStandardMaterial({ map: immagine('foglia'), roughness: .72, side: THREE.DoubleSide }));

// ------------------------------------------------ Pescara: mezza conchiglia, un cuore di mare con le coste a raggiera, posata sul bordo come la lascia l'onda
// Cresce come le conchiglie vere: la stessa curva, sempre piu' piccola, che gira attorno alla cerniera e si chiude nell'umbone
function conchiglia() {
  const COSTE = 21, RIGHE = 230, STRISCE = 54, CRESCE = .62, GIRO = Math.PI * 1.32, D = .021, dove = [], colori = [], indici = [], t = new THREE.Color();
  const crema = new THREE.Color(0xe3d3b6), bruna = new THREE.Color(0xa9744a), chiara = new THREE.Color(0xf3e9d8);
  for (let j = 0; j <= STRISCE; j++) for (let i = 0; i <= RIGHE; i++) {
    const g = GIRO * (j / STRISCE) ** 1.25, s = i / RIGHE * 2 * Math.PI, fa = Math.exp(-CRESCE * g), dentro = sfuma(.35, 1.1, s) * (1 - sfuma(5.18, 5.93, s)), costa = Math.cos(COSTE * s * 1.0) * .5 + .5, anello = strati(3, g * 9, 1, 3);
    const r = D * fa * (1 + dentro * (.045 * costa ** .8 - .02) + .02 * dentro * (anello - .5)), x = 1.08 * r * Math.sin(s), z = r * (1 - Math.cos(s)) * .98; dove.push(x, z * Math.sin(g), z * Math.cos(g) );
    t.copy(crema).lerp(bruna, .75 * sfuma(.5, .68, strati(2, g * 6.5, 5, 2)) * (.45 + .55 * dentro)).lerp(chiara, .5 * costa * dentro).multiplyScalar(.72 + .28 * (dentro ? costa ** .7 : 1)).lerp(chiara, .55 * sfuma(1.2, 3.2, g)); colori.push(t.r, t.g, t.b);
  }
  const n = RIGHE + 1; for (let j = 0; j < STRISCE; j++) for (let i = 0; i < RIGHE; i++) { const k = j * n + i; indici.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
  const forma = new THREE.BufferGeometry(); forma.setAttribute('position', new THREE.Float32BufferAttribute(dove, 3)); forma.setAttribute('color', new THREE.Float32BufferAttribute(colori, 3)); forma.setIndex(indici); forma.computeVertexNormals(); forma.translate(0, 0, -D);
  return mesh(posa(forma), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }));
}

// ------------------------------------------------ Torino: un biglietto del tram, infilato sotto il cuscino dello sgabello. Il disegno e' inventato: nessun marchio vero
const BIGLIETTO = { largo: .043, lungo: .108, dentro: .034 };                // dentro: quanto ne resta sotto il cuscino
function biglietto() {
  const { largo, lungo, dentro } = BIGLIETTO, forma = new THREE.PlaneGeometry(largo, lungo, 8, 40), p = forma.attributes.position, passo = lungo / 40; let y = 0, z = -dentro; const riga = [];
  for (let j = 0; j <= 40; j++) { riga.push([y, z]); const s = j * passo, giu = .1 + .62 * sfuma(dentro * .9, lungo, s); y -= Math.sin(giu) * passo * (s < dentro * .9 ? 0 : 1); z += Math.cos(giu) * passo; }
  for (let i = 0; i < p.count; i++) { const j = Math.round((lungo / 2 - p.getY(i)) / passo), [h, k] = riga[j], x = p.getX(i); p.setXYZ(i, x, h + .0016 * Math.cos(x / largo * 3) * j / 40 + (x > 0 ? .004 * (x / largo * 2) ** 2 * (j / 40) ** 3 : 0), k); }      // esce, si piega sotto il suo peso, e un angolo resta un po' alzato
  forma.computeVertexNormals(); return mesh(forma, new THREE.MeshStandardMaterial({ map: immagine('biglietto'), roughness: .88, side: THREE.DoubleSide }));
}

// Dove stanno: sparsi, ognuno in un punto dove una cosa resta davvero. su: il pezzo del pianoforte che li regge; altrimenti y e' l'altezza da terra
export const OGGETTI = [
  { id: 'loira', nome: 'Orléans', crea: sasso, scala: 1.05, su: 'mobile_blocchetto_sx', posto: [-.643, .246, .3] },              // sul legno piatto accanto al primo tasto
  { id: 'shanghai', nome: 'Shanghai', leggera: true, crea: foglia, scala: 1.1, su: 'sgabello_cuscino', posto: [.075, .585, -.6] },                                // caduta sullo sgabello
  { id: 'pescara', nome: 'Pescara', crea: conchiglia, scala: .92, y: .8003, posto: [.7185, .236, .25] },                              // in cima al bracciolo destro, che li' e' piatto
  { id: 'torino', nome: 'Torino', crea: biglietto, scala: 1, y: .4235, posto: [-.1, .746, .1] },                                 // sotto il cuscino dello sgabello, che lo tiene fermo
];

// Si vedono soltanto nei Mondi: arrivano uno alla volta, dall'alto, quando attorno e' tutto bianco; il biglietto esce da sotto il cuscino
export function creaOggetti({ modello, cam, poco, posato = () => {} }) {
  const insieme = new THREE.Group(), SU = new THREE.Vector3(0, 1, 0), LATO = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), box = new THREE.Box3(); let voluti = false, da = 0; insieme.visible = false;
  // c: quanto e' arrivato, da 0 a 1
  const oggetti = OGGETTI.map(o => { const g = o.crea(); g.name = 'oggetto_' + o.id; g.scale.setScalar(o.scala); insieme.add(g); g.material.transparent = true; box.setFromObject(g); return { ...o, oggetto: g, casa: new THREE.Vector3(), verso: new THREE.Quaternion(), raggio: box.getSize(v).length() / 2, alto: (box.max.y - box.min.y) / 2, salto: 0, c: 0 }; });
  for (const o of oggetti) { const [x, z, verso] = o.posto; o.casa.set(x, o.su ? box.setFromObject(modello.getObjectByName(o.su)).max.y + .0002 : o.y, z); o.verso.setFromAxisAngle(SU, verso); metti(o); }
  function metti(o) {
    const g = o.oggetto, c = o.c, k = 1 - c * c; g.position.copy(o.casa); g.quaternion.copy(o.verso); g.material.opacity = stringi(c * 2.2); g.visible = c > 0; if (c === 1) return;
    if (o.id === 'torino') g.position.z -= .07 * (1 - sfuma(0, 1, c)); else { g.position.y += (o.leggera ? .34 : .2) * (o.leggera ? 1 - c : k); if (o.leggera) { g.position.x += .05 * Math.sin(c * 9) * (1 - c); g.quaternion.multiply(q.setFromAxisAngle(LATO, Math.sin(c * 11) * .5 * (1 - c))); } }
  }
  const visto = o => insieme.visible && o.c > .95;
  function dove(o) { v.copy(o.casa).setY(o.casa.y + (o.id === 'torino' ? -.02 : o.alto)); if (o.id === 'torino') v.z += .035; const lontano = v.distanceTo(cam.position); v.project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, r: o.raggio / lontano / (2 * Math.tan(cam.fov * Math.PI / 360)) * innerHeight, davanti: v.z < 1 }; }
  return {
    insieme, oggetti, di: id => oggetti.find(o => o.id === id), dove,
    // l'oggetto sotto il cursore o il dito: sono piccoli, quindi col dito basta andarci vicino
    sotto(e) { let scelto = null, meno = 1; for (const o of oggetti) { if (!visto(o)) continue; const p = dove(o), d = Math.hypot(e.clientX - p.x, e.clientY - p.y) / Math.max(p.r * .8 + (e.pointerType === 'mouse' ? 4 : 8), e.pointerType === 'mouse' ? 12 : 27); if (p.davanti && d < meno) { meno = d; scelto = o; } } return scelto; },
    muovi(o) { if (!poco.matches && !o.salto && o.c === 1) o.salto = 1e-4; },  // toccato: un piccolo sussulto, poi torna fermo dov'era
    mostra(si) { if (si !== voluti) { voluti = si; da = 0; } },
    passo(dt) {                                                               // true se qualcosa si e' mosso
      let mosso = false; da += dt;
      oggetti.forEach((o, i) => { const meta = +voluti; if (o.c === meta) return; mosso = true; const era = o.c; if (poco.matches) o.c = meta; else if (!voluti) { o.c = Math.max(0, o.c - dt / .3); o.salto = 0; } else if (da > i * .3) o.c = Math.min(1, o.c + dt / (o.leggera ? 1.5 : .5)); metti(o); if (o.c === 1 && era < 1) posato(o); });
      if (mosso) insieme.visible = oggetti.some(o => o.c > 0);
      for (const o of oggetti) { if (!o.salto) continue; mosso = true; const piano = o.id === 'torino' || o.leggera; o.salto += dt / (piano ? 1.1 : .5); const s = Math.min(1, o.salto), g = o.oggetto; if (s >= 1) o.salto = 0;
        if (piano) { const k = Math.sin(s * 22) * (1 - s) ** 2; g.position.copy(o.casa); if (o.leggera) g.position.y += .035 * Math.sin(Math.PI * Math.min(1, s * 1.6)) * (1 - s); g.quaternion.copy(o.verso).multiply(q.setFromAxisAngle(o.leggera ? LATO : SU, k * (o.leggera ? .35 : .09))); }      // carta e foglia tremano
        else { const h = s < .6 ? Math.sin(s / .6 * Math.PI) * .012 : Math.abs(Math.sin((s - .6) / .4 * Math.PI)) * .0025; g.position.copy(o.casa); g.position.y += h; g.quaternion.copy(o.verso).multiply(q.setFromAxisAngle(LATO, Math.sin(s * 14) * .12 * (1 - s))); }
        if (!o.salto) { g.position.copy(o.casa); g.quaternion.copy(o.verso); } } return mosso;
    },
  };
}
