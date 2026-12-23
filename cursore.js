// Il cursore è lo stesso cerchio trasparente che invita a toccare. È un vero cursore del computer, con un'immagine nostra:
// così segue la mano all'istante anche mentre la scena 3D è impegnata. Al clic si stringe e lascia un'onda; col dito c'è solo l'onda.
const LATO = 32, RIPOSO = 10.5, SU = 14, GIU = 6.5;                           // oltre 32 punti il browser rimette la freccia vicino ai bordi
const pronti = new Map();
function immagine(r, pieno, scala) {
  const c = document.createElement('canvas'), m = LATO / 2; c.width = c.height = LATO * scala; const g = c.getContext('2d'); g.scale(scala, scala);
  const cerchio = (r, riempi, linea, largo) => { g.beginPath(); g.arc(m, m, r, 0, 7); if (riempi) { g.fillStyle = riempi; g.fill(); } if (linea) { g.strokeStyle = linea; g.lineWidth = largo; g.stroke(); } };
  cerchio(r, `rgb(255 255 255 / ${pieno})`); cerchio(r, null, 'rgb(16 11 7 / .3)', 3); cerchio(r, null, 'rgb(255 255 255 / .94)', 1.5); cerchio(2.6, 'rgb(16 11 7 / .28)'); cerchio(1.9, '#fff'); return `url(${c.toDataURL()})`;
}
function cursore(r) {
  const k = Math.round(r * 2) / 2; if (!pronti.has(k)) { const p = k < RIPOSO ? .4 - .28 * (k - GIU) / (RIPOSO - GIU) : .12 + .1 * (k - RIPOSO) / (SU - RIPOSO); pronti.set(k, [1, 2].map(s => immagine(k, p.toFixed(2), s))); }
  return pronti.get(k);
}

export function creaCursore(poco) {
  const pagina = document.documentElement, m = LATO / 2; let sopra = false, legato = false, premuto = false, r = RIPOSO, v = 0, messo = '', gira = 0, prima = 0;
  function metti() {
    const [uno, due] = cursore(Math.min(SU + .5, Math.max(GIU - .5, r))); if (uno === messo) return; messo = uno;
    pagina.style.cursor = `${uno} ${m} ${m}, auto`; pagina.style.cursor = `image-set(${uno} 1x, ${due} 2x) ${m} ${m}, auto`;       // la seconda e' piu' nitida; chi non la conosce tiene la prima
  }
  function passo(ora) {                                                       // una molla: si allarga e si stringe con un piccolo rimbalzo
    const dt = Math.min(.033, (ora - prima) / 1000 || .016), meta = premuto ? GIU : sopra || legato ? SU : RIPOSO; prima = ora;
    if (poco.matches) { r = meta; v = 0; } else for (let i = 0; i < 4; i++) { v += ((meta - r) * 520 - v * 30) * dt / 4; r += v * dt / 4; }
    if (Math.abs(meta - r) < .1 && Math.abs(v) < 2) { r = meta; v = 0; gira = 0; metti(); return; }
    metti(); gira = requestAnimationFrame(passo);
  }
  const muovi = () => { if (!gira) { prima = performance.now(); gira = requestAnimationFrame(passo); } };
  addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return; if (!pagina.classList.contains('col-mouse')) { pagina.classList.add('col-mouse'); metti(); }
    legato = !!e.target.closest?.('a, button'); muovi();
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { premuto = true; muovi(); } if (poco.matches) return;
    const o = document.createElement('i'); o.className = 'onda'; o.style.translate = `${e.clientX}px ${e.clientY}px`; document.body.append(o); setTimeout(() => o.remove(), 900);
  }, true);
  for (const fine of ['pointerup', 'pointercancel', 'blur']) addEventListener(fine, () => { if (premuto) { premuto = false; muovi(); } }, true);
  return { su(x) { if (x !== sopra) { sopra = x; muovi(); } }, via() { pagina.classList.remove('col-mouse'); pagina.style.cursor = ''; } };        // x: sotto c'e' qualcosa che si puo' toccare
}
