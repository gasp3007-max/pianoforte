// Un brano suonato davvero da Giulio: il suono e' la sua registrazione, e gli istanti dei tasti sono stati trovati li' dentro da strumenti/allinea-brano.mjs.
import { COLPO } from './nota.js';

const HZ = 44100, RITARDO = 1105;                                              // campioni di silenzio che alcuni browser lasciano davanti a un mp3
let ultima = null;                                                             // se ne tiene una sola in memoria: due minuti pesano una ventina di MB

export function registrazione(dove) {
  if (ultima?.dove !== dove) { const nuova = ultima = { dove, pronta: carica(dove) }; nuova.pronta.catch(() => { if (ultima === nuova) ultima = null; }); } return ultima.pronta;
}
async function carica(dove) {
  const prendi = async fine => { const r = await fetch(new URL(dove + fine, import.meta.url)); if (!r.ok) throw new Error(`${dove}${fine}: ${r.status}`); return r; };
  const [{ campioni, dura, note, pedale, pagine }, suono] = await Promise.all([prendi('.json').then(r => r.json()), prendi('.mp3').then(r => r.arrayBuffer()).then(b => new OfflineAudioContext(1, 1, HZ).decodeAudioData(b))]);
  const eventi = []; for (const [n, su, giu] of note) eventi.push({ t: Math.max(0, su - COLPO), n, giu: true }, { t: giu, n, giu: false });      // il tasto parte un attimo prima: il suono arriva quando il martelletto tocca la corda
  for (const [t, giu] of pedale) eventi.push({ t, pedale: !!giu });
  return { suono, salto: suono.length > campioni + 600 ? RITARDO / HZ : 0, eventi: eventi.sort((a, b) => a.t - b.t || (a.giu === true) - (b.giu === true)), pagine: pagine.map(([t, pagina]) => ({ t, pagina })), dura };
}
