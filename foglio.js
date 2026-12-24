// Lo spartito: un foglio di carta nel prato, che ogni tanto il vento porta altrove. Raccolto, viene davanti a chi guarda e il pianoforte lo suona.
// Lasciato andare, il vento lo porta via e dall'altra parte ne arriva un altro, con il brano dopo.
import * as THREE from 'three';
import { ALTO, LARGO, appoggio, bianca, copia, creaCarta, davanti, morbido, pagina as immagine, riposa, stringi } from './carta.js';

const POSTI = [[-.62, .095, 1.12, .5], [-1.15, .1, .72, .9], [-.2, .095, 1.5, -.25], [-1.55, .11, 1.25, .35], [-.03, 0, .59, .3, .02], [.42, .095, 1.2, -.5]];      // x, altezza sull'erba, z, verso, inclinazione. Il quinto e' sul cuscino dello sgabello: l'altezza la da' il cuscino
const SGABELLO = 4, STRISCIA = .045, SU = new THREE.Vector3(0, 1, 0), GIU = new THREE.Vector3(0, 0, 1);                       // STRISCIA: quanto scivola sulla pelle prima di fermarsi

export function creaFoglio({ renderer, cam, brani, poco, folata, altezza, cambiato }) {
  const carta = creaCarta({ largo: LARGO, alto: ALTO }), insieme = carta.insieme; insieme.name = 'foglio';
  const vuota = bianca(); POSTI[SGABELLO] = riposa(POSTI[SGABELLO], altezza);
  const stampe = new Map(); let quale = Math.floor(Math.random() * brani.length), pagine = [], poi = null;      // stampe: le pagine caricate, per brano; poi: il prossimo brano, quando e' pronto
  function carica(i) { if (!stampe.has(i)) { const l = Promise.all(brani[i].pagine.slice(0, 2).map(q => immagine(renderer, q.immagine))); stampe.set(i, l); l.catch(() => stampe.delete(i)); } return stampe.get(i); }
  // le pagine dopo la seconda servono solo a chi raccoglie il foglio
  function resto() { const l = pagine, i = quale; brani[i].pagine.forEach((q, n) => { if (n < 2 || l[n]) return; immagine(renderer, q.immagine).then(t => { if (l !== pagine || l[n]) { t.dispose(); return; } l[n] = t; if (pagina === n) carta.stampa(n % 2, t); }, e => console.warn('spartito:', e)); }); }
  function stampa([i, l]) { if (i !== quale) { stampe.delete(quale); for (const t of pagine) t.dispose(); } quale = i; pagine = l; carta.stampa(0, l[0]); carta.stampa(1, l[1] ?? vuota); }      // in memoria resta un brano solo, piu' quello che arriva
  const pronto = carica(quale).then(l => { stampa([quale, l]); insieme.visible = true; });

  const ora = copia(appoggio(POSTI[0]));
  let assesto = 9, stato = 'terra', posto = 0, da = null, verso = null, k = 0, dura = 1, attesa = 13, tempo = 0, onda = 0, pagina = 0, volta = 0, mano = 0, avanti = null, soffio = 0, vicinanza = 0, aperto = 0, nuovo = true, entra = false, pausa = 0;      // entra: arriva da fuori, gia' in volo; pausa: quanto resta altrove
  // il gioco: chi passa svelto col cursore vicino al foglio in volo fa vento. spinta: quanto l'ha portato fuori strada; gioco: 1 appena soffiato, poi si calma
  const spinta = new THREE.Vector3(), corre = new THREE.Vector3(), asse = new THREE.Vector3(0, 0, 1); let gioco = 0, girato = 0, vortice = 0;
  const striscia = new THREE.Vector3(), piano = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion();

  const sullo = pos => { v.copy(pos).project(cam); return v.z < 1 && Math.abs(v.x) < .9 && v.y > -.88 && v.y < .9; };
  function vola(svelto = 1) {
    const liberi = POSTI.map((_, i) => i).filter(i => i !== posto && sullo(w.set(...POSTI[i]))); posto = liberi.length ? liberi[Math.floor(Math.random() * liberi.length)] : posto;
    entra = false; gioco = girato = vortice = 0; spinta.set(0, 0, 0); corre.set(0, 0, 0); da = copia(ora); verso = appoggio(POSTI[posto]); if (posto === SGABELLO) verso.pos.sub(striscia.subVectors(verso.pos, da.pos).setY(0).setLength(STRISCIA)); k = 0; dura = Math.max(2.6, 2.2 + da.pos.distanceTo(verso.pos) * 1.1) / svelto; attesa = 12 + Math.random() * 10; stato = 'vola';
    if (poco.matches) { Object.assign(ora, copia(verso)); stato = 'terra'; }
  }
  // appena fuori dallo schermo, da un lato (-1 sinistra, 1 destra)
  function fuori(lato, lontano) {                                              // il bordo si cerca sullo schermo: l'inquadratura e' spostata di lato, e un conto dal centro cadrebbe dentro
    const a = appoggio([0, 0, 0, lato * .8, 1.1]), destra = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), avanti = cam.getWorldDirection(new THREE.Vector3());
    a.pos.set(lato, .3, .5).unproject(cam).sub(cam.position); a.pos.multiplyScalar(lontano / a.pos.dot(avanti)).add(cam.position).addScaledVector(destra, lato * .45); a.pos.y = Math.max(.35, a.pos.y); return a;
  }
  function arriva() { stampa(poi); poi = null; pagina = volta = 0; Object.assign(ora, fuori(-1, 2.6)); posto = -1; vola(.9); entra = !poco.matches; cambiato(); }
  // il rettangolo dello schermo che occupa quando e' in mano: a sinistra del pianoforte. Sul telefono dritto in alto, sopra il pianoforte chiuso; in basso, sull'erba, quando e' aperto o si e' vicini ai tasti
  function riquadro() {
    const W = innerWidth, H = innerHeight, r = LARGO / ALTO; if (W < H) { const e = Math.max(aperto, morbido(stringi(0, 1, vicinanza * 3))), h = Math.min(H * (.405 - .075 * e), W * .86 / r); return { x: W / 2, y: (16 + h / 2) * (1 - e) + (H * .935 - h / 2) * e, h }; }
    const h = Math.min(H - 112, W * .42 / r, 1100) * (1 - .3 * vicinanza); return { x: Math.max(24 + h * r / 2, W * .26 * (1 - .4 * vicinanza)), y: 26 + h / 2, h };
  }
  const inMano = () => davanti(cam, riquadro(), ALTO, poco.matches ? 0 : tempo);

  return {
    insieme, pronto,
    get inMano() { return stato === 'mano' || stato === 'sale'; }, get mano() { return mano; }, get stato() { return { stato, posto, k, pagina, attesa, quale }; }, get brano() { return brani[quale]; },
    raccogli(fatto) { if (!insieme.visible || stato === 'mano' || stato === 'sale' || stato === 'altrove') return false; da = copia(ora); k = 0; dura = 1.35; stato = 'sale'; if (pagina) { stampa([quale, pagine]); pagina = volta = 0; } avanti = fatto; resto(); return true; },
    lascia() { if (stato !== 'mano' && stato !== 'sale') return; avanti = null; da = copia(ora); verso = fuori(1, 1.6); k = 0; dura = 2; stato = poco.matches ? 'altrove' : 'esce'; poi = null; const i = (quale + 1) % brani.length; carica(i).then(l => { poi = [i, l]; }, () => { poi = [quale, pagine]; }); },
    volta(n) { if (pagine[n]) carta.stampa(n % 2, pagine[n]); pagina = n; },                 // due facce bastano per quante pagine si vuole: quella nascosta diventa la prossima
    vola: () => { if (stato === 'terra') vola(); },
    // il cursore passa in (x, y) a (vx, vy) punti al secondo. Piano non fa niente, cosi' il foglio si puo' ancora prendere; svelto lo spinge
    soffia(x, y, vx, vy) {
      if (stato !== 'vola' || poco.matches) return; const lontano = ora.pos.distanceTo(cam.position), metri = 2 * lontano * Math.tan(cam.fov * Math.PI / 360) / innerHeight, veloce = Math.hypot(vx, vy); v.copy(ora.pos).project(cam); if (v.z > 1 || veloce < 260) return;
      const d = Math.hypot(x - (v.x + 1) / 2 * innerWidth, y - (1 - v.y) / 2 * innerHeight), r = Math.max(90, ALTO / metri * .95), f = stringi(0, 1, (1 - d / r) * 1.6) * stringi(0, 1, (veloce - 260) / 640); if (!f) return;
      const quanto = Math.min(2.2, veloce * metri * .65) / veloce; w.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(vx * quanto); w.y += .35 - vy * quanto; corre.lerp(w, .4 * f); gioco = Math.max(gioco, f);
      cam.getWorldDirection(asse); vortice += (((x - (v.x + 1) / 2 * innerWidth) * vy - (y - (1 - v.y) / 2 * innerHeight) * vx) / (r * veloce) * 7 + 2.5 * Math.sign(vx)) * f * .3; vortice = Math.max(-7, Math.min(7, vortice));
    },
    // sta sotto il dito? In mano conta il foglio intero; nel prato basta andarci vicino, anche mentre vola
    sotto(e) {
      if (!insieme.visible || stato === 'altrove') return false;
      if (this.inMano) { const r = riquadro(); return Math.abs(e.clientX - r.x) < r.h * LARGO / ALTO / 2 && Math.abs(e.clientY - r.y) < r.h / 2; }
      v.copy(ora.pos).project(cam); if (v.z > 1) return false; const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, grande = innerHeight * ALTO / (2 * ora.pos.distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360));
      return Math.hypot(e.clientX - x, (e.clientY - y) * 1.25) < Math.max(e.pointerType === 'touch' ? 30 : 18, grande * .55);
    },
    passo(dt, { libero, tenuto, vicino, apertura, svela = 1 }) {                                    // libero: puo' volare adesso; tenuto: il cursore e' sopra, sta fermo; vicino: quanto si e' vicini alla tastiera
      if (!insieme.visible) return; tempo += dt; vicinanza = vicino; aperto = apertura; soffio = folata(ora.pos.x, ora.pos.z);
      if (nuovo) { nuovo = false; const i = POSTI.findIndex(q => sullo(w.set(...q))); if (i > 0) { posto = i; Object.assign(ora, copia(appoggio(POSTI[i]))); } }      // il primo posto che si vede da qui
      if (stato === 'altrove' && poi && (pausa -= dt) <= 0) arriva(); carta.svela(stato === 'altrove' ? 0 : svela);
      if (stato === 'altrove') { mano = 0; return; }
      assesto += dt; const sopra = stato === 'terra' && posto === SGABELLO;      // arrivato sullo sgabello ci resta: non riparte da solo
      if (sopra) {                                                              // tocca il cuscino con un bordo, scivola un poco, dondola e si stende
        const a = appoggio(POSTI[SGABELLO]), s = poco.matches ? 0 : Math.exp(-assesto * 3.4); ora.pos.copy(a.pos).addScaledVector(striscia, -s); ora.giro.copy(a.giro).multiply(piano.setFromAxisAngle(GIU.set(.5, .86, 0), .17 * Math.sin(assesto * 8.5) * s * Math.min(1, assesto * 6)));
      }
      if (stato === 'terra') { if (posto !== SGABELLO && libero && !tenuto && !poco.matches) { attesa -= dt; if (attesa < 0 && (soffio > .45 || attesa < -9) || attesa < 9 && !sullo(ora.pos)) vola(); } }
      else {
        gioco *= Math.exp(-dt * 1.1); const lieve = stato === 'vola' && gioco > .12;       // finche' ci si gioca resta in aria: la strada rallenta, e se stava scendendo risale
        k = poco.matches ? 1 : lieve && k > .55 ? Math.max(.55, k - dt * .22 * gioco) : Math.min(1, k + dt / dura * (lieve ? 1 - .8 * gioco : 1)); const e = stato === 'esce' ? k ** 1.7 : stato === 'vola' && entra ? 1 - (1 - k) ** 2.1 : morbido(k), meta = stato === 'sale' || stato === 'mano' ? inMano() : verso;
        ora.pos.lerpVectors(da.pos, meta.pos, e); ora.giro.slerpQuaternions(da.giro, meta.giro, e); ora.scala = da.scala + (meta.scala - da.scala) * e;
        if (stato === 'vola' || stato === 'esce') {                                               // sale, sbanda e fa una capriola lenta
          const arco = Math.sin(Math.PI * k), lungo = w.subVectors(meta.pos, da.pos).setY(0); ora.pos.y += arco * (.42 + .22 * lungo.length()) + .06 * Math.sin(k * 17) * arco; ora.pos.x += .16 * Math.sin(k * 8.4) * arco; ora.pos.z += .22 * arco;
          q.setFromAxisAngle(v.set(-lungo.z - .3, .25, lungo.x + .2).normalize(), Math.PI * 2 * (stato === 'vola' && !entra ? morbido(stringi(0, 1, k * 1.15)) : e) + .5 * Math.sin(k * 13) * arco); ora.giro.premultiply(q); 
          if (stato === 'vola' && (gioco > .001 || spinta.lengthSq() > 1e-6 || Math.abs(girato) > .001)) {
            corre.addScaledVector(spinta, -dt * (2.2 + 1.5 * spinta.length())).multiplyScalar(Math.exp(-dt * 1.7)); spinta.addScaledVector(corre, dt).clampLength(0, 1.7); vortice = (vortice - girato * 5 * dt) * Math.exp(-dt * 1.5); girato += vortice * dt;
            const resta = 1 - morbido(stringi(0, 1, (k - .62) / .38)); ora.pos.addScaledVector(spinta, resta); ora.giro.premultiply(q.setFromAxisAngle(asse, girato * resta));
            v.copy(ora.pos).project(cam); const fx = Math.sign(v.x) * Math.max(0, Math.abs(v.x) - .72), fy = Math.sign(v.y) * Math.max(0, Math.abs(v.y) - .6); corre.addScaledVector(w.setFromMatrixColumn(cam.matrixWorld, 0), -fx * 26 * dt); corre.y -= fy * 30 * dt;      // vicino al bordo dello schermo il vento lo riporta dentro
          }
          if (k === 1) { stato = stato === 'esce' ? 'altrove' : 'terra'; pausa = 1; if (stato === 'terra') assesto = 0; }
        } else if (stato === 'sale') { ora.pos.addScaledVector(SU, .1 * Math.sin(Math.PI * k)); if (k === 1) { stato = 'mano'; avanti?.(); avanti = null; } }
      }
      const insegue = (a, b, s) => poco.matches ? b : a + (b - a) * (1 - Math.exp(-dt * s)); mano = insegue(mano, this.inMano ? 1 : 0, 5); volta = insegue(volta, Math.PI * pagina, 4.2);
      const gira = Math.sin(volta); onda = insegue(onda, stato === 'vola' || stato === 'esce' ? .95 : stato === 'terra' ? .12 + .5 * soffio * soffio : .05 + .06 * soffio + .5 * gira, 4); carta.piega(tempo, poco.matches ? .08 : onda, stato === 'terra' ? .25 + 1.1 * soffio : .15);
      if (stato !== 'mano' && stato !== 'esce') carta.appoggia(ora.pos, ora.giro, altezza);
      insieme.position.copy(ora.pos); insieme.quaternion.copy(ora.giro); if (volta > .001) insieme.quaternion.multiply(q.setFromAxisAngle(SU, volta)); insieme.scale.setScalar(ora.scala);
      carta.illumina(mano);
    },
  };
}
