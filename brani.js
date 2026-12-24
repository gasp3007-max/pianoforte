// I brani che il pianoforte sa suonare da solo. Le stesse note servono a incidere lo spartito (strumenti/incidi-spartito.mjs).
// Preludio: note verificate, battuta per battuta, con l'edizione libera (CC0) del Mutopia Project. Porz Goret: vedi porz-goret.js.
import { battute as porzGoret, FORZE as PIANI } from './porz-goret.js';

const GRADI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, SEGNI = { '#': 1, b: -1, '': 0 };
export const tasto = nome => { const [, g, s, o] = /^([A-G])([#b]?)(\d)$/.exec(nome); return GRADI[g] + SEGNI[s] + 12 * (+o + 1) - 20; };      // C4 -> 40, il do centrale

// battute 1-32: cinque note. Le prime due alla sinistra e tenute, le altre tre alla destra, due volte; il disegno si ripete a ogni mezza battuta
const ARPEGGI = `C4 E4 G4 C5 E5|C4 D4 A4 D5 F5|B3 D4 G4 D5 F5|C4 E4 G4 C5 E5|C4 E4 A4 E5 A5|C4 D4 F#4 A4 D5|B3 D4 G4 D5 G5|B3 C4 E4 G4 C5|A3 C4 E4 G4 C5|D3 A3 D4 F#4 C5|G3 B3 D4 G4 B4
G3 Bb3 E4 G4 C#5|F3 A3 D4 A4 D5|F3 Ab3 D4 F4 B4|E3 G3 C4 G4 C5|E3 F3 A3 C4 F4|D3 F3 A3 C4 F4|G2 D3 G3 B3 F4|C3 E3 G3 C4 E4|C3 G3 Bb3 C4 E4|F2 F3 A3 C4 E4|F#2 C3 A3 C4 Eb4
Ab2 F3 B3 C4 D4|G2 F3 G3 B3 D4|G2 E3 G3 C4 E4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|G2 Eb3 A3 C4 F#4|G2 E3 G3 C4 G4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|C2 C3 G3 Bb3 E4`.split(/[|\n]/).map(b => b.split(' '));
// battute 33 e 34: due note tenute e quattordici che scendono. 35: l'accordo finale
const CODA = ['C2 C3 F3 A3 C4 F4 C4 A3 C4 A3 F3 A3 F3 D3 F3 D3', 'C2 B2 G4 B4 D5 F5 D5 B4 D5 B4 G4 B4 D4 F4 E4 D4'].map(b => b.split(' ')), FINE = 'C2 C3 E4 G4 C5'.split(' ');

// ogni nota: battuta (da 1), posto (0-15, in sedicesimi), quanto dura scritta, chi la suona
function battute() {
  const l = ARPEGGI.map(([a, b, c, d, e]) => [0, 8].flatMap(k => [{ nome: a, posto: k, dura: 8, mano: 'sotto' }, { nome: b, posto: k + 1, dura: 7, mano: 'sopra' }, ...[c, d, e, c, d, e].map((nome, i) => ({ nome, posto: k + 2 + i, dura: 1, mano: 'destra' }))]));
  for (const b of CODA) l.push([{ nome: b[0], posto: 0, dura: 16, mano: 'sotto' }, { nome: b[1], posto: 1, dura: 15, mano: 'sopra' }, ...b.slice(2).map((nome, i) => ({ nome, posto: 2 + i, dura: 1, mano: 'destra' }))]);
  l.push(FINE.map((nome, i) => ({ nome, posto: 0, dura: 16, mano: i < 2 ? 'sotto' : 'destra' }))); return l;
}

// quanto forte ogni battuta: cresce verso le armonie piu' tese (22-24, 28) e si spegne alla fine
const FORZE = [.4, .42, .43, .4, .46, .42, .45, .4, .37, .41, .38, .42, .38, .4, .36, .35, .36, .4, .38, .43, .43, .5, .52, .47, .48, .49, .5, .56, .52, .47, .44, .41, .38, .35, .32];

// sedicesimi: quanti in una battuta. prato: se il foglio puo' stare nel prato; gli altri sono solo nella sala
export const BRANI = [{
  id: 'porz-goret', titolo: 'Porz Goret', autore: 'Yann Tiersen', battute: porzGoret(), sedicesimi: 12, sedicesimo: .19, forze: PIANI, prato: true, registrazione: './registrazioni/porz-goret',
  pagine: [1, 2, 3, 4].map((n, i) => ({ immagine: `./spartito/porz-goret-${n}.webp`, da: [1, 27, 51, 75][i] })),
}, {
  id: 'preludio', titolo: 'Preludio in Do maggiore', autore: 'J. S. Bach', battute: battute(), sedicesimi: 16, sedicesimo: .222, forze: FORZE,
  pagine: [{ immagine: './spartito/preludio-1.webp', da: 1 }, { immagine: './spartito/preludio-2.webp', da: 19 }],
}];

// da spartito a istanti: { t, n, forza, giu } per i tasti e { t, pedale } per il pedale destro, in ordine
export function istanti(brano) {
  const l = [], q = brano.sedicesimo, quanti = brano.sedicesimi; let t = .6; const pagine = [];
  brano.battute.forEach((note, i) => {
    const b = i + 1, ultime = brano.battute.length - b, passo = q * [1.9, 1.36, 1.1, 1.03][Math.min(3, ultime)], p = brano.pagine.findIndex(p => p.da === b); if (p > 0) pagine.push({ t, pagina: p });
    for (const x of note) {
      const fine = !ultime, lento = x.posto > quanti - 5 && ultime === 1 ? (x.posto - quanti + 5) * .03 : 0, inizio = t + x.posto * passo + lento + (fine ? tasto(x.nome) / 88 * .22 : 0);      // l'ultimo accordo si apre appena, dal basso
      const peso = x.mano === 'destra' ? .92 + .1 * ((x.posto - 2) % 3 === 2) : x.mano === 'sotto' ? 1.12 : .98, respiro = 1 + .03 * Math.sin(b * 2.7 + x.posto * 1.9);
      l.push({ t: inizio, n: tasto(x.nome), forza: brano.forze[i] * peso * respiro, giu: true }, { t: inizio + Math.max(.09, x.dura * passo * (fine ? 1 : .93)), n: tasto(x.nome), giu: false });
    }
    l.push({ t: t + .02, pedale: false }, { t: t + passo * .7, pedale: true }); t += quanti * passo;                // il pedale cambia a ogni battuta, con l'armonia
  });
  l.push({ t: t + 1.4, pedale: false }); return { eventi: l.sort((a, b) => a.t - b.t || (a.giu === true) - (b.giu === true)), pagine, dura: t + 2.2 };
}
