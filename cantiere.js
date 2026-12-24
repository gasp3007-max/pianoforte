// In cantiere: lo stesso pianoforte, da una parte finito e dall'altra ancora disegno. Il confine e' un piano verticale che si trascina: di qua il legno tagliato, di la' le linee del modello, con la meccanica che si vede attraverso il pannello.
import * as THREE from 'three';
import { creaCarta, davanti, morbido, stringi } from './carta.js';
import { SUL_LEGGIO } from './leggio.js';
import { creaLinee } from './linee.js';
import { creaSchizzo } from './schizzo.js';

export const TEMPO = 3.6;                                                     // secondi per arrivare
const FINITO = .86, FINE = .8, LARGO = .142, ALTO = .19, RIPIANO = .1525, POSTI = [-.262, 0, .262], PUNTI = [900, 1204], INCHIOSTRO = '#241d18';
const TRASPARENTI = /^(pannello_|mobile_retro|mobile_fondo)/;                 // nel disegno non coprono quello che c'e' dietro
const LEGNO = 0x9a7448, SEZIONI = { mogano: 0x7a4226, scala_metronomo: 0xb98f4a, nero_lucido: LEGNO, nero_tasti: LEGNO, bianco_tasti: 0xc9a878, pelle_nera: 0xb9ab8c };      // la lacca e' solo una pelle: sotto c'e' il legno
const LETTERE = '"Segoe UI Variable Display", "Segoe UI", "Avenir Next", Avenir, "Helvetica Neue", Roboto, "Noto Sans", sans-serif';

function scrivi({ titolo, testo, vuoto }) {                                     // un foglietto: il titolo e il testo, grande quanto ci sta
  const c = document.createElement('canvas'); [c.width, c.height] = PUNTI; const g = c.getContext('2d'), [W, H] = PUNTI, m = 92; g.fillStyle = '#f5f0e5'; g.fillRect(0, 0, W, H); g.fillStyle = INCHIOSTRO; g.textBaseline = 'alphabetic';
  g.font = `300 88px ${LETTERE}`; g.fillText(titolo, m, 178, W - 2 * m); const spazio = H - 270 - m, largo = W - 2 * m - (vuoto ? 72 : 0); let righe, corpo = 50;
  for (; corpo > 24; corpo -= 2) { g.font = `400 ${corpo}px ${LETTERE}`; righe = testo.flatMap((t, i) => { const l = i ? [null, ''] : ['']; for (const p of t.split(/\s+/)) { const prova = l.at(-1) ? `${l.at(-1)} ${p}` : p; if (l.at(-1) && g.measureText(prova).width > largo) l.push(p); else l[l.length - 1] = prova; } return l; }); if (righe.reduce((s, r) => s + (r === null ? .6 : 1.45), 0) * corpo < spazio - (vuoto ? 80 : 0)) break; }
  if (vuoto) { const alto = righe.length * corpo * 1.45 + 72; g.strokeStyle = INCHIOSTRO; g.lineWidth = 3; g.setLineDash([16, 13]); g.strokeRect(m, 262, W - 2 * m, alto); g.setLineDash([]); g.font = `italic 400 ${corpo}px ${LETTERE}`; }
  let y = 262 + corpo + (vuoto ? 36 : 0); for (const r of righe) { if (r === null) { y += corpo * .6; continue; } g.fillText(r, m + (vuoto ? 36 : 0), y); y += corpo * 1.45; } return c;
}

export function creaCantiere({ renderer, cam, modello, gruppi, metronomo, leggio, lavori, sole, poco, telefono, respiro, compila }) {
  const taglio = new THREE.Plane(new THREE.Vector3(-1, 0, 0), FINITO), confine = { value: FINITO }, alone = { value: new THREE.Vector3(-1e4, -1e4, 0) }, disegno = new THREE.Scene(), sezioni = new THREE.Group(), insieme = new THREE.Group(), q = new THREE.Quaternion(), v = new THREE.Vector3(), LATO = new THREE.Vector3(1, 0, 0), AVANTI = new THREE.Vector3(0, 0, 1); insieme.name = 'cantiere'; insieme.visible = sezioni.visible = false; insieme.add(sezioni);
  const schizzo = creaSchizzo({ poco, sole }); insieme.add(schizzo.insieme);
  let k = 0, scelto = .045, x = .045, linee = null, arriva = null, tempo = 0, preso = null;                  // scelto: dove l'utente ha portato il confine; x: dove sta arrivando

  // ------------------------------------------------ il taglio, il fantasma, le linee
  const VERTICE = `#include <common>
    #include <batching_pars_vertex>
    varying vec3 qui; void main() {
    #include <batching_vertex>
    vec4 w = batchingMatrix * vec4(position, 1.); qui = w.xyz; w = modelViewMatrix * w; gl_Position = projectionMatrix * w; }`;
  const shader = (extra, frammento, altro = {}) => new THREE.ShaderMaterial({ ...extra, uniforms: { confine, alone, ...altro }, vertexShader: VERTICE, fragmentShader: `uniform float confine; uniform vec3 alone; varying vec3 qui; ${frammento}` });      // alone: il cerchio attorno al cursore dove anche la parte finita e' trasparente (centro e raggio, in punti dell'immagine)
  const fondo = shader({ side: THREE.DoubleSide, colorWrite: false }, 'void main() { if (qui.x < confine && distance(gl_FragCoord.xy, alone.xy) > alone.z) discard; gl_FragColor = vec4(0.); }');
  const velo = shader({ side: THREE.DoubleSide, transparent: true, depthWrite: false }, `void main() { float r = distance(gl_FragCoord.xy, alone.xy), f = fwidth(qui.x), oltre = step(confine, qui.x); if (oltre < .5 && r > alone.z) discard; float orlo = oltre * (1. - smoothstep(.4, 1.5, (qui.x - confine) / max(f, 1e-6))) * smoothstep(1e-4, 4e-4, f), dentro = alone.z - r;
    float cerchio = (1. - oltre) * (.8 * smoothstep(0., 1.2, dentro) * (1. - smoothstep(1.2, 2.8, dentro)) + .16 * pow(clamp(r / max(alone.z, 1.), 0., 1.), 7.)); gl_FragColor = mix(vec4(.012, .016, .02, .4), vec4(1.), max(orlo, cerchio)); }`);
  const copia = (b, materiale, ordine) => { const c = Object.create(b); c.material = materiale; c.renderOrder = ordine; c.castShadow = false; c.parent = null; return c; };                     // lo stesso gruppo di pezzi con un altro materiale, senza occupare altra memoria
  const nascosti = gruppi.copie.filter(({ o }) => { for (let p = o; p; p = p.parent) if (TRASPARENTI.test(p.name)) return true; return false; });
  function costruisci() {
    disegno.children = [...gruppi.gruppi.map(b => copia(b, fondo, 0)), ...gruppi.gruppi.map(b => copia(b, velo, 1)), linee.linee];
    sezioni.children = gruppi.gruppi.map(b => { const colore = new THREE.Color(SEZIONI[b.name] ?? (b.material.map ? LEGNO : b.material.color.getHex())); return copia(b, shader({ side: THREE.BackSide }, 'uniform vec3 colore; void main() { if (qui.x > confine || distance(gl_FragCoord.xy, alone.xy) < alone.z) discard; gl_FragColor = vec4(colore * .8, 1.); }', { colore: { value: colore } }), 1); });
  }
  const prepara = () => arriva ??= (async () => { linee = await creaLinee({ copie: gruppi.copie, quote: righe, confine, alone, telefono, respiro }); await schizzo.carica().catch(e => console.warn('schizzo:', e)); await respiro(); costruisci(); misura(); linee.segui(); await scalda(); pronte = true; })();
  let pronte = false;
  // i materiali tagliati dal confine sono altri programmi: si preparano prima, mentre si guarda il prato, cosi' entrando non c'e' uno scatto
  async function scalda() { taglia(true); insieme.visible = sezioni.visible = true; const nate = [compila([gruppi.insieme, insieme]), compila([disegno])]; insieme.visible = !!k; sezioni.visible = false; if (!k) taglia(false); await Promise.all(nate); if (k) return;
    const prova = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); taglia(true); insieme.visible = sezioni.visible = metronomo.insieme.visible = true; schizzo.insieme.visible = schizzo.pronto; for (const f of fogli) f.carta.insieme.visible = true; const era = leggio.aperto; leggio.posa(1); gruppi.aggiorna(); renderer.shadowMap.needsUpdate = true;      // un disegno di prova, minuscolo e fuori dallo schermo: tutto passa alla scheda grafica adesso
    renderer.setRenderTarget(prova); renderer.render(insieme.parent, cam); renderer.render(disegno, cam); renderer.setRenderTarget(null); prova.dispose(); leggio.posa(era); insieme.visible = sezioni.visible = metronomo.insieme.visible = schizzo.insieme.visible = false; taglia(false); gruppi.aggiorna(); renderer.shadowMap.needsUpdate = true; }
  const misura = () => { const p = renderer.getPixelRatio(); linee?.misura(innerWidth * p, innerHeight * p, p); };
  const materiali = new Set(gruppi.gruppi.map(b => b.material)); modello.getObjectByName('leggio_aperto').traverse(o => { if (o.isMesh) materiali.add(o.material); });      // le cernierine del leggio aperto si disegnano a parte
  // dentro l'alone la parte finita non si disegna, e si vede il disegno che c'e' dietro. Solo mentre c'e' il taglio: fuori da questa stanza i materiali restano quelli di sempre
  for (const m of materiali) { const era = m.onBeforeCompile, chiave = m.customProgramCacheKey.call(m); m.onBeforeCompile = function (s, r) { era.call(this, s, r); s.uniforms.alone = alone; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#if NUM_CLIPPING_PLANES > 0\nuniform vec3 alone;\n#endif').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n#if NUM_CLIPPING_PLANES > 0\nif (distance(gl_FragCoord.xy, alone.xy) < alone.z) discard;\n#endif'); }; m.customProgramCacheKey = () => 'alone ' + chiave; m.needsUpdate = true; }
  function taglia(si) { renderer.localClippingEnabled = si; for (const m of materiali) { m.clippingPlanes = si ? [taglio] : null; m.clipShadows = si; } }

  // ------------------------------------------------ i foglietti
  const fogli = lavori.slice(0, 3).map((lavoro, i) => { const c = creaCarta({ largo: LARGO, alto: ALTO, colonne: 10, righe: 12 }), t = new THREE.CanvasTexture(scrivi(lavoro)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); for (const [j, f] of c.facce.entries()) { c.stampa(j, t); f.renderOrder = 8 + j; } c.facce[1].material.map = c.facce[1].material.emissiveMap = null; c.facce[0].castShadow = true; c.insieme.name = 'foglietto'; insieme.add(c.insieme); return { i, lavoro, carta: c, mano: 0, alza: 0, casa: new THREE.Vector3() }; });
  for (const f of fogli) { f.casa.set(POSTI[f.i + (fogli.length === 1 ? 1 : 0)], (ALTO / 2 - RIPIANO), .0008).applyQuaternion(SUL_LEGGIO.giro).add(SUL_LEGGIO.pos); f.casa.x = POSTI[f.i]; }
  let letto = null, sopra = null; const TAGLIO = [[0, -.3], [1.22, -.3], [1.22, .02], [.76, .02], [.76, .3], [.62, .3], [.62, .02], [0, .02]];      // il profilo del pianoforte visto di lato: altezza e profondita'
  const lente = { x: 0, y: 0, k: 0, su: null, raggio: 0 };                       // l'alone: dove, quanto e' aperto, e chi lo tiene (il cursore o il dito)
  const inMano = () => { const W = innerWidth, H = innerHeight, r = LARGO / ALTO, h = Math.min(H * .72, W * .88 / r); return { x: W / 2, y: H * .47, h }; };
  const raggio = new THREE.Raycaster(), mira = new THREE.Vector2(), inverso = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3(), piano = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.1), punta = e => { raggio.setFromCamera(mira.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); };
  const schermo = p => { v.copy(p).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, angolo = new THREE.Vector3();

  // le misure vere del mobile, come le quote di un disegno
  const QUOTE = [[[-.75, 1.52, .0], [.75, 1.52, .0], [0, 1, 0]], [[.87, .0, .0], [.87, 1.2, .0], [1, 0, 0]]], righe = []; for (const [a, b, n] of QUOTE) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), N = new THREE.Vector3(...n).multiplyScalar(.022); righe.push(A, B); for (const p of [A, B]) righe.push(p.clone().sub(N), p.clone().add(N)); }

  return {
    insieme, prepara, misura, fogli, taglio, get pronto() { return pronte; }, get k() { return k; }, get confine() { return confine.value; }, get scelto() { return scelto; }, get letto() { return letto; }, get mano() { return Math.max(0, ...fogli.map(f => f.mano)); }, get quante() { return linee?.quante; },
    get quote() { return k > .97 ? QUOTE.map(([a, b]) => [.5, 1].flatMap(q => schermo(angolo.set(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2])))) : null; },
    schizzo, lente, guarda(e) { lente.su = e; },
    sistema() { schizzo.sistema(cam); },
    leggi(f) { letto = f; }, porta(q) { scelto = stringi(-FINE, FINE, q); },
    // il confine sotto il dito: la faccia tagliata, con la sua forma vera (il mobile e la tastiera che sporge), e un margine attorno
    presa(e, margine) {
      if (k < 1 || letto) return false; const p = TAGLIO.map(([y, z]) => schermo(angolo.set(confine.value, y, z))), { clientX: a, clientY: b } = e; let dentro = false, meno = 1e9;
      p.forEach(([x, y], i) => { const [u, w] = p[(i + 1) % p.length], s = stringi(0, 1, ((a - x) * (u - x) + (b - y) * (w - y)) / ((u - x) ** 2 + (w - y) ** 2 || 1)); meno = Math.min(meno, Math.hypot(a - x - (u - x) * s, b - y - (w - y) * s)); if (y > b !== w > b && a < (u - x) * (b - y) / (w - y) + x) dentro = !dentro; }); return dentro || meno < margine;
    },
    etichetta(f) { const [x, y] = schermo(angolo.set(0, -ALTO / 2, 0).applyMatrix4(f.carta.insieme.matrixWorld)); return [x, y]; }, get sopra() { return letto ? null : sopra; }, set sopra(f) { sopra = f; },
    prendi(e) { punta(e); preso = raggio.ray.intersectPlane(piano, o) ? scelto - o.x : null; }, trascina(e) { punta(e); if (preso !== null && raggio.ray.intersectPlane(piano, o)) this.porta(o.x + preso); }, molla() { preso = null; },
    sotto(e) {                                                                // il foglietto sotto il dito, o niente
      if (k < 1) return null; if (letto) { const r = inMano(); return Math.abs(e.clientX - r.x) < r.h * LARGO / ALTO / 2 && Math.abs(e.clientY - r.y) < r.h / 2 ? letto : null; }
      punta(e); const m = e.pointerType === 'mouse' ? 0 : .012; for (const f of fogli) { inverso.copy(f.carta.insieme.matrixWorld).invert(); o.copy(raggio.ray.origin).applyMatrix4(inverso); d.copy(raggio.ray.direction).transformDirection(inverso); const t = -o.z / d.z; if (t > 0 && Math.abs(o.x + d.x * t) < LARGO / 2 + m && Math.abs(o.y + d.y * t) < ALTO / 2 + m) return f; } return null;
    },
    // a che punto e' l'arrivo, da 0 (prato) a 1
    posa(nuovo) {
      if (nuovo === k) return; const era = k; k = nuovo; const c = !!k; if (c !== !!era) { insieme.visible = c; taglia(c); if (c) schizzo.ricomincia(); else { letto = null; for (const f of fogli) f.mano = 0; schizzo.insieme.visible = false; lente.k = alone.value.z = 0; confine.value = taglio.constant = FINITO; } }
      leggio.posa(stringi(0, 1, (k * TEMPO - 1.3) / .8));
    },
    passo(dt, { suona, tic, vicino, veloce }) {                               // vero se servono ombre nuove
      if (!k) { metronomo.passo(dt, { k: 0 }); return false; } tempo += dt; const s = k * TEMPO, entra = morbido(stringi(0, 1, (s - 1.3) / 2)), segue = 1 - Math.exp(-dt * (poco.matches ? 1e3 : 14)); x += (scelto - x) * segue; if (Math.abs(scelto - x) < 1e-5) x = scelto;
      const era = confine.value; confine.value = taglio.constant = FINITO + (x - FINITO) * entra; sezioni.visible = !!linee && confine.value < FINITO - .001; let mosso = era !== confine.value;
      metronomo.passo(dt, { k: stringi(0, 1, (s - 1.5) / .75), suona, fermo: poco.matches || k < 1, tic }); if (k < 1) mosso = true;
      for (const f of fogli) {
        const giu = stringi(0, 1, (s - 1.9 - f.i * .28) / 1.05), meta = +(f === letto), eraMano = f.mano, e = 1 - (1 - giu) ** 2.2; f.mano = poco.matches ? meta : stringi(0, 1, f.mano + Math.sign(meta - f.mano) * Math.min(Math.abs(meta - f.mano), dt / .75)); f.alza += ((f === sopra && !letto && giu === 1 ? 1 : 0) - f.alza) * segue;
        const g = f.carta.insieme, m = morbido(f.mano), arco = Math.sin(Math.PI * m); g.visible = giu > 0; g.position.copy(f.casa); g.quaternion.copy(SUL_LEGGIO.giro); g.scale.setScalar(1); g.position.y += .5 * (1 - e) + .006 * f.alza; g.position.z += .16 * (1 - e) + .012 * f.alza; if (giu < 1) g.quaternion.multiply(q.setFromAxisAngle(AVANTI, .5 * (1 - e) * Math.sin(giu * 8 + f.i * 2))).multiply(q.setFromAxisAngle(LATO, .5 * (1 - e)));
        if (m > 0) { const p = davanti(cam, inMano(), ALTO, poco.matches ? 0 : tempo); g.position.lerp(p.pos, m); g.position.y += .03 * arco; g.quaternion.slerp(p.giro, m); g.scale.setScalar(1 + (p.scala - 1) * m); }
        for (const c of f.carta.facce) c.renderOrder = m > 0 ? 20 : 8; f.carta.piega(tempo, .04 + .35 * arco + .4 * (1 - e), .04); f.carta.illumina(m, 1); if (m > 0) for (const c of f.carta.facce) c.material.emissiveIntensity *= 1.25; if (giu < 1 || eraMano !== f.mano) mosso = true;
      }
      schizzo.passo(dt, { giu: stringi(0, 1, (s - 2.1) / 1.3), cam, tempo });
      { const e = k === 1 && !letto && preso === null ? lente.su : null, W = innerWidth, H = innerHeight, p = renderer.getPixelRatio(); lente.k = poco.matches ? +!!e : stringi(0, 1, lente.k + (e ? dt / .35 : -dt / .28));      // si apre dove arriva il cursore, lo segue con un filo di ritardo, e si richiude
        if (e) { const col = e.pointerType !== 'mouse', y = e.clientY - (col ? 48 : 0), f = lente.k < .05 || poco.matches ? 1 : 1 - Math.exp(-dt * 24); lente.x += (e.clientX - lente.x) * f; lente.y += (y - lente.y) * f; lente.raggio = Math.min(W, H) * (col ? .2 : .13); }      // col dito sta un po' piu' in alto: il dito non copre quello che si guarda
        alone.value.set(lente.x * p, (H - lente.y) * p, lente.raggio * p * morbido(lente.k)); }
      if (linee) linee.uniformi.quote.value = .85 * stringi(0, 1, (k - .84) / .16) * (1 - stringi(0, 1, vicino * 3)) * (1 - this.mano); return mosso;
    },
    // il disegno sopra la scena: prima quanto e' lontana ogni superficie, poi un velo scuro, poi le linee che restano in vista
    get disegno() { return k && linee && confine.value < FINITO - .001 ? disegno : null; },
    disegna(fai) { linee.segui(); for (const c of nascosti) if (c.v) c.b.setVisibleAt(c.id, false); renderer.autoClear = false; fai(disegno); renderer.autoClear = true; for (const c of nascosti) if (c.v) c.b.setVisibleAt(c.id, true); },
  };
}
