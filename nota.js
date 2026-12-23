// Una nota: che cosa fa ogni pezzo quando si preme un tasto. Solo conti, controllati anche in Blender (modello/controlla.mjs).
// tasto giu' -> la sua coda alza il cavalletto -> lo smorzatore lascia la corda -> il martelletto la colpisce e rimbalza
// -> resta fermo a meta' strada finche' il tasto e' premuto -> al rilascio tutto torna e lo smorzatore zittisce la corda.
const stringi = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const dolce = x => x * x * (3 - 2 * x);

// secondi. Il suono dovra' partire a COLPO, quando il martelletto tocca la corda
export const COLPO = .08, GIU = .075, MINIMO = .13, FERMO = .65;
export const SMORZATORI = 68;                                                 // gli acuti non hanno smorzatore: suonano finche' si spengono
// angoli a fine corsa (radianti): il tasto scende di 1 cm a 22 cm dal perno, la coda alza il cavalletto di 0,65 cm
export const ANGOLI = { tasto: Math.asin(1 / 22), cavalletto: -.128, smorzatore: .055 };
export const smorza = tasto => stringi(.35, .85, tasto);                       // lo smorzatore parte a meta' della corsa del tasto
export const durata = n => 3.2 * (.35 / 3.2) ** ((n - 1) / 87);               // quanto vibra la corda: i bassi a lungo, gli acuti poco

// t: secondi da quando il tasto e' stato premuto; r: secondi dal rilascio (negativo o null: ancora premuto)
// q: secondi da quando lo smorzatore si e' posato. Col pedale destro giu' resta null anche se il tasto e' tornato su
export function nota(n, t, r = null, q = r) {
  const su = r === null ? 0 : Math.max(0, r);
  const tasto = dolce(stringi(0, GIU, t)) * (1 - dolce(stringi(0, .13, su)));
  const martello = (t < COLPO ? Math.max(0, t / COLPO) ** 2 : 1 - (1 - FERMO) * (1 - (1 - stringi(COLPO, COLPO + .07, t)) ** 2)) * (1 - dolce(stringi(.02, .2, su)));
  const corda = t < COLPO ? 0 : Math.exp((COLPO - t) / durata(n)) * (n <= SMORZATORI ? Math.exp(-Math.max(0, (q ?? 0) - .07) / .06) : 1);
  return { tasto, martello, cavalletto: tasto, smorzatore: smorza(tasto), corda, finita: su > .25 && corda < .01 };
}
