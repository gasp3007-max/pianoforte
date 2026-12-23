// Il vento nell'erba: la registrazione scelta da Giulio, che si ripete senza stacchi. Cresce quando passa la stessa folata che piega l'erba.
// Suono: "wind-noise" di jorge0000, https://freesound.org/people/Jorge0000/sounds/361053/ , licenza CC0 (uso libero).
const FILE = './suoni/vento.mp3', INIZIO = .5, GIRO = 60;                     // si ripete dal secondo .5 al 60.5: li' il suono continua identico

export function creaVento(audio) {
  let forza = null, attesa = 0;
  audio.quando(async (ctx, uscita) => {
    try {
      const r = await fetch(new URL(FILE, import.meta.url)); if (!r.ok) throw new Error(`vento: ${r.status}`);
      const s = ctx.createBufferSource(), entra = ctx.createGain(); s.buffer = await ctx.decodeAudioData(await r.arrayBuffer()); Object.assign(s, { loop: true, loopStart: INIZIO, loopEnd: INIZIO + GIRO });
      entra.gain.value = 0; entra.gain.setTargetAtTime(1, ctx.currentTime, 1.3); forza = ctx.createGain(); forza.gain.value = .4; s.connect(forza).connect(entra).connect(uscita); s.start(0, INIZIO);
    } catch (e) { console.warn(e); }                                          // senza vento il resto suona lo stesso
  });
  return { passo(dt, folata, quanto) { attesa -= dt; if (!forza || !audio.ctx || attesa > 0) return; attesa = .15; forza.gain.setTargetAtTime(.45 * (.8 + .9 * (folata(-5, 1) + folata(5, 1)) / 2) * quanto, audio.ctx.currentTime, .5); } };
}
