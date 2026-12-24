// Una tavoletta da disegno appoggiata nell'erba: sul foglio una matita traccia il pianoforte, un tratto dopo l'altro. I tratti vengono dal modello (strumenti/prepara-schizzo.mjs).
import * as THREE from 'three';
import { morbido, stringi } from './carta.js';

const TAVOLA = [.56, .49, .014], FOGLIO = [.5, .43], META = .2, RIALZO = .13, INCLINA = .5, BORDO = -.232;      // metri; META: mezzo disegno; RIALZO: quanto il bordo basso sta sopra la terra; BORDO: il listello su cui si posa la matita
const PRENDE = .9, POSA = 1, ASPETTA = 14, SBIADISCE = 1.6, SVELTA = 7;                                         // secondi; SVELTA: quanto accelera se la si tocca
const caso = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

function venature() {                                                           // il compensato chiaro della tavoletta
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#b48d60'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 150; i++) { const y = caso(i) * 256, a = 2 + caso(i + 300) * 5; g.strokeStyle = `rgb(${caso(i + 600) > .5 ? '92 60 30' : '222 186 140'} / ${.05 + caso(i + 900) * .13})`; g.lineWidth = .6 + caso(i + 50) * 2.2; g.beginPath(); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * .011 + caso(i + 70) * 6) * a); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function creaMatita() {                                                         // sei facce, il legno temperato, la mina. La punta sta nell'origine
  const NERO = [.012, .012, .014], LEGNO = [.56, .33, .16], MINA = [.03, .03, .034], ORO = [.5, .33, .12], giri = [[0, 0, MINA], [.0009, .0035, MINA], [.0009, .0035, LEGNO], [.0046, .024, LEGNO], [.0046, .024, NERO], [.0046, .178, NERO], [.0046, .178, ORO], [.0046, .183, ORO], [.0046, .183, NERO], [.0046, .19, NERO], [0, .191, NERO]];
  const g = new THREE.LatheGeometry(giri.map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed(), p = g.attributes.position, colori = []; for (let t = 0; t < p.count; t += 3) { const m = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3, k = m < .0035 ? MINA : m < .024 ? LEGNO : m > .178 && m < .183 ? ORO : NERO; colori.push(...k, ...k, ...k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colori, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .38 }));
}

export function creaSchizzo({ poco, sole }) {
  const insieme = new THREE.Group(), v = new THREE.Vector3(), q = new THREE.Quaternion(), casa = { pos: new THREE.Vector3(), giro: new THREE.Quaternion(), scala: 1 }; insieme.name = 'tavoletta'; insieme.visible = false;
  const legno = new THREE.MeshStandardMaterial({ map: venature(), roughness: .72, emissive: 0x6b4522, emissiveIntensity: .16 }), pezzo = ([x, y, z], [a, b, c], materiale = legno) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), materiale); m.position.set(a, b, c); insieme.add(m); return m; };
  pezzo(TAVOLA, [0, 0, -TAVOLA[2] / 2]); pezzo([TAVOLA[0], .012, .026], [0, BORDO - .006, .012]);
  for (const x of [-.21, .21]) pezzo([.022, .34, .016], [x, -.24, -TAVOLA[2] - .008]); { const alto = .24, g = pezzo([.022, .72, .014], [0, 0, 0]); g.rotation.x = INCLINA + .42; g.position.set(0, alto, -TAVOLA[2] - .01).sub(v.set(0, .36, 0).applyEuler(g.rotation)); }      // due gambe davanti e una dietro
  const foglio = new THREE.Mesh(new THREE.PlaneGeometry(...FOGLIO), new THREE.MeshStandardMaterial({ color: 0xf3e9d5, roughness: .95, emissive: 0xffe2b8, emissiveIntensity: .3 })); foglio.position.z = .0007; insieme.add(foglio);
  const nastro = new THREE.MeshStandardMaterial({ color: 0xd9c79c, roughness: .9, transparent: true, opacity: .82, depthWrite: false }); for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.062, .02), nastro); m.position.set(x * FOGLIO[0] / 2, y * FOGLIO[1] / 2, .0013); m.rotation.z = -x * y * .78 + .06 * x; m.renderOrder = 6; insieme.add(m); }

  // ------------------------------------------------ i tratti: pezzetti di linea che compaiono fino alla lunghezza disegnata
  const u = { fatto: { value: 0 }, resta: { value: 1 }, mini: { value: .0005 } }, tratti = [], punti = []; let linee = null, lungo = 0, fine = 0;
  const materiale = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `uniform float fatto, mini; attribute vec4 capi; attribute vec3 tempi; varying float lato, forza; varying vec2 qui;
      void main() { float k = clamp((fatto - tempi.x) / max(tempi.y - tempi.x, 1e-6), 0., 1.); if (k <= 0.) { gl_Position = vec4(0., 0., 2., 1.); return; }
        vec2 d = normalize(capi.zw - capi.xy + vec2(1e-7, 0.)); float w = max(.00062, mini); lato = position.y; forza = tempi.z * min(1., .4 + .6 * .00062 / w); qui = mix(capi.xy, capi.zw, position.x * k) + d * (position.x - .5) * w * .5 + vec2(-d.y, d.x) * position.y * w * 1.35; gl_Position = projectionMatrix * modelViewMatrix * vec4(qui, .0016, 1.); }`,
    fragmentShader: `uniform float resta; varying float lato, forza; varying vec2 qui; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { gl_FragColor = vec4(vec3(.028, .028, .032), (1. - smoothstep(.35, 1., abs(lato))) * forza * (.62 + .5 * n(qui * 700.)) * resta); }` });      // la grana della carta: la mina non copre tutto uguale
  function usa(dati) {
    const capi = [], tempi = []; let t = PRENDE, prima = null, i = 0;
    for (const d of dati) {
      const p = []; for (let k = 0; k < d.length; k += 2) p.push([d[k] / 2000 * META, d[k + 1] / 2000 * META]);
      const f = [p[0]]; for (let k = 1; k < p.length; k++) { const [a, b] = [p[k - 1], p[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), passi = Math.max(1, Math.round(l / .009)); for (let j = 1; j <= passi; j++) f.push([a[0] + (b[0] - a[0]) * j / passi, a[1] + (b[1] - a[1]) * j / passi]); }
      const trema = (k, fase) => (Math.sin(k * .55 + fase) + .6 * Math.sin(k * 1.31 + fase * 2.3)) * .00042, fase = caso(i++) * 40, m = f.map(([x, y], k) => { const orlo = Math.min(1, k / 3, (f.length - 1 - k) / 3); return [x + trema(k, fase) * orlo, y + trema(k + 9, fase + 3) * orlo]; });      // la mano non e' un righello
      const da = lungo, l0 = punti.length; punti.push([...m[0], lungo]); for (let k = 1; k < m.length; k++) { const l = Math.hypot(m[k][0] - m[k - 1][0], m[k][1] - m[k - 1][1]); if (l < 1e-6) continue; capi.push(...m[k - 1], ...m[k]); tempi.push(lungo, lungo + l, (.72 + .28 * caso(i + 500)) * (k < 2 || k > m.length - 2 ? .8 : 1)); lungo += l; punti.push([...m[k], lungo]); }
      const vola = prima ? Math.hypot(m[0][0] - prima[0], m[0][1] - prima[1]) : 0, giu = t + (prima ? .07 + vola * 1.7 : 0), l = lungo - da, su = giu + Math.max(.07, l / (.34 + .3 * Math.min(1, l / .3))); tratti.push({ giu, su, da, a: lungo, vola, primo: l0, ultimo: punti.length - 1, arriva: prima ? t : 0 }); t = su; prima = m.at(-1);
    }
    fine = t; const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setAttribute('capi', new THREE.InstancedBufferAttribute(new Float32Array(capi), 4)); g.setAttribute('tempi', new THREE.InstancedBufferAttribute(new Float32Array(tempi), 3)); g.instanceCount = tempi.length / 3;
    linee = new THREE.Mesh(g, materiale); linee.frustumCulled = false; linee.renderOrder = 5; insieme.add(linee);
  }

  // ------------------------------------------------ la matita e la sua ombra sul foglio
  const matita = creaMatita(), SU = new THREE.Vector3(0, 1, 0), verso = new THREE.Vector3(), luce = new THREE.Vector3(), punta = new THREE.Vector3(), RIPOSO = { pos: new THREE.Vector3(.13, BORDO + .0046, .0125), giro: new THREE.Quaternion().setFromUnitVectors(SU, v.set(-1, .0, .0)) }, tiene = new THREE.Quaternion(); insieme.add(matita);
  const ombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { quanta: { value: 1 } },
    vertexShader: 'uniform mat4 nella; varying vec2 k, p; void main() { k = vec2(position.x, position.y * 2.); p = (nella * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float quanta; varying vec2 k, p; void main() { if (abs(p.x) > ${(TAVOLA[0] / 2).toFixed(3)} || abs(p.y) > ${(TAVOLA[1] / 2).toFixed(3)}) discard; float largo = mix(.2, .9, k.x), a = (1. - smoothstep(largo * .35, largo, abs(k.y))) * mix(.42, .07, k.x) * (1. - smoothstep(.86, 1., k.x)); gl_FragColor = vec4(.01, .01, .014, a * quanta); }` })); ombra.renderOrder = 7; ombra.material.uniforms.nella = { value: ombra.matrix }; insieme.add(ombra);
  let T = 0, corrente = 0, cursore = 0, svelta = false, sbiadito = 0;
  function ricomincia() { T = corrente = cursore = sbiadito = 0; svelta = false; u.fatto.value = 0; u.resta.value = 1; }
  // dov'e' la punta adesso; z: quanto e' sollevata dal foglio
  function mano(t) {
    while (corrente < tratti.length - 1 && t > tratti[corrente].su) corrente++; const s = tratti[corrente], a = punti[s.primo];
    if (t < s.giu) { const p = corrente ? punti[tratti[corrente - 1].ultimo] : a, k = corrente ? morbido(stringi(0, 1, (t - s.arriva) / (s.giu - s.arriva))) : 1; u.fatto.value = s.da; punta.set(p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k, Math.sin(Math.PI * k) * Math.min(.016, .003 + s.vola * .12)); return; }
    const k = stringi(0, 1, (t - s.giu) / (s.su - s.giu)), l = s.da + (s.a - s.da) * (k * .6 + morbido(k) * .4); u.fatto.value = l; cursore = Math.max(cursore, s.primo); while (cursore < s.ultimo - 1 && punti[cursore + 1][2] < l) cursore++; const p = punti[cursore], n = punti[Math.min(cursore + 1, s.ultimo)], f = n[2] > p[2] ? stringi(0, 1, (l - p[2]) / (n[2] - p[2])) : 0; punta.set(p[0] + (n[0] - p[0]) * f, p[1] + (n[1] - p[1]) * f, 0);
  }
  const ALTEZZA = TAVOLA[1] / 2 * Math.cos(INCLINA) + RIALZO, raggio = new THREE.Raycaster(), mira = new THREE.Vector2(), piano = new THREE.Plane(), normale = new THREE.Vector3(), incontro = new THREE.Vector3(), inverso = new THREE.Matrix4();

  return {
    insieme, casa, ricomincia, get pronto() { return !!linee; }, get fatto() { return lungo ? u.fatto.value / lungo : 0; }, get finito() { return T >= fine; },
    async carica() { if (linee) return; const r = await fetch(new URL('./schizzo.json', import.meta.url)); if (!r.ok) throw new Error('schizzo'); usa(await r.json()); },
    // il posto: nell'erba, dove cade quel punto dello schermo, girata verso chi guarda e un poco verso il pianoforte
    sistema(cam) {
      const dritto = innerWidth < innerHeight, x = dritto ? .5 : .245, y = dritto ? .77 : .75; cam.updateMatrixWorld(); raggio.setFromCamera(mira.set(x * 2 - 1, 1 - y * 2), cam); const { origin: o, direction: d } = raggio.ray, t = Math.min(6, (o.y - ALTEZZA) / Math.max(.05, -d.y)); casa.pos.copy(o).addScaledVector(d, t);
      const pixel = innerHeight / (2 * t * Math.tan(cam.fov * Math.PI / 360)); casa.scala = Math.min(1, innerWidth * (dritto ? .6 : .235) / (TAVOLA[0] * pixel)); casa.pos.y = ALTEZZA - (1 - casa.scala) * TAVOLA[1] / 2 * Math.cos(INCLINA);
      casa.giro.setFromEuler(new THREE.Euler(-INCLINA, Math.atan2(o.x - casa.pos.x, o.z - casa.pos.z) + (dritto ? 0 : .12), 0, 'YXZ'));
    },
    sotto(e, cam) { if (!insieme.visible || !linee) return false; raggio.setFromCamera(mira.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); piano.setFromNormalAndCoplanarPoint(normale.set(0, 0, 1).applyQuaternion(insieme.quaternion), insieme.position); if (!raggio.ray.intersectPlane(piano, incontro)) return false; incontro.applyMatrix4(inverso.copy(insieme.matrixWorld).invert()); return Math.abs(incontro.x) < TAVOLA[0] / 2 && Math.abs(incontro.y) < TAVOLA[1] / 2; },
    tocca() { if (poco.matches) return; if (T >= fine) T = Math.max(T, fine + POSA + ASPETTA); else svelta = !svelta; },                    // mentre disegna: piu' svelta, o di nuovo piano. A disegno finito: un foglio nuovo
    // giu: quanto e' scesa, da 0 a 1
    passo(dt, { giu, cam, tempo }) {
      insieme.visible = giu > 0 && !!linee; if (!insieme.visible) return; const e = 1 - (1 - giu) ** 2.4, g = 1 - e; insieme.position.copy(casa.pos); insieme.position.y += .85 * g; insieme.quaternion.copy(casa.giro); insieme.scale.setScalar(casa.scala); if (g) insieme.quaternion.multiply(q.setFromAxisAngle(v.set(0, 0, 1), .3 * g * Math.sin(giu * 6))); insieme.updateMatrixWorld();
      u.mini.value = .74 * insieme.position.distanceTo(cam.position) * 2 * Math.tan(cam.fov * Math.PI / 360) / (innerHeight * Math.min(2, devicePixelRatio)) / casa.scala;
      if (poco.matches) { T = fine + POSA; u.fatto.value = lungo; u.resta.value = 1; } else if (giu === 1) T += dt * (svelta && T > PRENDE && T < fine ? SVELTA : 1);
      let riposa = 0; if (T < PRENDE) { mano(PRENDE); u.fatto.value = 0; riposa = 1 - morbido(T / PRENDE); } else if (T < fine) mano(T); else { mano(fine); u.fatto.value = lungo; svelta = false; riposa = morbido(stringi(0, 1, (T - fine) / POSA)); const f = T - fine - POSA - ASPETTA; u.resta.value = 1 - stringi(0, 1, f / SBIADISCE); if (f > SBIADISCE + .3 && !poco.matches) ricomincia(); }
      const m = Math.sin(tempo * 1.7) * .03; verso.set(.56 + punta.x * .5 + m, -.46 + punta.y * .5, .7 + m).normalize(); tiene.setFromUnitVectors(SU, verso); matita.position.copy(punta); matita.position.z += .0016; matita.quaternion.copy(tiene); if (riposa) { matita.position.lerp(RIPOSO.pos, riposa); matita.position.z += .05 * Math.sin(Math.PI * riposa); matita.quaternion.slerp(RIPOSO.giro, riposa); }
      // l'ombra: da dove tocca la punta a dove cade quella del fondo della matita
      luce.copy(sole).normalize().applyQuaternion(q.copy(insieme.quaternion).invert()); luce.z = Math.max(.75, luce.z); const cade = (p, z) => [p.x - luce.x / luce.z * z, p.y - luce.y / luce.z * z]; v.set(0, .19, 0).applyQuaternion(matita.quaternion).add(matita.position); const [ax, ay] = cade(matita.position, matita.position.z), [bx, by] = cade(v, v.z), l = Math.hypot(bx - ax, by - ay); ombra.position.set(ax, ay, .0019); ombra.rotation.z = Math.atan2(by - ay, bx - ax); ombra.scale.set(Math.max(l, .001), .034, 1); ombra.updateMatrix(); ombra.material.uniforms.quanta.value = (1 - .8 * riposa) * (1 - stringi(0, 1, matita.position.z / .06));
    },
  };
}
