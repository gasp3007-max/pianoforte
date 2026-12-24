// Porz Goret di Yann Tiersen, come lo suona Giulio: le note sono state ricavate dalla sua registrazione, battuta per battuta.
// 103 battute in 6/8, sei bemolli. La sinistra ripete sempre lo stesso giro di sei armonie; sopra cambia il canto.
// Gli istanti in registrazioni/porz-goret.json sono stati rifiniti a mano dopo allinea-brano.mjs (code di frase, battute 26, 30, 42, 49, 86, 90): non rifarli senza motivo.
// Ogni nota: nome, posto (0-11, in sedicesimi), dura, mano.
const GIRO = [['Eb3', 'Gb3', 'Bb3', 'Gb4'], ['Db3', 'F3', 'Ab3', 'Eb4'], ['C3', 'Eb3', 'Ab3', 'Eb4'], ['Cb3', 'F3', 'Ab3', 'Cb4'], ['Bb2', 'Eb3', 'Gb3', 'Bb3'], ['Bb2', 'D3', 'Ab3', 'Bb3']];      // i due bassi, e le due note che rispondono

// i tre modi della sinistra: le due note insieme, una per volta, o in sedicesimi
const INSIEME = ([a, b, c, d]) => [[a, 0, 2], [b, 6, 2], ...[2, 4, 8, 10].flatMap(p => [[c, p, 2], [d, p, 2]])];
const UNA = ([a, b, c, d]) => [[a, 0, 2], [b, 6, 2], ...[2, 8].flatMap(p => [[c, p, 2], [d, p + 2, 2]])];
const MOSSA = ([a, b, c, d]) => [[a, 0, 1], [b, 6, 1], ...[2, 4, 8, 10].map(p => [d, p, 1]), ...[1, 3, 5, 7, 9, 11].map(p => [c, p, 1])];

const alza = (nome, k) => nome.replace(/\d/, o => +o + k);
// il canto semplice, con la notina che lo annuncia. fiorito: la nota lunga comincia con un mordente
function semplice(k, fiorito) {
  const g = (p, a, v, d) => fiorito ? [[a, p, 1], [v, p + 1, 1], [a, p + 2, d - 2]] : [[a, p, d]];
  return [[['Cb5', 5, 1], ...g(6, 'Bb4', 'Cb5', 5), ['Gb4', 11, 1]], g(0, 'F4', 'Gb4', 12), [['Eb5', 5, 1], ...g(6, 'Ab4', 'Eb5', 5), ['Bb4', 11, 1]], [...g(0, 'Eb4', 'Bb4', 11), ['F4', 11, 1]],
    [...g(0, 'Gb4', 'Ab4', 11), [fiorito ? 'Ab4' : 'Cb5', 11, 1]], fiorito ? [['A4', 0, 6], ['Bb4', 6, 6]] : [['Bb4', 0, 12]]].map(b => b.map(([n, p, d]) => [alza(n, k), p, d]));
}
// il canto a ottave spezzate: la nota alta sul tempo, quella sotto subito dopo
const OTTAVE = ['Bb5*6', 'Bb5 Bb5 Cb6 Bb5 Bb5 Gb5', 'F5*6', 'F5 F5 F5 Eb6 Eb6 Eb6', 'Ab5*6', 'Ab5 Ab5 Ab5 Bb5 Bb5 Bb5', 'Eb5*6', 'Eb5 Eb5 Eb5 F5 F5 F5', 'Gb5*6', 'Gb5 Gb5 Gb5 Cb6 Cb6 Cb6', 'Bb5*6', 'Bb5*6'].map(r => r.includes('*') ? Array(6).fill(r.split('*')[0]) : r.split(' '));
const spezzate = k => OTTAVE.map(l => l.flatMap((n, i) => [[alza(n, k), 2 * i, 1], [alza(n, k - 1), 2 * i + 1, 1]]));
// il canto a ottave tenute
const tenute = l => l.map(b => b.flatMap(([n, p, d]) => [[n, p, d], [alza(n, 1), p, d]]));
const SECONDO = tenute([[['Gb5', 0, 12]], [['F5', 8, 2], ['Eb5', 10, 2]], [['Ab4', 0, 12]], [['Eb5', 8, 4]], [['Gb5', 0, 12]], [['F5', 8, 2], ['Eb5', 10, 2]], [['Ab4', 0, 12]], [['Cb5', 8, 4]], [['Bb4', 0, 12]], [['Cb5', 8, 4]], [['Bb4', 0, 12]], []]);
const QUARTO = tenute([[['Bb4', 0, 12]], [['Cb5', 4, 2], ['Bb4', 6, 4], ['Gb4', 10, 2]], [['F4', 0, 12]], [['Eb4', 8, 4]], [['Ab4', 0, 12]], [['Bb4', 8, 4]], [['Eb4', 0, 12]], [['F4', 8, 4]], [['Gb4', 0, 12]], [['Cb5', 8, 4]], [['Bb4', 0, 12]], []]);
// il canto intrecciato: sei note per ogni mezza battuta
const mi = 'Bb4 F4 Gb4 F4 Eb4 Ab4', re = 'Eb5 F4 Ab4 F4 Ab4 Db5';
const INTRECCIO = [[mi, mi], [mi, 'Bb4 F4 Gb4 Eb5 F4 Eb5'], [re, re], [re, re], ...Array(2).fill(['F5 Ab4 C5 Ab4 C5 Db5', 'Eb5 Ab4 C5 Ab4 C5 Db5']), ...Array(2).fill(['F5 Ab4 Bb4 Ab4 Bb4 Cb5', 'Eb5 Ab4 Bb4 Ab4 Bb4 Cb5']), ...Array(2).fill(['F5 Gb4 Ab4 Gb4 Ab4 Bb4', 'Eb5 Gb4 Ab4 Gb4 Ab4 Bb4']),
  Array(2).fill('Eb5 F4 Gb4 F4 Gb4 Ab4'), Array(2).fill('D5 F4 Gb4 F4 Gb4 Ab4')].map(m => m.flatMap((r, h) => r.split(' ').map((n, i) => [n, h * 6 + i, 1])));

export function battute() {
  const b = [], metti = (sinistra, destra) => b.push([...sinistra.map(([nome, posto, dura]) => ({ nome, posto, dura, mano: 'sinistra' })), ...destra.map(([nome, posto, dura]) => ({ nome, posto, dura, mano: 'destra' }))]);
  const sei = canto => GIRO.forEach((g, i) => metti(INSIEME(g), canto[i] ?? [])), dodici = (modo, canto) => GIRO.forEach((g, i) => { metti(modo(g), canto[2 * i]); metti(modo(g), canto[2 * i + 1]); });
  sei([]); sei(semplice(0)); sei(semplice(0, true));
  dodici(INSIEME, spezzate(0)); dodici(UNA, spezzate(1)); dodici(MOSSA, SECONDO); dodici(MOSSA, INTRECCIO); dodici(MOSSA, QUARTO); dodici(MOSSA, spezzate(0));
  // battuta 80: qui Giulio anticipa il secondo basso
  b[79] = [...b[79].filter(x => x.mano === 'destra' && x.posto < 11 || x.posto < 4), ...[['Gb3', 4], ['Bb3', 6], ['Gb4', 7], ['Bb3', 8], ['Gb4', 9], ['Bb3', 10], ['Gb4', 11]].map(([nome, posto]) => ({ nome, posto, dura: 1, mano: 'sinistra' }))].sort((x, y) => x.posto - y.posto);
  sei(semplice(1)); sei(semplice(1, true)); metti([['Eb3', 0, 12]], [['Eb5', 0, 12], ['Eb6', 0, 12]]); return b;
}
// quanto forte ogni battuta, se si sentono le singole note al posto della registrazione
export const FORZE = [[18, .4], [12, .46], [12, .5], [12, .45], [12, .43], [12, .43], [12, .48], [12, .38], [1, .34]].flatMap(([n, f]) => Array(n).fill(f));
