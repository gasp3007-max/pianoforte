// Tutto il suono del sito passa di qui: vento e pianoforte. Parte solo dopo un tocco (prima il browser non lo permette)
// e si spegne con un solo comando, che ricorda la scelta.
export function creaAudio(bottone) {
  let ctx = null, uscita = null, voluto = true, freno = null, coda = null, nellaSala = false; const attesa = []; try { voluto = localStorage.getItem('suono') !== 'no'; } catch { /* memoria del browser spenta: si parte accesi */ }
  const volume = (v, secondi) => uscita.gain.setTargetAtTime(v, ctx.currentTime, secondi / 3), mostra = () => bottone.setAttribute('aria-pressed', voluto);
  // sull'iPhone la levetta del silenzioso spegne i suoni fatti cosi', ma non i video: 'playback' dice che qui si suona davvero (da iOS 17). Spento il suono, la musica di altre app puo' tornare
  const sessione = () => { try { if (navigator.audioSession) navigator.audioSession.type = voluto ? 'playback' : 'auto'; } catch { /* resta come decide il telefono */ } };
  const riprendi = () => { if (ctx && voluto && !document.hidden) ctx.resume(); };
  function accendi() {
    if (ctx) { if (ctx.state !== 'running') riprendi(); return; }      // anche 'interrupted': Safari, dopo una telefonata o un'altra scheda
    sessione(); ctx = new AudioContext({ latencyHint: 'interactive' }); uscita = ctx.createGain(); uscita.gain.value = voluto ? 1 : 0;
    freno = ctx.createDynamicsCompressor(); Object.entries({ threshold: -9, knee: 6, ratio: 12, attack: .002, release: .15 }).forEach(([k, v]) => { freno[k].value = v; }); uscita.connect(freno).connect(ctx.destination);      // tanti tasti insieme non devono gracchiare
    if (!voluto) ctx.suspend(); for (const f of attesa.splice(0)) f(ctx, uscita); if (nellaSala) api.sala(true); mostra(); bottone.hidden = false;
  }
  const TOCCHI = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];     // ogni browser ha il suo tocco che vale come permesso
  for (const tocco of TOCCHI) addEventListener(tocco, accendi, true);
  bottone.onclick = () => {
    voluto = !voluto; try { localStorage.setItem('suono', voluto ? 'si' : 'no'); } catch { /* vale solo per questa visita */ } mostra(); sessione();
    if (voluto) { ctx.resume(); volume(1, 1); } else { volume(0, .5); setTimeout(() => { if (!voluto) ctx.suspend(); }, 900); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend(); else riprendi(); });
  const api = {
    // in sala ogni suono lascia una coda, come in un teatro vuoto; nel prato no. La coda e' calcolata: rumore che si spegne in due secondi
    sala(si) {
      nellaSala = si; if (!ctx) return; if (!coda && si) {
        const b = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate), c = ctx.createConvolver(); coda = ctx.createGain(); coda.gain.value = 0;
        for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { const s = i / ctx.sampleRate; l += (Math.random() * 2 - 1 - l) * (.12 + .5 * Math.exp(-s * 3.2)); d[i] = s < .018 ? 0 : l * Math.exp(-s * 3.4); } }      // gli acuti si spengono prima
        c.buffer = b; uscita.connect(coda).connect(c).connect(freno);
      }
      coda?.gain.setTargetAtTime(si ? .3 : 0, ctx.currentTime, .3);
    },
    quando(f) { if (ctx) f(ctx, uscita); else attesa.push(f); },              // chiama f appena il suono e' permesso
    get ctx() { return ctx && voluto && !document.hidden ? ctx : null; },     // null: adesso non si deve sentire niente
    get uscita() { return uscita; },
    spegni() { for (const tocco of TOCCHI) removeEventListener(tocco, accendi, true); ctx?.close(); ctx = null; voluto = false; bottone.hidden = true; },
  };
  return api;
}
