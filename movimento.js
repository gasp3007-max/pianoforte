// L'apertura del pianoforte: dato un istante t (secondi dal clic) dice dove sta ogni cosa.
// Solo conti, niente grafica: così lo stesso movimento si può controllare anche in Blender (modello/controlla.mjs).
export const DURATA = 4.7;                                                    // la camera si ferma a 3,6, mentre si accendono le corde
const stringi = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const dolce = x => x * x * x * (x * (6 * x - 15) + 10);                       // parte e arriva da ferma
const frena = x => 1 - (1 - x) ** 3;

// camera: due inquadrature ricavate dalle immagini nel prato (immagine privata e aperto.jpeg) e un solo passaggio dall'una all'altra.
// La camera resta sempre in piano, a circa un metro da terra; il pianoforte sta a destra spostando l'obiettivo, non girando la camera.
export const DA_LONTANO = { distanza: 5.1, angolo: 36, altezza: 1.0, destra: .378, orizzonte: .48 };
export const DA_VICINO = { distanza: 3.0, angolo: 32, altezza: .9, destra: .348, orizzonte: .38 };
export const DA_MONDO = { distanza: 4.4, angolo: 32, altezza: .9, destra: .36, orizzonte: .465 };       // nei paesi: come nelle immagini di Giulio, il pianoforte dentro il luogo
export const DI_NOTTE = { distanza: 5.9, angolo: 32, altezza: .9, destra: .4, orizzonte: .72 };         // sotto le stelle: il pianoforte piccolo in basso, sopra quasi soltanto cielo
export const CAMPO = 35;                                                      // gradi, in verticale
const PERNO = [0, .02], MEZZO = .86;                                           // centro del pianoforte (x, z) e meta' del suo ingombro, in metri
export const sottoLeStelle = aspetto => sistema(DI_NOTTE, aspetto);
export function inquadra(s, aspetto, mondo = 0, altra = nelMondo) {
  const v = sistema({ ...Object.fromEntries(Object.keys(DA_LONTANO).map(k => [k, DA_LONTANO[k] + (DA_VICINO[k] - DA_LONTANO[k]) * s])), distanza: DA_LONTANO.distanza * (DA_VICINO.distanza / DA_LONTANO.distanza) ** s }, aspetto); if (!mondo) return v;
  const w = altra(aspetto), m = (a, b) => a.map((q, i) => q + (b[i] - q) * mondo); return { camera: m(v.camera, w.camera), guarda: v.guarda, sposta: m(v.sposta, w.sposta) };
}
export function sistema(v, aspetto) {                                          // da un'inquadratura alla posizione della camera, per lo schermo che c'e'
  let d = v.distanza;
  const mezzo = d => MEZZO / (d * Math.tan(CAMPO * Math.PI / 360) * aspetto);  // quanta parte di mezzo schermo occupa
  d *= Math.max(1, mezzo(d) / .9);                                             // schermi stretti: piu' indietro, e meno spostato a destra
  const destra = Math.max(0, Math.min(v.destra, .95 - mezzo(d))), a = v.angolo * Math.PI / 180;
  return { camera: [PERNO[0] + d * Math.sin(a), v.altezza, PERNO[1] + d * Math.cos(a)], guarda: [PERNO[0], v.altezza, PERNO[1]], sposta: [-destra / 2, .5 - v.orizzonte] };
}

// dove l'utente porta la camera da li': un po' attorno (giro, alza: radianti) e vicino (zoom da 0 a 1), fino al posto di chi suona, sopra la tastiera
// attorno c'e' una fotografia: ci si sposta meno, e piu' che girare si cammina di lato. Lo sguardo resta dov'e' la foto: segui dice quanto
export const LIMITI_MONDO = { sinistra: -.17, destra: .22, su: .07, giu: -.03 };
export const nelMondo = aspetto => sistema(aspetto < 1 ? { ...DA_MONDO, orizzonte: .5 } : DA_MONDO, aspetto);
export const segui = (giro, aspetto) => aspetto < 1 ? 0 : Math.tan(giro) * (giro > 0 ? 1.2 : .5) / (2 * Math.tan(CAMPO * Math.PI / 360) * aspetto);
export const LIMITI = { giro: .56, su: .24, giu: -.05};
export const latoMassimo = aspetto => Math.min(.6, Math.max(.1, .7 - POSTO.distanza * Math.tan(CAMPO * Math.PI / 360) * aspetto));       // fin dove si scorre: l'ultimo tasto arriva al bordo dello schermo
const TASTIERA = [.75, .34], POSTO = { distanza: .78, alto: .66 };            // altezza e profondita' dei tasti; quanto vicino e quanto dall'alto si arriva
export function avvicina(v, { giro, alza, zoom, lato }) {
  const e = 1 - (1 - zoom) ** 2, x = v.camera[0] - v.guarda[0], z = v.camera[2] - v.guarda[2], r = Math.hypot(x, z), d = r * (POSTO.distanza / r) ** zoom;
  const g = Math.atan2(x, z) * (1 - e) + giro, su = POSTO.alto * zoom ** 1.4 + alza * (1 - .5 * zoom), verso = [lato, ...TASTIERA], guarda = v.guarda.map((q, i) => q + (verso[i] - q) * e);
  return { camera: [guarda[0] + d * Math.sin(g) * Math.cos(su), Math.max(.55, guarda[1] + d * Math.sin(su)), guarda[2] + d * Math.cos(g) * Math.cos(su)], guarda, sposta: v.sposta.map(q => q * (1 - e)) };
}

// il pannello sale dritto, senza venire avanti e senza inclinarsi: parte piano e accelera finche' esce in alto dall'inquadratura
const SALITA = 270;                                                           // cm: abbastanza anche per gli schermi alti dei telefoni

// quanto si puo' far trasparire una corda attraverso la meccanica: 1 se la si guarda dall'apertura davanti, 0 di lato e da dietro
export function traspare(camera, x, z = -.2) {
  if (camera.z < .1) return 0;
  const passa = x + (camera.x - x) * (.01 - z) / (camera.z - z);              // dove lo sguardo attraversa il piano dell'apertura
  return 1 - stringi(.62, .74, Math.abs(passa));
}

// ritorno alla strada della camera da dove l'utente l'ha portata: gira attorno al pianoforte, senza tagli e senza attraversarlo
export function raggiungi(da, a, s) {
  const polare = p => ({ r: Math.hypot(p[0] - PERNO[0], p[2] - PERNO[1]), g: Math.atan2(p[0] - PERNO[0], p[2] - PERNO[1]), y: p[1] }), A = polare(da), B = polare(a);
  const giro = ((B.g - A.g + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, g = A.g + giro * s;
  const r = Math.max(A.r + (B.r - A.r) * s, Math.min(1.9, 4 * 1.9 * s * (1 - s)));                                   // a meta' strada sta largo
  return [PERNO[0] + r * Math.sin(g), A.y + (B.y - A.y) * s, PERNO[1] + r * Math.cos(g)];
}

// chi apre il pianoforte lo sente rispondere: un Do maggiore largo, con il Re in cima. [tasto, quando scende]: la mano lo sgrana appena
export const ACCORDO = [[16, .02], [28, .036], [35, .058], [44, .08], [54, .104]], QUANDO = new Map(ACCORDO);
export const CORDE = ['corda_stanza_1_musica', 'corda_stanza_2_mondi', 'corda_stanza_3_pensieri', 'corda_stanza_4_cantiere'];
const colpo = (t, giu, su) => t <= 0 ? 0 : t < giu ? Math.sin(t / giu * Math.PI / 2) : t < giu + su ? Math.cos((t - giu) / su * Math.PI / 2) ** 2 : 0;

export const ACCENSIONE = i => 3.3 + i * .3;                                   // le quattro corde si accendono a vista libera, una dopo l'altra
export function stato(t, torna = false) {                                      // torna: si sta richiudendo, e l'accordo non si risuona
  const c = stringi(1, 2, t), giro = 100 * (dolce(c ** .8) + .02 * Math.sin(stringi(.8, 1, c) * Math.PI));   // il coperchio e' pesante: supera appena il punto e si posa
  const u = stringi(1.35, 2.8, t);
  return {
    arrivo: dolce(stringi(0, 3.6, t) ** .8),                                  // accelera presto, frena a lungo
    coperchio: giro, pannello: { su: SALITA * u ** 2.4, visibile: u < 1 },
    // ogni tasto scende appena prima del suo martelletto, come in un pianoforte vero
    tasto: n => !torna && QUANDO.has(n) ? frena(stringi(QUANDO.get(n), QUANDO.get(n) + .09, t)) * (1 - dolce(stringi(1.25, 1.5, t))) : 0,
    martello: n => !torna && QUANDO.has(n) ? colpo(t - QUANDO.get(n), .06, .3) : 0,
    corde: CORDE.map((_, i) => dolce(stringi(ACCENSIONE(i), ACCENSIONE(i) + .45, t))),
    buio: dolce(stringi(3.1, 4.2, t)),
  };
}
