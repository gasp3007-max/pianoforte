// Le dediche nascoste: chi suona le prime note di un brano riceve un biglietto per una persona importante di Giulio.
// Per aggiungerne una: le prime note (almeno sei, una alla volta) e il testo, scritto da Giulio. Scritte a mano: al posto di testo, immagine: './dediche/nome.webp' (la fa strumenti/prepara-dedica.mjs) e descrizione: le stesse parole, per chi usa un lettore di schermo.
import { tasto } from './brani.js';

export const DEDICHE = [
  { id: 'porz-goret', brano: 'Porz Goret, Yann Tiersen', note: 'Bb4 Cb5 Bb4 Gb4 F4 Eb5 Ab4', testo: '[la mia dedica]' },
  { id: 'preludio', brano: 'Preludio in Do maggiore, J. S. Bach', note: 'C4 E4 G4 C5 E5 G4 C5 E5', testo: '[la mia dedica]' },
];

const PAUSA = 4;                                                               // secondi di silenzio dopo i quali si ricomincia da capo
// si guardano le distanze tra una nota e l'altra: la melodia vale in qualunque tonalita' e a qualunque velocita'
export function creaOrecchio(dediche = DEDICHE) {
  const passi = l => l.slice(1).map((n, i) => n - l[i]), cercate = dediche.map(d => ({ d, passi: passi(d.note.split(' ').map(tasto)) })), lunga = Math.max(...cercate.map(c => c.passi.length)) + 1; let sentite = [], ultima = -Infinity;
  return {
    sente(n, quando) {                                                         // la dedica trovata, o null
      if (quando - ultima > PAUSA) sentite = []; ultima = quando; sentite.push(n); if (sentite.length > lunga) sentite.shift();
      const p = passi(sentite), trovata = cercate.find(c => p.length >= c.passi.length && c.passi.every((x, i) => x === p[p.length - c.passi.length + i])); if (trovata) sentite = []; return trovata?.d ?? null;
    },
    dimentica() { sentite = []; },
  };
}
