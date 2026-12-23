// La carta: un foglio con due facce che si piega e si legge con qualunque luce. La usano lo spartito e i biglietti con le dediche.
import * as THREE from 'three';

export const LARGO = .23, ALTO = .305;                                      // metri, come uno spartito vero
const DISTANZA = .5, SU = new THREE.Vector3(0, 1, 0), LATO = new THREE.Vector3(1, 0, 0), TINTA = new THREE.Color(0xfff6e6);      // DISTANZA: metri davanti agli occhi quando e' in mano
export const morbido = k => k * k * (3 - 2 * k), stringi = (a, b, x) => Math.min(b, Math.max(a, x));

// com'e' appoggiato un foglio: [x, altezza, z, verso, inclinazione], girato verso chi guarda
export const appoggio = ([x, y, z, verso, inclina = .42]) => ({ pos: new THREE.Vector3(x, y, z), giro: new THREE.Quaternion().setFromAxisAngle(SU, verso).multiply(new THREE.Quaternion().setFromAxisAngle(LATO, -Math.PI / 2 + inclina)), scala: 1 });
export const copia = a => ({ pos: a.pos.clone(), giro: a.giro.clone(), scala: a.scala });
// a che altezza si ferma un foglio steso li': tocca le parti piu' alte della superficie, e si piega appena sopra quelle poche che sporgono di piu'
export function riposa([x, , z, verso, inclina = 0], altezza) {
  const { pos, giro } = appoggio([x, 0, z, verso, inclina]), v = new THREE.Vector3(), l = [];
  for (let i = 0; i <= 16; i++) for (let j = 0; j <= 20; j++) { v.set((i / 16 - .5) * LARGO, (j / 20 - .5) * ALTO, 0).applyQuaternion(giro).add(pos); l.push(altezza(v.x, v.z) - v.y); }
  l.sort((a, b) => a - b); return [x, l[Math.floor(l.length * .9)] + .002, z, verso, inclina];
}
// una pagina di spartito, pronta per la scheda grafica
export const pagina = (renderer, immagine) => new THREE.TextureLoader().loadAsync(new URL(immagine, import.meta.url).href).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); renderer.initTexture(t); return t; });
export function bianca() { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }

export function creaCarta({ largo, alto, colonne = 16, righe = 22 }) {
  const insieme = new THREE.Group(), forma = new THREE.PlaneGeometry(largo, alto, colonne, righe), p = forma.attributes.position, fermo = p.array.slice(); insieme.visible = false;
  const retro = new THREE.BufferGeometry(); retro.setIndex(forma.index); retro.setAttribute('position', p); retro.setAttribute('normal', forma.attributes.normal);
  const uv = forma.attributes.uv.clone(); for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); retro.setAttribute('uv', uv);
  const facce = [forma, retro].map((g, i) => {
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: .92, transparent: true, side: i ? THREE.BackSide : THREE.FrontSide, emissive: 0xfff5e8, emissiveIntensity: 0 }));
    m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}; m.renderOrder = 20; insieme.add(m); return m;      // 20: dopo la luce delle corde, che altrimenti gli passa davanti
  });
  const punto = new THREE.Vector3(), su = new THREE.Vector3(), inverso = new THREE.Quaternion();
  return {
    insieme, facce,
    stampa(i, t) { facce[i].material.map = facce[i].material.emissiveMap = t; },
    // si piega sempre lungo una direzione sola, come fa davvero, piu' un angolo che si alza
    piega(tempo, forte, angolo) {
      const a = p.array; for (let i = 0; i < a.length; i += 3) {
        const x = fermo[i] / largo, y = fermo[i + 1] / alto, d = x * .8 + y * .6, c = Math.max(0, x * .9 + y * .8 - .28);
        a[i] = fermo[i]; a[i + 1] = fermo[i + 1]; a[i + 2] = largo * (forte * (.13 * Math.sin(d * 5.2 - tempo * 6.1) + .05 * Math.sin(d * 9.5 - tempo * 9.3)) + .035 * Math.cos(x * 3) + angolo * c * c * 1.1);
      } p.needsUpdate = true; forma.computeVertexNormals();
    },
    // nessun punto scende sotto la superficie: dove il foglio la incontra, la segue. Da chiamare dopo piega()
    appoggia(pos, giro, altezza, aria = .0015) {
      const a = p.array; su.copy(SU).applyQuaternion(inverso.copy(giro).invert()); let tocca = false;
      for (let i = 0; i < a.length; i += 3) { punto.set(a[i], a[i + 1], a[i + 2]).applyQuaternion(giro).add(pos); const d = altezza(punto.x, punto.z) + aria - punto.y; if (d > 0) { a[i] += su.x * d; a[i + 1] += su.y * d; a[i + 2] += su.z * d; tocca = true; } }
      if (tocca) forma.computeVertexNormals();
    },
    svela(k) { for (const m of facce) { m.material.opacity = k; m.visible = k > .004; } },                                          // k: 1 si vede, 0 sparito
    illumina(mano, bianco = 1) { for (const m of facce) { m.material.emissiveIntensity = .66 * mano; m.material.color.copy(TINTA).multiplyScalar(bianco * (1 - mano) + .18 * mano); } },      // mano: 1 in mano, 0 nel prato; bianco: meno di 1 sotto una luce forte
  };
}

// dove deve stare un foglio alto "alto" metri per occupare un rettangolo dello schermo: { x, y } il centro e h l'altezza, in punti
const fuori = new THREE.Vector3(), basso = new THREE.Vector3(), q = new THREE.Quaternion();
export function davanti(cam, r, alto, tempo = 0) {
  const punto = (x, y, o) => { o.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(cam).sub(cam.position); return o.multiplyScalar(DISTANZA / o.dot(fuori)).add(cam.position); };
  fuori.set(0, 0, -1).applyQuaternion(cam.quaternion); const cima = punto(r.x, r.y - r.h / 2, new THREE.Vector3()); punto(r.x, r.y + r.h / 2, basso);
  const scala = cima.distanceTo(basso) / alto, giro = cam.quaternion.clone(); if (tempo) giro.multiply(q.setFromAxisAngle(SU, .05 * Math.sin(tempo * .7))).multiply(q.setFromAxisAngle(LATO, .02 * Math.sin(tempo * .9 + 1)));
  return { pos: cima.add(basso).multiplyScalar(.5), giro, scala };
}
