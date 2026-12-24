// La voce del pianoforte. Se ci sono le registrazioni di Giulio (suoni/elenco.js) usa quelle; altrimenti le note provvisorie di sintesi.js.
// Bastano 30 note su 88: le altre si ottengono suonando un po' piu' svelta o piu' lenta la registrazione vicina.
import { ACCENSIONE, ACCORDO, DURATA } from './movimento.js';
import { COLPO, SMORZATORI } from './nota.js';
import { NOTE } from './suoni/elenco.js';

const HZ = 44100, BASI = NOTE.length ? NOTE.map(e => e.n) : Array.from({ length: 30 }, (_, i) => 1 + i * 3), MASSIME = 64;
const memoria = d => { const b = new AudioBuffer({ length: d.length, sampleRate: HZ, numberOfChannels: 1 }); b.copyToChannel(d, 0); return b; };

export function creaVoce(audio, corde) {
  const basi = new Map(), voci = new Set(), premute = new Map(), sospese = new Map(), giu = { destro: false, centro: false, sinistro: false }, rumori = {}, chiesti = new Map();
  const operaio = new Worker(new URL('./sintesi.js', import.meta.url), { type: 'module' }); operaio.onmessage = ({ data: [k, d] }) => { chiesti.get(k)(memoria(d)); chiesti.delete(k); }; operaio.onerror = e => console.warn('suoni:', e.message);
  const calcola = (quale, valore) => new Promise(r => { const k = quale + valore; chiesti.set(k, r); operaio.postMessage([k, quale, valore]); });
  // si preparano una alla volta, senza fermare la pagina: prima quelle dell'apertura
  const prime = [...ACCORDO.map(([n]) => n), ...corde.map(c => c.nota)], vicina = n => BASI.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a), coda = [...new Set([...prime.map(vicina), ...BASI])];
  async function prendi(file) { const r = await fetch(new URL('./' + file, import.meta.url)); if (!r.ok) throw new Error(`${file}: ${r.status}`); return new OfflineAudioContext(1, 1, HZ).decodeAudioData(await r.arrayBuffer()); }
  async function carica(n) {
    if (basi.has(n)) return; const e = NOTE.find(e => e.n === n); if (!e) { basi.set(n, { suono: await calcola('nota', n), inizio: 0 }); return; }
    const suono = await prendi(`suoni/note/${e.file}`), d = suono.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .004) i++;     // alcuni browser aggiungono un attimo di silenzio davanti
    basi.set(n, { suono, inizio: Math.max(0, i / suono.sampleRate - .003) });
  }
  // il faro: "Industrial Switch 3" di Joseph Sardin, BigSoundBank.com, di pubblico dominio (CC0)
  // il metronomo: "Metronome at 120 bpm", sempre di Joseph Sardin (CC0). Otto colpi veri uno dopo l'altro, uno ogni quarto di secondo: tic, tac, tic, tac
  let colpo = 0, primo = 0;
  async function prepara() { prendi('suoni/faro.mp3').then(s => { rumori.faro = s; }, console.warn); prendi('suoni/metronomo.mp3').then(s => { const d = s.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .1) i++; primo = Math.max(0, i / s.sampleRate - .003); rumori.metronomo = s; }, console.warn); for (const n of coda) { try { await carica(n); } catch (e) { console.warn(e); } if (n === coda[4]) for (const [nome, ...che] of [['posa', 'legno', 1], ['stacca', 'legno', 1.9], ['scorre', 'scorre', 1.3]]) rumori[nome] = await calcola(...che); } operaio.terminate(); }

  function metti(suono, { inizio = 0, dura, passo = 1, forza, fra = 0, lato = 0, cupo = 0 }) {
    const ctx = audio.ctx; if (!ctx) return null; const quando = ctx.currentTime + fra, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = suono; s.playbackRate.value = passo; g.gain.value = forza; p.pan.value = lato;
    let ultimo = s.connect(g); if (cupo) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cupo; f.Q.value = .3; ultimo = g.connect(f); }
    ultimo.connect(p).connect(audio.uscita); s.start(quando, inizio, dura); const v = { s, g, quando }; voci.add(v); s.onended = () => { voci.delete(v); p.disconnect(); };
    if (voci.size > MASSIME) zitta([...voci].find(v => !v.zitta), 0, .03); return v;
  }
  function zitta(v, fra = 0, tempo = .075) { const ctx = audio.ctx; if (!ctx || !v || v.zitta) return; v.zitta = true; const q = Math.max(ctx.currentTime + fra, v.quando + .03); v.g.gain.setTargetAtTime(0, q, tempo); v.s.stop(q + tempo * 9); }
  // forza da 0 a 1: piu' piano e' anche piu' cupo, come in un pianoforte vero
  function nota(n, forza, fra) {
    if (giu.sinistro) forza *= .72;
    let b = basi.get(vicina(n)), k = vicina(n); if (!b) for (const [m, x] of basi) if (!b || Math.abs(m - n) < Math.abs(k - n)) { b = x; k = m; }     // ancora non pronta: la piu' vicina tra quelle pronte
    return b ? metti(b.suono, { inizio: b.inizio, passo: 2 ** ((n - k) / 12), forza: forza ** 1.5 * (giu.centro ? .6 : 1.15), fra, lato: (n - 44.5) / 88 * .9, cupo: giu.centro ? 420 + 14 * n : 700 + 9000 * forza + 25 * n }) : null;
  }
  const smette = (n, v, fra) => { if (v && n <= SMORZATORI) zitta(v, fra); };   // gli acuti non hanno smorzatore: si spengono da soli

  // l'apertura: ogni rumore al suo istante (secondi dal clic). Vedi movimento.js
  const legno = (nome, forza, cupo) => fra => { if (rumori[nome]) metti(rumori[nome], { forza, fra, cupo }); }, breve = (n, forza, dura) => fra => smette(n, nota(n, forza, fra), fra + dura);
  const andata = [...ACCORDO.map(([n, t], i) => [t + .06, breve(n, i ? .5 : .56, 2.9)]), [1.02, legno('scorre', .1, 900)], [1.4, legno('stacca', .2, 1400)], [1.5, legno('scorre', .14, 1500)], [1.98, legno('posa', .34, 900)],
    ...corde.map((c, i) => [ACCENSIONE(i), breve(c.nota, .5, 3.2)])];
  const ritorno = [[1.45, legno('stacca', .22, 1400)], [1.95, legno('scorre', .1, 900)], [1.04, legno('posa', .5, 1100)]], ANTICIPO = .1;
  return {
    prepara,
    premi(n, forza = .72, fra = 0) { for (const m of [premute, sospese]) { if (m.get(n)) zitta(m.get(n), COLPO + fra, .03); m.delete(n); } premute.set(n, nota(n, forza, COLPO + fra)); },
    lascia(n, fra = 0) { const v = premute.get(n); premute.delete(n); if (giu.destro && v) sospese.set(n, v); else smette(n, v, .07 + fra); },
    // col destro giu' le note lasciate restano sospese; quando torna su si spengono tutte insieme
    pedale(nome, premuto, muto, fra = 0) { giu[nome] = premuto; if (nome === 'destro' && !premuto) { for (const [n, v] of sospese) smette(n, v, .05 + fra); sospese.clear(); } if (!muto) legno('posa', premuto ? .07 : .05, 500)(0); },
    carta() { legno('scorre', .1, 5200)(0); },                                // il fruscio del foglio
    posa() { legno('stacca', .3, 1800)(0); },                                 // un oggetto che si appoggia sul legno
    tic(fra, forte) { if (!rumori.metronomo) return; colpo = (colpo + 2) % 8; metti(rumori.metronomo, { inizio: primo + .25 * (colpo + (forte ? 0 : 1)), dura: .22, forza: .17, fra, lato: -.35 }); },      // ogni volta un colpo diverso: un meccanismo vero non batte mai due volte uguale
    faro(quale, acceso, fra = 0) { if (rumori.faro) metti(rumori.faro, { forza: acceso ? .8 - .2 * quale : .3, passo: acceso ? 1 - .07 * quale : .8, fra, lato: quale ? .3 : -.3, cupo: acceso ? 0 : 1800 }); },      // i fari della sala: il secondo e' un poco piu' grave; spegnendosi sono piu' sordi
    pizzica(n) { smette(n, nota(n, .6, 0), 2.5); },                           // una corda toccata da sola
    // da t0 a t1 della stessa apertura; svelto: quante volte piu' in fretta del tempo vero. Si guarda un po' avanti, cosi' il ritmo e' preciso anche se un fotogramma tarda
    apri(t0, t1, svelto = 1) {
      const su = t1 > t0, a = su ? ANTICIPO : -ANTICIPO * svelto, da = t0 + (t0 === 0 || !su && t0 > DURATA - .1 ? 0 : a), fino = t1 + a;
      for (const [t, fai] of su ? andata : ritorno) if (su ? t > da && t <= fino : t < da && t >= fino) fai(Math.max(0, (su ? t - t1 : t1 - t) / svelto));
    },
    get suona() { return voci.size > 0; },
    get stato() { return { voci: voci.size, pronte: basi.size, vere: NOTE.length }; },
  };
}
