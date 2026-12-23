// Il caricamento: una tastiera di 88 tasti che si accende da sinistra a destra. Copre tutto finche' la scena non e' davvero pronta.
// I tasti li disegna la pagina (index.html), cosi' si vedono subito, prima che arrivi il resto.
export function creaCaricamento(poco) {
  const velo = document.getElementById('attesa'), tasti = [...velo.querySelectorAll('i')]; let vero = 0, visto = 0, accesi = 0, prima = performance.now(), fine = null, chiuso = false;
  function passo() {
    if (chiuso) return; const ora = performance.now(), dt = Math.min(.1, (ora - prima) / 1000); prima = ora;
    visto = poco.matches ? vero : Math.min(vero, visto + dt * Math.max(.25, (vero - visto) * 5));                    // insegue il progresso vero, senza scatti
    const n = Math.round(visto * tasti.length); while (accesi < n) tasti[accesi++].className += ' si'; velo.setAttribute('aria-valuenow', Math.round(visto * 100));
    if (fine && accesi === tasti.length) { chiuso = true; setTimeout(fine, poco.matches ? 0 : 420); return; }
    setTimeout(passo, 16);                                                    // non requestAnimationFrame: deve finire anche se la scheda e' nascosta
  }
  passo();
  return { a(v) { vero = Math.max(vero, Math.min(1, v)); }, pronto() { vero = 1; return new Promise(r => { fine = r; }); }, smetti() { chiuso = true; } };
}
