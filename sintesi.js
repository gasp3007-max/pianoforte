// Suoni PROVVISORI, calcolati: servono finche' non arrivano le registrazioni del pianoforte di Giulio. Solo conti, senza browser.
const caso = seme => () => { seme = seme * 1664525 + 1013904223 >>> 0; return seme / 2147483648 - 1; };
export const altezza = n => 440 * 2 ** ((n - 49) / 12);                       // il tasto 49 e' il La a 440

// una nota: tante vibrazioni che si spengono, le acute prima. Ognuna e' doppia, appena scordata e piu' lunga: e' quello che fa "respirare" una corda vera
export function creaNota(n, hz = 44100) {
  const f0 = altezza(n), k = (n - 1) / 87, spegne = .35 * (8 / .35) ** k, lungo = Math.min(7, 5.5 / spegne + .4), d = new Float32Array(Math.round(lungo * hz)), rigida = .00012 * 90 ** Math.max(0, k - .15), r = caso(n * 977);
  for (let p = 1; p <= 40; p++) {
    const f = p * f0 * Math.sqrt(1 + rigida * p * p); if (f > 9000) break;
    const forza = (Math.abs(Math.sin(p * Math.PI * .121)) + .05) * p ** -(.5 + 1.1 * k) * Math.exp(-((f / 3600) ** 1.4)) / (1 + (55 / f) ** 2);
    for (const [quanto, scorda, lento] of [[.74, 0, 1.5], [.26, .4 + .25 * r(), .42]]) {
      const w = 2 * Math.PI * f * 2 ** (scorda / 1200) / hz, giu = Math.exp(-(spegne * (1 + .1 * p) * lento + f * f * 6e-8) / hz), a = 2 * Math.cos(w) * giu, b = giu * giu, fase = r() * .6; let y1 = quanto * forza * Math.sin(fase - w) / giu, y2 = quanto * forza * Math.sin(fase - 2 * w) / b;
      for (let i = 0; i < d.length; i++) { const y = a * y1 - b * y2; d[i] += y; y2 = y1; y1 = y; }
    }
  }
  let feltro = 0, picco = 0; const m = .06 + .1 * k;                          // il colpo sordo del martelletto
  for (let i = 0; i < d.length; i++) { const t = i / hz; if (t < .08) { feltro += (r() - feltro) * m; d[i] = (d[i] + feltro * .9 * Math.exp(-t / .014)) * Math.min(1, t / .0015); } picco = Math.max(picco, Math.abs(d[i])); }
  const coda = Math.round(.25 * hz); for (let i = 0; i < d.length; i++) d[i] *= .8 / picco * Math.min(1, (d.length - i) / coda); return d;
}
// legno che si appoggia: un colpo basso e corto. tono: piu' alto, piu' piccolo il pezzo
export function creaLegno(tono, hz = 44100) {
  const d = new Float32Array(Math.round(.5 * hz)), r = caso(Math.round(tono * 100)); let s = 0, picco = 0;
  for (let i = 0; i < d.length; i++) { const t = i / hz; s += (r() - s) * .09; d[i] = (s * 2.2 * Math.exp(-t / .02) + [[92, 1, .07], [171, .7, .05], [287, .4, .035], [455, .2, .02]].reduce((a, [f, q, l]) => a + q * Math.sin(6.28318 * f * tono * t) * Math.exp(-t / l), 0) * .6) * Math.min(1, t / .003); picco = Math.max(picco, Math.abs(d[i])); }
  return d.map(v => v * .8 / picco);
}
// legno e feltro che scorrono: un soffio che cresce e cala
export function creaScorre(secondi, hz = 44100) {
  const d = new Float32Array(Math.round(secondi * hz)), r = caso(5); let a = 0, b = 0, g = 0, picco = 0;
  for (let i = 0; i < d.length; i++) { const x = i / d.length; a += (r() - a) * .11; b += (a - b) * .02; g += (r() - g) * .0012; d[i] = (a - b) * Math.sin(Math.PI * x) ** 1.5 * (.7 + 12 * Math.abs(g)); picco = Math.max(picco, Math.abs(d[i])); }
  return d.map(v => v * .8 / picco);
}
// quando gira come lavoro parallelo del browser: riceve [chiave, quale, valore] e rimanda i campioni, senza rallentare la scena
if (typeof WorkerGlobalScope !== 'undefined') onmessage = ({ data: [chiave, quale, valore] }) => { const d = { nota: creaNota, legno: creaLegno, scorre: creaScorre }[quale](valore); postMessage([chiave, d], [d.buffer]); };
