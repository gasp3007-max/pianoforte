// Suonare i tasti: premi (o scivola) su un tasto e si muove tutta la meccanica di quella nota. I movimenti sono in nota.js.
import * as THREE from 'three';
import { traspare } from './movimento.js';
import { ANGOLI, MINIMO, SMORZATORI, nota, smorza } from './nota.js';

// La corda che vibra e' troppo veloce per l'occhio: si vede un fuso sfocato, largo al centro e fermo agli estremi. Lo stesso qui.
// velo: la stessa corda che traspare, tenue, attraverso la meccanica, perche' i martelletti la coprono quasi tutta.
// Tutte le note stanno in due sole superfici (corda e velo): si disegnano soltanto i pezzi delle note che suonano.
const fuso = velo => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: !velo, blending: velo ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
  uniforms: { suona: { value: Array.from({ length: 88 }, () => new THREE.Vector3()) } },          // per ogni nota: forza, tempo, quanto traspare
  vertexShader: `attribute vec3 lungo; attribute vec4 dove; uniform vec3 suona[88]; varying vec2 q; varying float alto; varying vec3 s;
    void main() { s = suona[int(dove.z + .5)]; vec4 p = modelMatrix * vec4(position, 1.); vec3 l = normalize(mat3(modelMatrix) * lungo), o = normalize(cameraPosition - p.xyz);
      alto = p.y; float largo = ${velo ? '.004' : '.0007'} + dove.w * s.x * (sin(dove.x * 3.14159) + .22 * abs(sin(dove.x * 9.42478)));
      p.xyz += normalize(cross(l, o)) * dove.y * largo; q = dove.xy; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `varying vec2 q; varying float alto; varying vec3 s;
    void main() { float u = min(abs(q.y), 1.), bordo = .5 + .9 * pow(u, 6.), tremolio = .88 + .12 * sin(s.y * 95. + q.x * 14.);
      gl_FragColor = ${velo ? `vec4(vec3(1., .74, .36) * pow(1. - u, 1.5) * s.x * s.z * tremolio * smoothstep(.74, .86, alto) * smoothstep(0., .04, q.x), .55)` : `vec4(mix(vec3(.93, .8, .58), vec3(1., .93, .78), u), bordo * tremolio * (1. - smoothstep(.9, 1., u)) * smoothstep(0., .12, s.x) * .85)`}; }`,
});
function nastri(note) {                                                       // corde: [x, d, z, x, d, z] in cm per ogni corda della nota
  const pos = [], lungo = [], dove = [], passi = 24, P = (x, d, z) => new THREE.Vector3(x / 100, z / 100, (d - 31) / 100);
  for (const x of note) {
    // ampiezza un po' esagerata rispetto al vero (1-2 mm), altrimenti da lontano non si vedrebbe: 4 mm nei bassi, 1 mm negli acuti
    const corde = x.martelletto.userData.corde, ampiezza = .004 * (.25 ** ((x.n - 1) / 87)); x.indici = []; x.dove = (corde[0] + (corde[3] - corde[0]) * .15) / 100;
    for (let c = 0; c < corde.length; c += 6) {
      const a = P(...corde.slice(c, c + 3)), b = P(...corde.slice(c + 3, c + 6)), l = b.clone().sub(a).normalize(), base = pos.length / 3;
      for (let i = 0; i <= passi; i++) for (const lato of [-1, 1]) { pos.push(...a.clone().lerp(b, i / passi).toArray()); lungo.push(...l.toArray()); dove.push(i / passi, lato, x.n - 1, ampiezza); }
      for (let i = 0; i < passi; i++) { const k = base + i * 2; x.indici.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(new Uint16Array(note.reduce((s, x) => s + x.indici.length, 0)), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lungo', new THREE.Float32BufferAttribute(lungo, 3)); g.setAttribute('dove', new THREE.Float32BufferAttribute(dove, 4));
  return [false, true].map(velo => { const m = new THREE.Mesh(g, fuso(velo)); m.raycast = () => {}; m.frustumCulled = false; m.visible = false; m.renderOrder = velo ? 10 : 5; return m; });
}

export function preparaTasti(modello, cam) {
  const frontale = modello.getObjectByName('frontale'), chiuso = frontale.position.y;
  const note = Array.from({ length: 88 }, (_, i) => ({ n: i + 1, attiva: false, t: 0, r: null }));
  modello.traverse(o => {
    const m = /^(tasto|martelletto|cavalletto|smorzatore)_(\d\d)(_[A-G]s?\d)?$/.exec(o.name); if (!m) return;
    note[m[2] - 1][m[1]] = o; if (m[1] === 'martelletto') o.rotation.order = 'YXZ';     // gira nel piano della sua testa, che nei bassi e' obliqua
  });
  const vibra = nastri(note); modello.add(...vibra); let accese = '', luce = 1;                 // luce: quanto si colorano le corde che vibrano
  function vibrano() {
    const vive = note.filter(x => x.corda > .01), quali = vive.map(x => x.n).join(), g = vibra[0].geometry;
    if (quali !== accese) { accese = quali; let k = 0; for (const x of vive) { g.index.array.set(x.indici, k); k += x.indici.length; } g.index.needsUpdate = true; g.setDrawRange(0, k); vibra[0].visible = k > 0; }
    const aperto = !frontale.visible || frontale.position.y > chiuso + .3; vibra[1].visible = vive.length > 0 && aperto;   // il velo non deve attraversare il pannello chiuso
    for (const m of vibra) for (const x of vive) m.material.uniforms.suona.value[x.n - 1].set(x.corda * luce, x.t, traspare(cam.position, x.dove));
  }
  const pedali = { destro: 0, centro: 0, sinistro: 0 }, riposo = nota(1, 0);   // quanto e' giu' ogni pedale, da 0 a 1
  function posa(x, s) {
    x.tasto.rotation.x = ANGOLI.tasto * s.tasto; x.cavalletto.rotation.x = ANGOLI.cavalletto * s.cavalletto; x.martelletto.rotation.x = -x.martelletto.userData.corsa * (s.martello + (1 - s.martello) * .4 * pedali.sinistro);      // il sinistro porta i martelletti piu' vicini alle corde
    if (x.n <= SMORZATORI) x.smorzatore.rotation.x = ANGOLI.smorzatore * Math.max(s.smorzatore, smorza(pedali.destro));      // il destro li stacca tutti
    x.corda = s.corda;
  }
  return {
    posa: (n, s) => posa(note[n - 1], s),
    premi(n) { const x = note[n - 1]; x.attiva = true; x.t = 0; x.r = x.q = null; x.lascia = false; },
    lascia(n) { note[n - 1].lascia = true; },
    // dopo questa chiamata si rimettono a posto anche i pezzi delle note ferme
    pedali(quanto) { let mosso = false; for (const k in pedali) { if (pedali[k] !== quanto[k]) mosso = true; pedali[k] = quanto[k]; } if (mosso) for (const x of note) if (!x.attiva) posa(x, riposo); },
    passo(dt) {
      for (const x of note) {
        if (!x.attiva) continue;
        x.t += dt; if (x.r !== null) x.r += dt; else if (x.lascia && x.t >= MINIMO) x.r = 0;   // anche un tocco brevissimo fa arrivare il martelletto alla corda
        if (x.r !== null && smorza(pedali.destro) < .5) x.q = x.q === null ? 0 : x.q + dt; else if (x.q > 0) x.q = null;
        const s = nota(x.n, x.t, x.r, x.q); posa(x, s.finita ? nota(x.n, 0) : s); if (s.finita) x.attiva = false;
      }
      vibrano();
    },
    luce(k) { luce = k; },
    stato: n => note[n - 1],
  };
}
