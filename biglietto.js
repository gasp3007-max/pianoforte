// Il biglietto con la dedica: chi suona una melodia nascosta sente il vento fermarsi, poi una folata sola lo porta davanti agli occhi.
import * as THREE from 'three';
import { creaCarta, davanti, morbido, stringi } from './carta.js';

const LARGO = .15, ALTO = .105, PUNTI = [1400, 980], INCHIOSTRO = '#1f1a2b', FOGLIO = '#f4eee1', SILENZIO = 1, ARRIVA = 2.6, VIA = 1.9;       // metri; punti dell'immagine; secondi
const SERIF = '"Palatino Linotype", Palatino, "Iowan Old Style", "Book Antiqua", Georgia, serif';

function scritto(testo) {                                                      // il testo al centro, grande quanto ci sta
  const c = document.createElement('canvas'); [c.width, c.height] = PUNTI; const g = c.getContext('2d'); g.fillStyle = FOGLIO; g.fillRect(0, 0, ...PUNTI);
  const s = g.createRadialGradient(700, 490, 420, 700, 490, 900); s.addColorStop(0, 'rgb(122 90 44 / 0)'); s.addColorStop(1, 'rgb(122 90 44 / .16)'); g.fillStyle = s; g.fillRect(0, 0, ...PUNTI); if (!testo) return c;
  g.fillStyle = INCHIOSTRO; g.textAlign = 'center'; g.textBaseline = 'middle'; let righe, corpo = 96;
  for (; corpo > 34; corpo -= 4) {
    g.font = `italic ${corpo}px ${SERIF}`; righe = testo.split('\n').flatMap(t => { const l = ['']; for (const p of t.split(' ')) { const prova = l.at(-1) ? `${l.at(-1)} ${p}` : p; if (g.measureText(prova).width > 1130 && l.at(-1)) l.push(p); else l[l.length - 1] = prova; } return l; });
    if (righe.length * corpo * 1.42 < 760 && righe.every(r => g.measureText(r).width <= 1130)) break;
  }
  righe.forEach((r, i) => g.fillText(r, 700, 490 + (i - (righe.length - 1) / 2) * corpo * 1.42)); return c;
}

async function aMano(immagine) {                                                // la calligrafia di Giulio, al centro della stessa carta: strumenti/prepara-dedica.mjs
  const i = new Image(); i.src = new URL(immagine, import.meta.url).href; await i.decode(); const c = scritto(''), k = Math.min(1, 1130 / i.naturalWidth, 760 / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k;
  c.getContext('2d').drawImage(i, 700 - w / 2, 490 - h / 2, w, h); return c;
}

export function creaBiglietto({ renderer, cam, poco, arrivato, andato }) {
  const carta = creaCarta({ largo: LARGO, alto: ALTO, colonne: 18, righe: 12 }), pronte = new Map(), giro = new THREE.Quaternion(), asse = new THREE.Vector3(.35, .9, .2).normalize(); carta.insieme.name = 'biglietto';
  const prepara = t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); renderer.initTexture(t); return t; }, bianco = prepara(new THREE.CanvasTexture(scritto(''))); carta.stampa(0, bianco); carta.stampa(1, bianco);
  let stato = 'via', t = 0, tempo = 0, resta = 0, quiete = 0, da = 0, dedica = null, vista = { vicino: 0, aperto: 0 };
  async function stampa(d) { if (!pronte.has(d.id)) pronte.set(d.id, prepara(new THREE.CanvasTexture(d.immagine ? await aMano(d.immagine) : scritto(d.testo)))); return pronte.get(d.id); }

  // dove si ferma: da lontano accanto al pianoforte, da vicino sotto i tasti, cosi' si continua a suonare
  function riquadro() {
    const W = innerWidth, H = innerHeight, r = LARGO / ALTO, e = morbido(stringi(0, 1, vista.vicino * 2.5));
    if (W < H) { const h = Math.min(W * .84 / r, H * .3), giu = Math.max(e, vista.aperto); return { x: W / 2, y: H * (.2 + .56 * giu), h }; }
    const h = Math.min(H * (.46 - .1 * e), W * .4 / r); return { x: W * (.265 + .235 * e), y: H * (.43 + .31 * e), h };
  }
  function via() { if (stato === 'via' || stato === 'va') return; if (stato === 'silenzio') { finisci(); return; } da = stato === 'arriva' ? 1 - (1 - t / ARRIVA) ** 3 : 1; andato(); if (poco.matches) finisci(); else { stato = 'va'; t = 0; } }
  function finisci() { stato = 'via'; dedica = null; carta.insieme.visible = false; }

  return {
    insieme: carta.insieme, via,
    get quiete() { return quiete; }, get stato() { return stato; }, get attivo() { return stato !== 'via' && stato !== 'va'; }, get mano() { return stato === 'via' ? 0 : 1; },
    async porta(d) { if (this.attivo) return; stato = 'silenzio'; t = 0; const immagine = await stampa(d).catch(() => null); if (stato !== 'silenzio') return; if (!immagine) { stato = 'via'; return; } carta.stampa(0, immagine); resta = 9 + (d.testo ?? d.descrizione ?? '').split(/\s+/).length * .45; dedica = d; },
    sotto(e) { if (stato !== 'davanti') return false; const r = riquadro(); return Math.abs(e.clientX - r.x) < r.h * LARGO / ALTO / 2 && Math.abs(e.clientY - r.y) < r.h / 2; },
    passo(dt, { vicino, apertura }) {
      quiete += ((this.attivo ? 1 : 0) - quiete) * (1 - Math.exp(-dt * 2.2)); if (stato === 'via') return; vista = { vicino, aperto: apertura }; tempo += dt; t += dt;
      if (stato === 'silenzio') { if (t < SILENZIO || !dedica) return; stato = poco.matches ? 'davanti' : 'arriva'; t = 0; carta.insieme.visible = true; arrivato(dedica); }
      if (stato === 'arriva' && t >= ARRIVA) { stato = 'davanti'; t = 0; } if (stato === 'davanti' && t > resta) via(); if (stato === 'via') return;
      if (stato === 'va' && t >= VIA) { finisci(); return; }
      // k: 0 fuori dallo schermo, 1 davanti agli occhi. Entra da sinistra, esce a destra, sbandando
      const r = riquadro(), k = stato === 'arriva' ? 1 - (1 - t / ARRIVA) ** 3 : stato === 'va' ? da * (1 - (t / VIA) ** 2) : 1, m = 1 - k, lato = stato === 'va' ? 1 : -1, largo = r.h * LARGO / ALTO;
      const dove = { x: r.x + lato * m * (lato < 0 ? r.x + largo : innerWidth - r.x + largo), y: r.y - innerHeight * (.2 * Math.sin(m * Math.PI) + .12 * m * Math.sin(t * 5)), h: r.h * (1 - .35 * m) }, p = davanti(cam, dove, ALTO, poco.matches ? 0 : tempo);
      carta.insieme.position.copy(p.pos); carta.insieme.quaternion.copy(p.giro).multiply(giro.setFromAxisAngle(asse, lato * m * 5.2)); carta.insieme.scale.setScalar(p.scala); carta.piega(tempo, poco.matches ? .06 : .07 + .9 * Math.sqrt(m) * (m > .01), .14); carta.illumina(1);
    },
  };
}
