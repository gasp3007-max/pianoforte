// I grilli della notte. Cominciano quando e' quasi buio; come quelli veri tacciono se qualcuno suona, e riprendono piano quando torna la quiete.
// Suono: "Crickets Ambient Noise" di Wolfgang_ (Ted Kerr), https://opengameart.org/content/crickets-ambient-noise-loopable , licenza CC0 (uso libero).
const FILE = './suoni/grilli.mp3', INIZIO = 1, GIRO = 11.452063;               // il canto si ripete identico dopo GIRO secondi: il salto non si sente
// due gruppi, uno vicino e uno lontano. Il secondo e' appena piu' lento: insieme non si ripetono mai uguali
const GRUPPI = [{ passo: 1, volume: .34, lato: -.45, acuti: 9000, zitto: 0 }, { passo: .931, volume: .26, lato: .6, acuti: 5200, zitto: .4 }];

export function creaGrilli(audio) {
  let coro = null, chiesto = false, attesa = 0, calma = 1;
  async function chiama(ctx, uscita) {
    try {
      const r = await fetch(new URL(FILE, import.meta.url)); if (!r.ok) throw new Error(`grilli: ${r.status}`);
      const suono = await ctx.decodeAudioData(await r.arrayBuffer());
      coro = GRUPPI.map((g, i) => {
        const s = ctx.createBufferSource(), filtro = ctx.createBiquadFilter(), lato = ctx.createStereoPanner(), forza = ctx.createGain(); filtro.type = 'lowpass'; filtro.frequency.value = g.acuti; lato.pan.value = g.lato; forza.gain.value = 0;
        Object.assign(s, { buffer: suono, loop: true, loopStart: INIZIO, loopEnd: INIZIO + GIRO }); s.playbackRate.value = g.passo; s.connect(filtro).connect(lato).connect(forza).connect(uscita); s.start(0, INIZIO + i * 4.7); return { ...g, forza };
      });
    } catch (e) { console.warn(e); }                                            // senza grilli la notte resta com'era
  }
  return {
    // buio: 0 giorno, 1 notte piena; suona: si sentono note di pianoforte
    passo(dt, buio, suona) {
      if (buio > .2 && !chiesto && audio.ctx) { chiesto = true; chiama(audio.ctx, audio.uscita); }      // si scarica solo quando scende la sera
      calma = suona ? 0 : Math.min(1, calma + dt / 4); attesa -= dt; if (!coro || !audio.ctx || attesa > 0) return; attesa = .15;
      const k = Math.min(1, Math.max(0, (buio - .55) / .45));
      for (const g of coro) g.forza.gain.setTargetAtTime(g.volume * k * (g.zitto + (1 - g.zitto) * calma), audio.ctx.currentTime, suona ? .12 : .7);
    },
    get stato() { return coro?.map(g => +g.forza.gain.value.toFixed(3)); },
  };
}
