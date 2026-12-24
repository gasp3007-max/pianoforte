// Gli spartiti sul palco: uno per brano, tra lo sgabello e le assi. Quello scelto va sul leggio, si apre e il pianoforte lo suona; toccato di nuovo viene davanti agli occhi. Alla fine torna al suo posto.
import * as THREE from 'three';
import { ALTO, LARGO, appoggio, bianca, copia, creaCarta, davanti, morbido, pagina, riposa, stringi } from './carta.js';
import { SUL_LEGGIO } from './leggio.js';

// x, altezza (la da' quello che c'e' sotto), z, verso, inclinazione. Il primo e' sullo sgabello, gli altri nel cerchio di luce
const LARGHI = [[-.03, 0, .59, .3], [-.96, 0, .72, .75], [-1.78, 0, .6, .3], [-1.55, 0, -.08, .95], [-1.36, 0, 1.04, .5], [-2.5, 0, .28, .8], [-2.4, 0, -.5, .35], [-.98, 0, .06, .4]];
const STRETTI = [[-.03, 0, .59, .3], [.72, 0, 2.05, .75], [1.6, 0, 1.95, .4], [1.3, 0, 2.62, .55], [1.95, 0, 2.5, .8], [.2, 0, 1.6, .5], [1.1, 0, 1.55, .3], [2.25, 0, 1.95, .6]];
const SU = new THREE.Vector3(0, 1, 0), LATO = new THREE.Vector3(1, 0, 0), AVANTI = new THREE.Vector3(0, 0, 1);

export function creaSpartiti({ renderer, cam, brani, poco, altezza }) {
  const insieme = new THREE.Group(), vuota = bianca(), raggio = new THREE.Raycaster(), mira = new THREE.Vector2(), inverso = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(); insieme.name = 'spartiti';
  const sotto = (x, z) => Math.max(0, altezza(x, z)), dritto = () => innerWidth < innerHeight; let su = 0, via = false, mossoSu = false, tempo = 0, sopra = null, mosso = false, vicinanza = 0, visto = 1;

  const fogli = brani.slice(0, LARGHI.length).map((brano, i) => {
    const gruppo = new THREE.Group(), carte = [0, 1, 2].map(() => creaCarta({ largo: LARGO, alto: ALTO, colonne: 12, righe: 14 })), [sin, des, vola] = carte, cerniera = new THREE.Group(), giro = new THREE.Group();      // due pagine affiancate, piu' quella che si sta voltando
    cerniera.position.x = giro.position.x = LARGO / 2; des.insieme.position.x = vola.insieme.position.x = LARGO / 2; cerniera.add(des.insieme); giro.add(vola.insieme); gruppo.add(sin.insieme, cerniera, giro); gruppo.visible = false; insieme.add(gruppo);
    for (const c of carte) { c.insieme.visible = true; for (const [k, m] of c.facce.entries()) { c.stampa(k, vuota); m.renderOrder = 8; } c.facce[0].castShadow = true; } giro.visible = false;
    return { i, brano, gruppo, sin, des, vola, cerniera, giro, pagine: [], casa: null, ora: null, da: null, stato: 'posato', k: 0, dura: 1, alza: 0, apre: 0, mano: 0, coppia: 0, attuale: 0, scorri: 0, volta: null, avanti: null };
  });
  const posti = () => { for (const f of fogli) { const p = (dritto() ? STRETTI : LARGHI)[f.i]; f.casa = appoggio(riposa([...p, 0], sotto)); if (f.stato === 'posato') { f.ora = copia(f.casa); f.da = null; f.k = 0; f.disegnato = false; } } mosso = true; }; posti();
  let era = dritto(); addEventListener('resize', () => { if (era !== dritto()) { era = dritto(); posti(); } });
  const pronto = Promise.all(fogli.map(async f => { f.pagine[0] = await pagina(renderer, f.brano.pagine[0].immagine); f.sin.stampa(0, f.pagine[0]); f.gruppo.visible = true; }));

  const doppio = f => f.brano.pagine.length > 1, mostra = f => { f.sin.stampa(0, f.pagine[f.coppia * 2] ?? vuota); f.des.stampa(0, f.pagine[f.coppia * 2 + 1] ?? vuota); };
  async function carica(f) { await Promise.all(f.brano.pagine.map(async (p, k) => { if (!f.pagine[k]) { const t = await pagina(renderer, p.immagine); if (f.stato === 'posato') t.dispose(); else f.pagine[k] = t; } })); if (!f.volta) mostra(f); }
  // sul leggio: aperto, con la piega al centro. Davanti agli occhi: le due pagine intere, o sul telefono dritto quella che si sta suonando
  const alLeggio = f => { const p = copia(SUL_LEGGIO); p.pos.y += su; if (doppio(f)) p.pos.x -= LARGO / 2; return p; };
  function inMano(f) {
    const W = innerWidth, H = innerHeight, n = doppio(f) ? 2 : 1, r = LARGO / ALTO, h = dritto() ? Math.min(H * .62, W * .94 / r) : Math.min(H - 96, W * .8 / (r * n)), l = h * r;
    return davanti(cam, { x: dritto() ? W / 2 - (n > 1 ? l * f.scorri : 0) : W / 2 - (n > 1 ? l / 2 : 0), y: dritto() ? H * .44 : H / 2 - 8, h }, ALTO, 0);
  }
  const meta = f => f.stato === 'davanti' ? inMano(f) : f.stato === 'leggio' ? alLeggio(f) : f.casa;
  function vai(f, stato, dura, avanti = null) { f.da = copia(f.ora); f.prima = f.stato; f.stato = stato; f.k = 0; f.dura = dura; f.avanti = avanti; f.alza = 0; f.cade = false; }

  return {
    insieme, pronto, fogli, posti,
    get mosso() { return mosso; }, get sopra() { return sopra; }, set sopra(f) { sopra = f; }, get mano() { return Math.max(0, ...fogli.map(f => f.mano)); }, get leggio() { return fogli.some(f => f.stato === 'leggio' || f.stato === 'davanti' || f.stato === 'posato' && f.k < .45 && f.prima && f.prima !== 'posato'); },
    scegli(f, fatto) { f.coppia = 0; f.attuale = 0; vai(f, 'leggio', 1.9, fatto); carica(f).catch(e => console.warn('spartito:', e)); },
    solleva(k, nascosto = false) { if (k !== su || nascosto !== via) mossoSu = true; su = k; via = nascosto; },      // il pannello sale, e lo spartito appoggiato al leggio sale con lui
    leggi(f) { vai(f, 'davanti', .9); }, riponi(f) { vai(f, 'leggio', .9); }, posa(f) { vai(f, 'posato', 2.8); },
    volta(f, n) { f.attuale = n; const c = n >> 1; if (c === f.coppia) return; f.coppia = c; if (poco.matches) { mostra(f); return; } f.volta = 0; f.vola.stampa(0, f.pagine[c * 2 - 1] ?? vuota); f.vola.stampa(1, f.pagine[c * 2] ?? vuota); f.des.stampa(0, f.pagine[c * 2 + 1] ?? vuota); },
    // la sala e' appena nata: gli spartiti scendono dall'alto, uno dopo l'altro
    arrivano() { for (const f of fogli) { if (f.stato !== 'posato') continue;      // quello che sta suonando resta sul leggio
      f.ora = copia(f.casa); f.ora.pos.x += (f.i % 2 ? -.25 : .2); f.ora.pos.y += 1.7 + .35 * (f.i % 3); f.ora.pos.z -= .15; f.ora.giro.multiply(q.setFromAxisAngle(LATO, .9 + .3 * (f.i % 2))).multiply(q.setFromAxisAngle(SU, 1.1 - .7 * (f.i % 3))); vai(f, 'posato', 2.1 + .15 * f.i); f.prima = 'posato'; f.cade = true; f.apre = f.mano = 0; } },
    svela(k) { insieme.visible = k > .004; if (k === visto) return; visto = k; for (const f of fogli) for (const c of [f.sin, f.des, f.vola]) for (const m of c.facce) m.material.opacity = k; },
    // il foglio sotto il dito, o niente
    sotto(e) {
      raggio.setFromCamera(mira.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); let scelto = null, meno = Infinity;
      for (const f of fogli) {
        if (!f.gruppo.visible) continue; inverso.copy(f.gruppo.matrixWorld).invert(); o.copy(raggio.ray.origin).applyMatrix4(inverso); d.copy(raggio.ray.direction).transformDirection(inverso); if (Math.abs(d.z) < 1e-4) continue; const t = -o.z / d.z; if (t < 0) continue;
        const x = o.x + d.x * t, y = o.y + d.y * t, m = e.pointerType === 'touch' && f.stato === 'posato' ? .05 : .012, lontano = o.set(x, y, 0).applyMatrix4(f.gruppo.matrixWorld).distanceTo(cam.position); if (x > -LARGO / 2 - m && x < LARGO / 2 + (f.apre > .5 ? LARGO : 0) + m && Math.abs(y) < ALTO / 2 + m && lontano < meno) { meno = lontano; scelto = f; }
      }
      return scelto;
    },
    // dove scrivere il titolo: appena sotto il foglio, in punti dello schermo
    etichetta(f) { let x = 0, y = -Infinity; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { o.set(a * LARGO / 2, b * ALTO / 2, 0).applyMatrix4(f.gruppo.matrixWorld).project(cam); x += (o.x + 1) / 8 * innerWidth; y = Math.max(y, (1 - o.y) / 2 * innerHeight); } return [x, y]; },
    passo(dt, { vicino }) {
      tempo += dt; vicinanza = vicino; mosso = false; const insegue = (a, b, v) => poco.matches ? b : Math.abs(b - a) < 1e-4 ? b : a + (b - a) * (1 - Math.exp(-dt * v));
      for (const f of fogli) {
        const primo = !f.disegnato, alza = insegue(f.alza, f === sopra && f.stato === 'posato' && f.k === 0 ? 1 : 0, 7); let onda = .06, muove = primo || mossoSu && f.stato === 'leggio' || alza !== f.alza || f.volta !== null; f.alza = alza;
        const inVolo = f.da !== null, sparito = via && f.stato === 'leggio' && !inVolo; if (sparito !== !!f.sparito) { f.sparito = sparito; f.gruppo.visible = !sparito; mosso = true; } if (inVolo) {
          muove = true; f.k = poco.matches ? 1 : Math.min(1, f.k + dt / f.dura); const k = f.k, e = f.cade ? 1 - (1 - k) ** 1.7 : morbido(k), b = meta(f), arco = Math.sin(Math.PI * k), lungo = f.cade ? 0 : f.stato === 'davanti' || f.prima === 'davanti' ? .04 : .2; onda = .06 + .5 * arco;
          f.ora.pos.lerpVectors(f.da.pos, b.pos, e); f.ora.pos.y += arco * lungo; f.ora.pos.z += arco * lungo * 1.4; f.ora.giro.slerpQuaternions(f.da.giro, b.giro, e); f.ora.scala = f.da.scala + (b.scala - f.da.scala) * e;
          if (f.cade) { const s = (1 - k) ** 1.2 * Math.min(1, k / .15), a = k * 9.5 + f.i * 1.7; f.ora.pos.x += .13 * s * Math.sin(a); f.ora.pos.y += .035 * s * Math.cos(2 * a); f.ora.giro.premultiply(q.setFromAxisAngle(AVANTI, -.42 * s * Math.cos(a))); }      // cade come cade la carta: dondola da una parte e dall'altra, sempre meno
          if (doppio(f)) { if (f.stato === 'posato') f.apre = Math.min(f.apre, 1 - morbido(stringi(0, 1, (k - .12) / .4))); else f.apre = Math.max(f.apre, morbido(stringi(0, 1, (k - .35) / .5))); }
          if (f.stato === 'posato' && f.coppia && f.apre < .02) { f.coppia = 0; mostra(f); }
          if (k === 1) { f.da = null; f.k = 0; if (f.stato === 'posato') { f.prima = null; for (const t of f.pagine.splice(1)) t?.dispose(); f.des.stampa(0, vuota); } const a = f.avanti; f.avanti = null; a?.(); }
        } else if (f.stato === 'davanti') { Object.assign(f.ora, inMano(f)); muove = true; }        // segue gli occhi
        else if (muove) f.ora = copia(meta(f));
        f.bianco = f.stato === 'posato' ? (f.da ? .6 - .3 * f.k : .3) : f.prima === 'posato' && inVolo ? .3 + .3 * f.k : .6;      // sulle assi il faro lo colpisce in pieno
        f.scorri = insegue(f.scorri, f.attuale % 2, 5);
        f.mano = insegue(f.mano, f.stato === 'davanti' ? 1 : 0, 5);
        if (f.volta !== null) { f.volta = Math.min(1, f.volta + dt / .95); f.giro.visible = f.volta < 1; f.giro.rotation.y = -Math.PI * morbido(f.volta); f.vola.piega(tempo, .55 * Math.sin(Math.PI * f.volta), .1); f.vola.illumina(f.mano, f.bianco); if (f.volta === 1) { f.volta = null; mostra(f); } }
        f.cerniera.rotation.y = Math.PI * (1 - f.apre); f.cerniera.visible = f.apre > .02;
        if (!muove && !(f.mano > 0 && f.mano < 1)) continue; f.disegnato = true; mosso ||= f.stato !== 'davanti' || inVolo;
        const { pos, giro, scala } = f.ora; f.gruppo.position.copy(pos); f.gruppo.quaternion.copy(giro); f.gruppo.scale.setScalar(scala);
        if (alza > 0) { f.gruppo.position.addScaledVector(SU, .045 * alza); f.gruppo.quaternion.multiply(q.setFromAxisAngle(LATO, .2 * alza)); }      // sfiorato si solleva appena, verso chi guarda
        const steso = f.stato === 'posato' && !inVolo; f.sin.piega(steso ? 1.7 + f.i * 2.1 : tempo, steso ? .1 + .25 * alza : f.stato === 'posato' || f.k ? onda : .03, steso ? .16 + .14 * (f.i % 3) : .05); f.des.piega(steso ? 0 : tempo + .6, onda * .6, .05);
        if (f.stato === 'posato' || f.prima === 'posato' && inVolo) f.sin.appoggia(f.gruppo.position, f.gruppo.quaternion, sotto);
        for (const c of [f.sin, f.des]) c.illumina(f.mano, f.bianco); if (f.mano < 1) for (const c of [f.sin, f.des]) for (const m of c.facce) m.material.emissiveIntensity = Math.max(m.material.emissiveIntensity, .05 * (f.stato === 'leggio' ? 1 : 0));
      }
      mossoSu = false;
    },
  };
}
