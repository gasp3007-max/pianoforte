// Il pianoforte suona da solo un brano: i tasti e il pedale si muovono, e ogni nota parte al suo istante preciso, anche se un fotogramma tarda.
// Se c'e' la registrazione di Giulio si sente quella, e i tasti la seguono; altrimenti suonano le singole note, dallo spartito.
import { istanti } from './brani.js';
import { registrazione } from './registrazione.js';
const AVANTI = .3;                                                            // secondi: quanto prima si prepara il suono. Cosi' il ritmo resta giusto anche se il disegno rallenta

export function creaEsecutore({ audio, tasti, voce, pedali, volta, finito }) {
  let brano = null, turno = 0, attende = false, t = 0, i = 0, j = 0, p = 0, prima = 0, conta, nastro = null; const giu = new Map(), sonore = new Set();
  function stacca(piano = .25) { if (!nastro) return; const { s, g, ctx } = nastro; nastro = null; g.gain.setTargetAtTime(0, ctx.currentTime, piano / 3); s.stop(ctx.currentTime + piano * 2); s.onended = () => g.disconnect(); }
  function attacca(ctx) {                                                      // la registrazione riparte dal punto in cui sono i tasti
    stacca(.05); const s = ctx.createBufferSource(), g = ctx.createGain(), quando = ctx.currentTime + .03; s.buffer = brano.suono; g.gain.setValueAtTime(0, quando); g.gain.linearRampToValueAtTime(1, quando + .02); s.connect(g).connect(audio.uscita);
    s.start(quando, Math.max(0, t + brano.salto)); nastro = { s, g, ctx, zero: quando - t };
  }
  function ferma() { turno++; attende = false; if (!brano) return; stacca(); brano = null; for (const n of giu.keys()) tasti.lascia(n); for (const n of sonore) voce.lascia(n); giu.clear(); sonore.clear(); pedali.tieni('destro', false, true); }
  function inizia(b) { attende = false; brano = b; t = i = j = p = 0; conta = undefined; }
  return {
    get suona() { return attende || !!brano; }, get t() { return t; }, get vera() { return !!brano?.suono; }, ferma,
    prepara(b) { if (b.registrazione) registrazione(b.registrazione).catch(() => {}); },
    parti(b) {
      ferma(); if (!b.registrazione) { inizia(istanti(b)); return; } const mio = turno; attende = true;
      registrazione(b.registrazione).then(r => { if (mio === turno) inizia(r); }, e => { console.warn('registrazione:', e); if (mio === turno) inizia(istanti(b)); });
    },
    passo(dt) {
      // il tempo lo tiene l'orologio dell'audio; a suono spento, quello del computer. Dopo una lunga pausa (pagina nascosta) si riprende da li'
      if (!brano) return; const ctx = audio.ctx, adesso = ctx ? ctx.currentTime : performance.now() / 1000; t += conta === ctx ? Math.min(1, adesso - prima) : conta === undefined ? 0 : dt; const { eventi, pagine, dura, suono } = brano;
      if (suono && ctx) { if (!nastro || conta !== ctx) attacca(ctx); t = Math.max(t - .05, ctx.currentTime - nastro.zero, 0); } conta = ctx; prima = adesso;
      for (; i < eventi.length && eventi[i].t <= t + AVANTI; i++) {           // il suono, un attimo prima
        const e = eventi[i], fra = Math.max(0, e.t - t); if ('pedale' in e) pedali.tieni('destro', e.pedale, true, fra); else if (suono) continue; else if (e.giu) { voce.premi(e.n, e.forza, fra); sonore.add(e.n); } else { voce.lascia(e.n, fra); sonore.delete(e.n); }
      }
      for (; j < eventi.length && eventi[j].t <= t; j++) { const e = eventi[j]; if ('pedale' in e) continue; if (e.giu) { tasti.premi(e.n); giu.set(e.n, true); } else { tasti.lascia(e.n); giu.delete(e.n); } }
      while (p < pagine.length && pagine[p].t - .7 <= t) volta(pagine[p++].pagina);        // la pagina si gira un attimo prima di servire
      if (t > dura) { ferma(); finito(); }
    },
  };
}
