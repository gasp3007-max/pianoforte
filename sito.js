// La scena del sito: il pianoforte nel prato. Si apre con un clic; aperto, alcuni tasti portano a una stanza, e lo si scopre passandoci sopra.
// Dove si trova chi guarda è scritto nell'indirizzo (#aperto, #musica…): così funzionano il tasto indietro del browser e i collegamenti diretti.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ACCENSIONE, CAMPO, DURATA, LIMITI, LIMITI_MONDO, avvicina, inquadra, latoMassimo, segui, sottoLeStelle, stato } from './movimento.js';
import { creaLacca } from './lacca.js';
import { NASCOSTO, raggruppa } from './raggruppa.js';
import { creaAudio } from './audio.js';
import { creaCaricamento } from './caricamento.js';
import { creaCursore } from './cursore.js';
import { creaPellicola } from './pellicola.js';
import { creaPrato, versoSole } from './prato.js';
import { FARI, INGRESSO, RITORNO, SCAMBIO, TUTTO, creaMiscela, riflessiBianchi, svelto, tempi } from './limbo.js';
import { BRANI } from './brani.js';
import { creaBiglietto } from './biglietto.js';
import { creaOrecchio } from './dediche.js';
import { creaEsecutore } from './esecutore.js';
import { creaFoglio } from './foglio.js';
import { preparaPedali } from './pedali.js';
import { preparaPezzi } from './pezzi.js';
import { preparaTasti } from './tasti.js';
import { preparaLeggio } from './leggio.js';
import { creaNotte } from './notte.js';
import { creaOggetti } from './oggetti.js';
import { creaSuperficie } from './superficie.js';
import { creaVento } from './vento.js';
import { creaGrilli } from './grilli.js';
import { creaVoce } from './voce.js';
import { TEMPO, creaCantiere } from './cantiere.js';
import { creaMetronomo } from './metronomo.js';

const ATTESA = 6;                                                             // secondi di quiete prima che compaia un suggerimento
const ZONA = 3;                                                               // quanti tasti a destra e a sinistra della nota di una stanza portano a quella stanza
const SALA = 0, MONDI = 1, PENSIERI = 2, CANTIERE = 3;                                      // le stanze che sono un luogo attorno al pianoforte: la sala da concerto; il bianco con i quattro oggetti, da cui si va nei paesi; lo stesso prato, di notte; lo stesso pianoforte, meta' finito e meta' disegno
const APRE = 1.25, SALTO = .6;                                                  // quanto piu' svelto del suo tempo si apre il pianoforte; dopo quanti secondi un tocco salta il passaggio (prima sarebbe un doppio clic)
const SERA = 3.6, LUNA = 0xa9c2f2;                                            // secondi dal giorno alla notte; la luce della luna
const MONDO = { 4: { id: 'orleans', nome: 'Orle\u0301ans'.normalize(), cosa: 'loira' }, 5: { id: 'shanghai', nome: 'Shanghai', cosa: 'shanghai' }, 6: { id: 'torino', nome: 'Torino', cosa: 'torino' } }, PAESI = [4, 5, 6];      // i paesi: dopo le quattro stanze ci sono altri tre collegamenti, nell'ordine della sua vita
const durata = l => l === 'sala' ? TUTTO : l === 'limbo' ? 3.2 : 6.6;                                // quanto dura il passaggio verso ogni luogo
const $ = id => document.getElementById(id), pagina = document.documentElement;
const scena = $('scena'), voci = [...document.querySelectorAll('nav a')], stanze = voci.map(a => $(a.hash.slice(1)));
const colDito = matchMedia('(hover: none)').matches;                           // chi non ha il cursore non puo' sfiorare: i nomi restano in vista, e un tocco solo basta
const poco = matchMedia('(prefers-reduced-motion: reduce)');                   // chi ha le animazioni ridotte passa subito al risultato
let renderer, audio, vento, grilli, cursore, caricamento, spento = !pagina.classList.contains('tre-d');                    // gia' spento: pagina semplice scelta a mano

// se il 3D non parte o si interrompe resta la pagina semplice, con tutte le stanze
function semplice() {
  spento = true; renderer?.setAnimationLoop(null); audio?.spegni(); cursore?.via(); caricamento?.smetti(); pagina.className = 'semplice'; delete pagina.dataset.luogo; document.title = 'Giulio';
  for (const a of voci) a.removeAttribute('style'); for (const s of stanze) s.inert = false; for (const a of voci.splice(4)) a.remove(); stanze.splice(4);
  $(location.hash.slice(1))?.scrollIntoView();
}
if (!spento) try { renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' }); } catch { semplice(); }

// i pensieri: un file di testo per ognuno, raccolti in pensieri.json (vedi pensieri/_leggimi.txt). Stanno anche nella pagina semplice
const quando = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const pensieri = await fetch(new URL('./pensieri.json', import.meta.url)).then(r => r.ok ? r.json() : [], () => []), crea = (n, testo) => Object.assign(document.createElement(n), testo === undefined ? {} : { textContent: testo });
const articoli = pensieri.map(p => { const a = crea('article'), t = crea('time', quando(p.data)); t.dateTime = p.data; a.tabIndex = -1; a.append(crea('h3', p.titolo), t, ...p.testo.map(q => crea('p', q))); return a; });
if (articoli.length) { $('pensieri').querySelector('.segnaposto').remove(); $('pensieri').firstElementChild.append(...articoli.toReversed()); }      // nella pagina semplice, dal piu' recente

const dolce = x => x * x * (3 - 2 * x);
// i foglietti di In cantiere: un file di testo per ognuno, raccolti in cantiere.json (vedi cantiere/_leggimi.txt)
const lavori = await fetch(new URL('./cantiere.json', import.meta.url)).then(r => r.ok ? r.json() : [], () => []);
if (lavori.length) { $('in-cantiere').querySelector('.segnaposto').remove(); $('in-cantiere').firstElementChild.append(...lavori.map(l => { const a = crea('article'); a.append(crea('h3', l.titolo), ...l.testo.map(q => Object.assign(crea('p', q), { className: l.vuoto ? 'segnaposto' : '' }))); return a; })); }
const respiro = () => new Promise(r => setTimeout(r, 0));                      // lascia che la pagina si ridisegni tra un lavoro lungo e l'altro
if (renderer) { for (const [i, p] of Object.entries(MONDO)) { const a = voci[i] ??= document.createElement('a'); a.textContent = p.nome; a.href = '#' + p.id; stanze[i] = stanze[MONDI]; } voci[MONDI].after(voci[4], voci[5], voci[6]); avvia().catch(e => { console.error(e); semplice(); }); }

async function avvia() {
  const telefono = matchMedia('(pointer: coarse) and (max-width: 1000px)').matches;
  renderer.domElement.addEventListener('webglcontextlost', semplice); caricamento = creaCaricamento(poco); caricamento.a(.06);
  const peso = telefono ? 3.3e6 : 6.2e6, modello = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./modello/pianoforte-${telefono ? 'telefono' : 'computer'}.glb`, e => caricamento.a(.06 + .7 * Math.min(1, e.loaded / (e.total || peso))));
  modello.catch(() => {}); await respiro();                                    // il modello comincia ad arrivare mentre si prepara il prato; l'errore, se c'e', si legge piu' sotto
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; scena.append(renderer.domElement);
  const mondo = new THREE.Scene(), cam = new THREE.PerspectiveCamera(CAMPO, 1, .1, 600), pellicola = creaPellicola(renderer, cam, telefono);
  const prato = creaPrato({ renderer, telefono, camere: [0, 1].map(s => inquadra(s, innerWidth / innerHeight).camera) }); mondo.add(prato.insieme); await respiro();
  mondo.environment = prato.riflessi(); mondo.environmentIntensity = 1.25;
  const sole = new THREE.DirectionalLight(0xffd9ae, 2.6); sole.castShadow = true; sole.position.set(-.86, .42, .5).multiplyScalar(6); mondo.add(sole);     // la luce del cielo chiaro a sinistra
  const lume = new THREE.PointLight(0xffb468, 0, 2.6, 2); mondo.add(lume);     // di notte la corda dei Pensieri rischiara l'interno del pianoforte
  sole.shadow.mapSize.setScalar(2048); Object.assign(sole.shadow, { radius: 6, bias: -.0003, normalBias: .002 });
  Object.assign(sole.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 12 });

  // sul telefono: niente menu, niente testo selezionato, niente ingrandimento della pagina. Due dita servono solo ad avvicinarsi al pianoforte
  for (const n of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange']) document.addEventListener(n, e => { if (!spento) e.preventDefault(); }, { passive: false });
  for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, e => { if (!spento && e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  cursore = creaCursore(poco); audio = creaAudio($('suono')); vento = creaVento(audio); grilli = creaGrilli(audio);
  let densita = 1, dritto = innerWidth < innerHeight, riseminato = () => {}, nitido = () => {};                                                            // punti disegnati: mai piu' di 2,6 milioni, meno se il computer fatica
  const misura = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(densita * Math.min(devicePixelRatio, telefono ? 2 : 1.5, Math.max(1, Math.sqrt(2.6e6 / (w * h))))); renderer.setSize(w, h); pellicola.misura(w, h); cam.aspect = w / h; if (dritto !== w < h) { dritto = w < h; prato.semina([0, 1].map(s => inquadra(s, w / h).camera)); riseminato(); }     // telefono girato: l'erba si rimette davanti a chi guarda
    prato.uniformi.pixel.value = 2 * Math.tan(CAMPO * Math.PI / 360) / (h * renderer.getPixelRatio()); };
  addEventListener('resize', misura); misura();

  const arrivato = await modello; if (spento) return; caricamento.a(.8); await respiro(); await accendi(arrivato);

  async function accendi({ scene: modello, parser }) {
    const nodi = new Set(); for (const [o, a] of parser.associations) if (a?.nodes !== undefined) nodi.add(o);
    modello.traverse(o => { if (o.isMesh) for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) if (t) t.anisotropy = 8; if (o.isMesh && o.material.name === 'ottone_pedali') { o.material.roughness = .4; o.material.color.set(0xdcb880); } });      // i pedali sono ottone lucidato: riflettono, invece di sembrare dipinti
    const metronomo = creaMetronomo(modello); nodi.add(metronomo.insieme); const lacca = creaLacca(modello, prato.uniformi), gruppi = raggruppa(modello, { telefono }); mondo.add(gruppi.insieme, modello);
    const tasti = preparaTasti(modello, cam), pezzi = preparaPezzi({ modello, cam, tasti }), corde = pezzi.corde, voce = creaVoce(audio, corde), pedali = preparaPedali({ modello, tasti, voce, poco }), piedi = new Map();       // piedi: che pedale sta premendo ogni dito
    const premi = (n, forza) => { tasti.premi(n); voce.premi(n, forza); }, lascia = n => { tasti.lascia(n); voce.lascia(n); };
    modello.updateMatrixWorld(true);
    const centro = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), pezzo = {}; modello.traverse(o => { const m = /^tasto_(\d\d)/.exec(o.name); if (m) pezzo[+m[1]] ??= o; });
    const pannello = centro(modello.getObjectByName('frontale')), davanti = corde.map(c => { const b = new THREE.Box3().setFromObject(pezzo[c.nota]); return b.getCenter(new THREE.Vector3()).setY(b.max.y).setZ(b.max.z - .03); });

    // lo spartito nel prato e il brano che il pianoforte suona da solo
    const altezza = creaSuperficie(['sgabello_cuscino', 'sgabello_bottoni'].map(n => modello.getObjectByName(n))), foglio = creaFoglio({ renderer, cam, brani: BRANI.filter(b => b.prato), poco, altezza, folata: prato.folata, cambiato: () => scrivi() }); foglio.pronto.catch(e => console.warn('spartito:', e)); prato.insieme.add(foglio.insieme);
    const esecutore = creaEsecutore({ audio, tasti, voce, pedali, volta: n => { if (scelto) spartiti.volta(scelto, n); else foglio.volta(n); voce.carta(); }, finito: () => { if (scelto) finito(); else posaFoglio(); } });
    // le melodie nascoste: chi suona le prime note di un brano riceve una dedica
    const orecchio = creaOrecchio(), biglietto = creaBiglietto({ renderer, cam, poco, arrivato: d => { voce.carta(); $('dedica').textContent = d.testo ?? d.descrizione ?? ''; }, andato: () => { voce.carta(); $('dedica').textContent = ''; } }); mondo.add(biglietto.insieme);
    function ascolta(n) { if (esecutore.suona || biglietto.attivo) { orecchio.dimentica(); return; } const d = orecchio.sente(n, performance.now() / 1000); if (d) biglietto.porta(d); }
    const scrivi = () => { $('foglio').textContent = `${foglio.inMano ? 'Lascia andare' : 'Raccogli e ascolta'} lo spartito: ${foglio.brano.titolo}, ${foglio.brano.autore}`; };
    function raccogli() { const b = foglio.brano; if (!foglio.raccogli(() => esecutore.parti(b))) return; biglietto.via(); esecutore.prepara(b); voce.carta(); scrivi(); }
    function posaFoglio() { if (!foglio.inMano) return; esecutore.ferma(); foglio.lascia(); voce.carta(); scrivi(); }
    $('foglio').onclick = () => foglio.inMano ? posaFoglio() : raccogli(); foglio.pronto.then(scrivi, () => $('foglio').remove());

    // i quattro oggetti, uno per ogni paese: ognuno porta al suo. Si vedono solo nei Mondi. La conchiglia, che aspetta Pescara, risponde soltanto al tocco
    const suono = o => { if (o.leggera || o.id === 'torino') voce.carta(); else voce.posa(); }, cose = creaOggetti({ modello, cam, poco, posato: o => suono(o) }), cosaDi = i => cose.di(MONDO[i].cosa); mondo.add(cose.insieme);
    const sfiora = o => { cose.muovi(o); suono(o); };

    // la notte dei Pensieri
    const notte = creaNotte({ cam, telefono, pensieri, poco }); mondo.add(notte.insieme); notte.disponi(innerWidth / innerHeight); addEventListener('resize', () => notte.disponi(innerWidth / innerHeight)); lume.position.set(corde[PENSIERI].x + .03, 1.02, .02);

    // ------------------------------------------------ gli altri luoghi, la sala da concerto e i paesi: si preparano a parte, e si costruiscono attorno al pianoforte passando dal bianco (vedi limbo.js)
    const posti = { limbo: { insieme: new THREE.Group(), nasce() {} } };                                                           // i luoghi gia' pronti
    const leggio = preparaLeggio(modello), cantiere = creaCantiere({ renderer, cam, modello, gruppi, metronomo, leggio, lavori, sole: sole.position, poco, telefono, respiro, compila: cose => pellicola.prepara(cose, mondo) }), bianchi = riflessiBianchi(renderer).texture, mescola = creaMiscela(renderer), neutra = new THREE.Color(0xfff6ec), verso = new THREE.Vector3();
    const luna = new THREE.Color(LUNA), stellato = (() => { const u = prato.uniformi; u.notte.value = 1; const t = prato.riflessi(); u.notte.value = 0; return t; })();
    const giorno = { env: mondo.environment, quanto: mondo.environmentIntensity, colore: sole.color.clone(), forza: sole.intensity, posto: sole.position.clone() };
    let sala = null, spartiti = null, arriva3d = null, indietreggia = 0, luogo = 'prato', voglio = 'prato', passa = 0, passo3d = tempi(0), gia = new Set(), scelto = null, toccato = null, attesaBrano = 0, apreLeggio = 0, svelato = false, svelo = 0, scoperto = false;       // svelato: in sala il pianoforte e' aperto sui martelletti (svelo: a che punto e'); voglio: dove si sta andando; gia: i luoghi gia' visti costruirsi, che fanno piu' in fretta; passa: a che punto e' il passaggio, 0 prato, durata(luogo) arrivati; scelto: lo spartito sul leggio
    mondo.add(cantiere.insieme); addEventListener('resize', cantiere.misura); let opera = 0, trascinaConfine = null, lente = null;     /* lente: il dito che guarda attraverso il legno */                                 // opera: da 0, il pianoforte finito, a 1, In cantiere
    let sera = 0, stella = null, letto = null;                                   // sera: da 0, giorno, a 1, notte; stella: quella sfiorata; letto: il pensiero aperto
    const inSala = () => luogo === 'sala', inPaese = () => altrove() && !inSala() && luogo !== 'limbo', altrove = () => luogo !== 'prato', diNotte = () => stanza === PENSIERI, alCantiere = () => stanza === CANTIERE, libera = () => stanza < 0 || altrove() || diNotte() || alCantiere(), neiMondi = () => voglio !== 'prato' && voglio !== 'sala';                      // libera: qui si suona e si gira attorno al pianoforte
    let ascoltati = []; try { ascoltati = JSON.parse(localStorage.getItem('ascoltati')) ?? []; } catch { /* la sala non ricorda */ }
    const ricorda = () => sala.ricorda(ascoltati.map(id => BRANI.findIndex(b => b.id === id)).filter(i => i >= 0), BRANI.every(b => ascoltati.includes(b.id)));
    const preparaSala = () => arriva3d ??= (async () => {
      const [{ creaSala, LUCE }, { creaSpartiti }] = await Promise.all([import('./sala.js'), import('./spartiti.js')]); await respiro();
      const s = creaSala({ renderer, telefono, dritto: innerWidth < innerHeight, rumore: prato.uniformi.rumore, pixel: prato.uniformi.pixel, bianco: prato.uniformi.bianco }); await respiro(); spartiti = creaSpartiti({ renderer, cam, brani: BRANI, poco, altezza }); s.insieme.add(spartiti.insieme); s.env = s.riflessi(); await respiro();
      mondo.add(s.insieme); s.insieme.visible = true; const prima = pellicola.prepara([s.insieme], mondo); s.insieme.visible = false; await Promise.all([prima, spartiti.pronto.catch(e => console.warn('spartiti:', e))]); s.luce = { ...LUCE, colore: new THREE.Color(LUCE.colore) }; sala = posti.sala = s; ricorda(); elenco();
    })();
    const arrivano = {}, prepara = l => l === 'limbo' ? Promise.resolve() : l === 'sala' ? preparaSala() : arrivano[l] ??= (async () => {
      const { creaPaese } = await import('./paesi.js'), b = await creaPaese(l, { renderer, telefono, rumore: prato.uniformi.rumore, bianco: prato.uniformi.bianco }); await respiro(); b.env = b.riflessi(); await respiro();
      mondo.add(b.insieme); b.insieme.visible = true; const prima = pellicola.prepara([b.insieme], mondo); b.insieme.visible = false; await prima; b.disponi(cam.aspect); posti[l] = b;
    })();
    addEventListener('resize', () => { for (const l in posti) posti[l].disponi?.(innerWidth / innerHeight); });
    function trasloca(dove) {                                                     // cambia il luogo attorno al pianoforte: quando attorno e' tutto bianco, e non si nota
      if (luogo === dove) return; const era = luogo; luogo = dove; prato.insieme.visible = dove === 'prato' || dove === 'limbo'; for (const m of prato.erba) m.visible = dove === 'prato'; for (const [l, q] of Object.entries(posti)) q.insieme.visible = l === dove;
      if (era === 'sala') { zitta(true); leggio.posa(0); apreLeggio = 0; svelato = false; svelo = 0; spartiti.solleva(0); } audio.sala(inSala()); renderer.shadowMap.needsUpdate = true; pagina.dataset.luogo = qui(); nitido();
    }
    // porta il passaggio all'istante p: il prato, la luce, i pezzi del pianoforte, il luogo
    function porta(p) {
      const era = passa, eraPiano = passo3d.pianoforte; passa = p; const s = passo3d = tempi(p), u = prato.uniformi, l = altrove() ? luogo : p > SCAMBIO ? voglio : null, q = posti[l]; if (p > SCAMBIO !== altrove()) trasloca(p > SCAMBIO ? voglio : 'prato');
      u.velato.value = s.cielo; u.raggio.value = s.raggio;
      if (s.pianoforte !== null) { pezzi.posa(s.pianoforte, true); if (eraPiano !== null && era !== p) voce.apri(eraPiano, s.pianoforte, 2.4); } else if (eraPiano !== null) pezzi.posa(t);
      sole.color.copy(giorno.colore).lerp(neutra, s.bianco); sole.intensity = giorno.forza; sole.position.copy(giorno.posto);
      mondo.environment = mescola(giorno.env, bianchi, s.bianco); mondo.environmentIntensity = giorno.quanto + (1 - giorno.quanto) * s.bianco;
      const foto = l && l !== 'sala' && l !== 'limbo'; indietreggia = foto ? dolce(stringi(0, 1, (p - 2.9) / 3.4)) : 0; lacca.usa(foto ? q?.u : null, s.sala);      // nei paesi la camera arretra piano, mentre il luogo si costruisce
      if (q) { q.nasce(s); const buio = l === 'sala';
        if (s.sala > 0) { sole.color.lerp(q.luce.colore, s.sala); sole.intensity = giorno.forza * (1 - s.sala) + q.luce.forza * (buio ? s.fari : s.sala); sole.position.normalize().lerp(verso.copy(q.luce.verso), s.sala).normalize().multiplyScalar(6); mondo.environment = mescola(bianchi, q.env, s.sala); mondo.environmentIntensity = buio ? 1 - s.sala * (.35 - .35 * s.fari) : 1; } }
      if (l === 'sala' && sala) {
        spartiti.svela(Math.min(1, Math.max(0, (p - INGRESSO) / .5))); if (era < INGRESSO && p >= INGRESSO && p < TUTTO) spartiti.arrivano();
        FARI.forEach((q, i) => { if (era < q && p >= q) voce.faro(i, true, p - era > .2 ? i * .2 : 0); else if (!i && era >= q && p < q) voce.faro(0, false); }); }
      if (s.pianoforte !== eraPiano || s.sala > 0) renderer.shadowMap.needsUpdate = true; if (p > 1.7 && p < 5.8) pagina.dataset.limbo = ''; else delete pagina.dataset.limbo;
    }
    // la sera che scende: lo stesso prato, la stessa luce che si fa fredda, e i riflessi del cielo stellato nel nero lucido
    function annotta(k) {
      sera = k; const n = dolce(stringi(0, 1, k / .92)); prato.uniformi.notte.value = n; sole.color.copy(giorno.colore).lerp(luna, dolce(stringi(0, 1, k * 1.6))); sole.intensity = giorno.forza * (1 - n) ** 1.6 + 1.15 * n;
      mondo.environment = mescola(giorno.env, stellato, n); mondo.environmentIntensity = giorno.quanto + 2.1 * n; lume.intensity = .34 * n;
    }
    // In cantiere: il pannello si richiude, il confine arriva da destra e lascia il disegno, sul leggio scendono i foglietti
    // la tavoletta sta sempre nello stesso punto dello schermo, contato dall'inquadratura di partenza: anche se intanto si e' girato attorno
    function posaTavola() { const era = { ...vista }; Object.assign(vista, { zoom: 0, giro: 0, alza: 0, lato: 0 }); inquadratura(); cantiere.sistema(); Object.assign(vista, era); inquadratura(); }
    addEventListener('resize', () => { if (opera) posaTavola(); });
    function costruisci(k) {
      if (!opera && k) posaTavola();
      const era = opera; opera = k; const aperto = q => 1 - stringi(0, 1, q * TEMPO / 1.5), a = aperto(era), b = aperto(k); cantiere.posa(k); if (a !== b) { if (b === 1) pezzi.posa(t); else pezzi.posa(b && .95 + 1.85 * b, true); if (Math.abs(a - b) < .5) voce.apri(.95 + 1.85 * a, .95 + 1.85 * b, 1.25); } renderer.shadowMap.needsUpdate = true;
    }
    function apriLavoro(f) { if (cantiere.letto === f) return; cantiere.leggi(f); voce.carta(); quiete = 0; stanze[CANTIERE].querySelectorAll('article').forEach((a, i) => a.classList.toggle('letto', f?.i === i)); $('lavoro').textContent = f ? [f.lavoro.titolo, ...f.lavoro.testo].join('. ') : ''; mostra(); }
    if (lavori.length) { const l = crea('ul'); l.id = 'lavori'; l.append(...cantiere.fogli.map(f => { const v = crea('li'), b = crea('button', `Leggi ${f.lavoro.titolo}`); b.onclick = () => { if (fermo()) apriLavoro(cantiere.letto === f ? null : f); }; v.append(b); return v; })); $('t-cantiere').after(l); }
    // un pensiero si apre: la sua stella resta accesa, le altre si abbassano, e il testo compare nel cielo
    const NOTE = [64, 66, 69, 71, 73, 76, 78];
    function leggi(p) {
      if (letto === p) return; const s = stanze[PENSIERI]; if (!p) { if (!letto) return; letto = null; s.classList.remove('aperta'); mostra(); return; }
      letto = p; stella = null; articoli.forEach((a, i) => a.classList.toggle('letto', i === p.i)); s.classList.add('aperta'); s.scrollTop = 0; voce.pizzica(NOTE[p.i % NOTE.length]); quiete = 0; mostra(); if (tastiera) articoli[p.i].focus({ preventScroll: true });
    }
    if (pensieri.length) { const l = crea('ul'); l.id = 'stelle'; l.append(...notte.punti.map(p => { const v = crea('li'), b = crea('button', `Leggi ${p.pensiero.titolo}`); b.onclick = () => leggi(p); v.append(b); return v; })); $('t-pensieri').after(l); }
    const stellaSotto = (e, tocco) => diNotte() && fermo() && !tastoSotto(e) && !tocca(e) ? notte.sotto(e.clientX, e.clientY, tocco || e.pointerType !== 'mouse' ? 34 : 22) : null;
    // gli spartiti sul palco
    const righe = new Map();
    function elenco() { const l = $('brani'); l.replaceChildren(...BRANI.map((b, i) => { const v = document.createElement('li'), p = document.createElement('button'); p.onclick = () => { const f = spartiti.fogli[i]; if (!f || !inSala() || !fermo()) return; if (scelto === f) zitta(); else scegli(f); }; v.append(p); righe.set(b.id, p); return v; })); descrivi(); }
    function descrivi() { for (const b of BRANI) { const p = righe.get(b.id); if (p) p.textContent = `${scelto?.brano === b ? 'Smetti di ascoltare' : 'Ascolta'} ${b.titolo}, ${b.autore}${ascoltati.includes(b.id) ? ' (gia\u0300 ascoltato)' : ''}`; } }
    function svela() { svelato = !svelato; scoperto = true; quiete = 0; }        // in sala, il sotto: si apre il pianoforte e si vedono i martelletti che lavorano
    function scegli(f) { zitta(); svelato = false; scelto = f; toccato = null; esecutore.prepara(f.brano); voce.carta(); spartiti.scegli(f, () => { voce.carta(); attesaBrano = 1.5; }); descrivi(); }
    function zitta(subito) { attesaBrano = 0; if (!scelto) return; const f = scelto; scelto = null; svelato = false; esecutore.ferma(); spartiti.posa(f); if (!subito) voce.carta(); descrivi(); }
    function finito() { const { id } = scelto.brano; if (!ascoltati.includes(id)) { ascoltati.push(id); try { localStorage.setItem('ascoltati', JSON.stringify(ascoltati)); } catch { /* vale per questa visita */ } } ricorda(); zitta(); }
    function toccaSpartito(f, e) {                                              // sul palco: col dito il primo tocco mostra il titolo, il secondo lo sceglie
      if (f === scelto) { if (f.stato === 'davanti') spartiti.riponi(f); else spartiti.leggi(f); voce.carta(); return; }
      if (e.pointerType !== 'mouse' && toccato !== f) { toccato = f; return; } scegli(f);
    }

    // ------------------------------------------------ dove siamo
    let t = 0, meta = 0, stanza = -1;                                          // t: secondi dell'apertura; stanza: quale corda, -1 nessuna
    let luce = 1, puntata = -1, ora = 0, quiete = 0, trovate = false;         // quiete: da quanto non succede niente; trovate: ha gia' scoperto che i tasti portano da qualche parte
    const vista = { giro: 0, alza: 0, zoom: 0, lato: 0 }, voluta = { ...vista }, daVicino = () => voluta.zoom > .45;            // dove l'utente ha portato la camera, e dove la sta portando. Da vicino si suona e basta
    let tastiera = false, tornando = false, ritorno = null;                                       // chi usa la tastiera riparte da dove era entrato
    let partito = -9, liberi = 0;                                               // partito: quando e' cominciato l'ultimo passaggio; liberi: da quanto si vedono i nomi
    const forza = [1, 1, 1, 1], colpita = [null, null, null, null];
    const qui = () => stanza === SALA ? 'sala' : diNotte() ? 'notte' : alCantiere() ? 'cantiere' : stanza === MONDI || MONDO[stanza] ? 'mondo' : meta ? 'aperto' : 'lontano', fermo = () => t === meta && (voglio === 'prato' ? passa < .35 && (diNotte() ? sera > .95 : sera < .12) && opera === +alCantiere() : luogo === voglio && passa > durata(voglio) - .5), nome = h => h || '#inizio';
    function vai(dove) { if (nome(location.hash) === dove) return; history.pushState({ da: nome(location.hash) }, '', dove); arriva(); }
    let avvicinato = false; const allontana = () => { avvicinato = false; Object.assign(voluta, { giro: 0, alza: 0, zoom: 0, lato: 0 }); }, daTasti = () => (colDito || avvicinato) && daVicino();      // avvicinato: davanti ai tasti lo ha portato un tocco, anche su un computer con lo schermo tattile
    function indietro() { if (letto) { leggi(null); return; } if (cantiere.letto) { apriLavoro(null); return; } if (daTasti()) { allontana(); return; } if (tornando) return;                                                      // se si arriva da li', e' lo stesso "indietro" del browser: la cronologia non si allunga
      const dove = MONDO[stanza] ? '#mondi' : stanza >= 0 ? '#aperto' : '#inizio'; if (history.state?.da === dove) { tornando = true; history.back(); } else { history.replaceState(null, '', dove); arriva(); }
    }
    function arriva(subito = poco.matches) {
      leggi(null); apriLavoro(null); trascinaConfine = null; stella = null; const prima = stanza, eraMeta = meta; stanza = voci.findIndex(a => a.hash === location.hash); meta = stanza >= 0 || location.hash === '#aperto' ? DURATA : 0; puntata = -1; quiete = 0; partito = ora; allontana(); pedali.alza();      // ogni luogo riparte dalla sua inquadratura
      if (stanza >= 0 && t < DURATA) subito = true;                             // arrivo diretto in una stanza: niente attesa
      voglio = stanza === SALA ? 'sala' : stanza === MONDI ? 'limbo' : MONDO[stanza]?.id ?? 'prato'; if (voglio !== 'prato') prepara(voglio).catch(e => { console.error(e); semplice(); }); if (alCantiere()) cantiere.prepara().catch(e => { console.error(e); semplice(); });
      if (subito) { t = meta; annotta(0); if (opera) costruisci(0); if (voglio === 'prato') { porta(0); pezzi.posa(t); } else if (posti[voglio]) { if (altrove() && luogo !== voglio) porta(0); porta(durata(voglio)); } if (diNotte()) annotta(1); if (alCantiere() && cantiere.pronto) costruisci(1); Object.assign(vista, voluta); }
      if (stanza >= 0) { trovate = true; colpita[stanza] = ora; posaFoglio(); biglietto.via(); orecchio.dimentica(); }
      for (const s of new Set(stanze)) s.inert = s !== stanze[stanza];
      pagina.dataset.luogo = qui(); document.title = stanza >= 0 ? `${voci[stanza].textContent}, Giulio` : 'Giulio';
      if (stanza >= 0) { ritorno = null; if (stanza !== prima) stanze[stanza].querySelector('h2').focus({ preventScroll: true }); }
      else if (!meta) ritorno = eraMeta ? $('invito') : null;
      else ritorno = prima >= 0 ? voci[MONDO[prima] ? MONDI : prima] : eraMeta ? null : voci[0];
      mostra();
    }
    function mostra() {
      $('invito').hidden = !!meta || !fermo(); $('invito').ariaLabel = 'Apri il pianoforte'; $('salta').hidden = fermo(); ritrova();
      voci.forEach((a, i) => { a.style.visibility = meta && fermo() && (MONDO[i] ? neiMondi() : stanza < 0) ? 'visible' : 'hidden'; });                                     // raggiungibili con Tab, ma trasparenti finche' non li si scopre
      if (!fermo() || !ritorno) return; const f = document.activeElement;
      if (tastiera && (!f || f === document.body || f === $('indietro') || f.closest('[inert]') || f.hidden)) ritorno.focus({ preventScroll: true }); ritorno = null;
    }

    const ritrova = () => { const via = !fermo() || !meta && !daTasti(); if ($('indietro').hidden !== via) $('indietro').hidden = via; };

    // ------------------------------------------------ clic e tocchi
    const raggio = new THREE.Raycaster(), dita = new Map(); let sopra = null, ultimo = null; raggio.layers.enable(NASCOSTO); let giu = null;
    let colpi = [];                                                             // i punti attraversati dall'ultima tocca(), dal piu' vicino
    function tocca(e) {                                                        // il pezzo visibile sotto il dito
      raggio.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
      colpi = raggio.intersectObject(modello, true).filter(h => { for (let p = h.object; p; p = p.parent) if (!p.visible) return false; return true; }); let o = colpi[0]?.object;
      while (o && !nodi.has(o) && o.parent) o = o.parent; return o;
    }
    // passando sopra i tasti basta la loro scatola: molto piu' svelto che cercare tra tutti i pezzi. Solo la parte davanti, quella che si vede
    const scatole = []; for (const [n, o] of Object.entries(pezzo)) { const b = new THREE.Box3().setFromObject(o); b.min.z = Math.max(b.min.z, davanti[0].z + .03 - .15); scatole.push([+n, b]); }
    const incontro = new THREE.Vector3(), mira = new THREE.Vector2();
    function tastoSotto(e) {
      raggio.setFromCamera(mira.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); let n = 0, meno = Infinity;
      for (const [k, b] of scatole) if (raggio.ray.intersectBox(b, incontro)) { const d = incontro.distanceToSquared(raggio.ray.origin); if (d < meno) { meno = d; n = k; } }
      return n;
    }
    function pedaleSotto(e) { raggio.setFromCamera(mira.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const p = pedali.sotto(raggio); return p && !/^sgabello/.test(tocca(e)?.name ?? '') ? p : null; }      // lo sgabello puo' coprirli
    const quale = o => { const m = /^tasto_(\d\d)/.exec(o?.name ?? ''); return m ? +m[1] : 0; };
    const punto = new THREE.Vector3(), schermo = v => { punto.copy(v).project(cam); return [(punto.x + 1) / 2 * innerWidth, (1 - punto.y) / 2 * innerHeight]; };
    const parte = corde.map(c => [c.cima, new THREE.Vector3().lerpVectors(c.fondo, c.cima, Math.max(0, (.84 - c.fondo.y) / (c.cima.y - c.fondo.y)))]);   // la parte di corda che si vede
    function corda(e) {                                                        // la corda più vicina, con un margine largo quanto un dito
      let scelta = -1, meno = e.pointerType === 'mouse' ? 14 : 30;
      parte.forEach((p, i) => { const [a, b] = p.map(schermo), u = [b[0] - a[0], b[1] - a[1]], k = Math.min(1, Math.max(0, ((e.clientX - a[0]) * u[0] + (e.clientY - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2)));
        const d = Math.hypot(e.clientX - a[0] - u[0] * k, e.clientY - a[1] - u[1] * k); if (d < meno) { meno = d; scelta = i; } });
      return scelta;
    }
    const paese = e => { const o = cose.sotto(e); return o ? PAESI.find(i => MONDO[i].cosa === o.id && i !== stanza) ?? -1 : -1; };
    const zona = (n, e) => !meta || inSala() || diNotte() || alCantiere() || daVicino() ? -1 : n ? altrove() || e.pointerType === 'touch' ? -1 : corde.findIndex(c => Math.abs(c.nota - n) <= ZONA) : cose.sotto(e) ? paese(e) : altrove() ? -1 : corda(e);                    // che stanza c'e' qui sotto, -1 nessuna
    function indica(i) { if (i === puntata) return; puntata = i; if (i >= 0) { colpita[i] = ora; trovate = true; } }
    const suona = (id, n) => { if (dita.get(id) === n) return; molla(id); dita.set(id, n); premi(n); if (stanza < 0) ascolta(n); };
    const molla = id => { const n = dita.get(id); dita.delete(id); if (n && ![...dita.values()].includes(n)) lascia(n); };      // un tasto torna su quando non lo tiene piu' nessun dito
    // un polpastrello e' piu' largo di un tasto, e appoggiandosi si sposta: col dito la zona di ogni tasto e' piu' piccola di quella che si vede
    const bianco = () => { const [a] = schermo(punto.set(vista.lato - .0118, .75, davanti[0].z)), [b] = schermo(punto.set(vista.lato + .0118, .75, davanti[0].z)); return Math.abs(b - a); }, accanto = (e, dx) => tastoSotto({ clientX: e.clientX + dx, clientY: e.clientY });      // bianco: quanto e' largo un tasto bianco sullo schermo
    function scivola(e, tenuto) {                                              // si passa al tasto vicino solo quando il dito ci sta ben dentro; con piu' dita giu' serve ancora di piu'
      const n = tastoSotto(e); if (e.pointerType !== 'touch' || !n || n === tenuto) return n; const m = bianco() * (dita.size > 1 ? .24 : .17); return accanto(e, -m) === n && accanto(e, m) === n ? n : tenuto;
    }
    function appoggia(e) {                                                     // due dita vicine cadono spesso sullo stesso tasto: il secondo dito prende quello accanto, dalla sua parte
      const n = tastoSotto(e); if (e.pointerType !== 'touch' || !n) return n; const gia = [...dita].find(([, k]) => k === n), altro = gia && tocchi.get(gia[0]); if (!altro) return n;
      const lato = Math.sign(e.clientX - altro.x), passo = bianco() * .15; for (let i = 1; lato && i < 8; i++) { const k = accanto(e, lato * i * passo); if (k && k !== n) return [...dita.values()].includes(k) ? n : k; } return n;
    }
    const metronomoSotto = e => /^metronomo/.test(tocca(e)?.name ?? '');
    const tela = renderer.domElement;
    // ------------------------------------------------ girare attorno e avvicinarsi: si trascina tutto cio' che non e' un tasto; rotella o due dita per lo zoom
    const libere = new Map(), stringi = (a, b, x) => Math.min(b, Math.max(a, x)); let trascina = false; const diLato = x => stringi(-latoMassimo(cam.aspect), latoMassimo(cam.aspect), x);
    function gira(dx, dy) {
      const vicino = voluta.zoom ** 2, metri = 2 * Math.tan(CAMPO * Math.PI / 360) * .9 / innerHeight; quiete = 0;                          // da vicino, piu' che girare, si scorre lungo la tastiera
      const M = inPaese() ? LIMITI_MONDO : { ...LIMITI, sinistra: -LIMITI.giro, destra: LIMITI.giro }; voluta.giro = stringi(M.sinistra, M.destra, voluta.giro - dx / innerHeight * 1.15 * (1 - .75 * vicino)); voluta.lato = diLato(voluta.lato - dx * metri * vicino);
      voluta.alza = stringi(M.giu, M.su, voluta.alza + dy / innerHeight * .8);
    }
    function ingrandisci(quanto, x, y) {                                       // verso il punto indicato, se e' sulla tastiera
      if (!libera() || !fermo()) return; quiete = 0; const prima = voluta.zoom; voluta.zoom = stringi(0, 1, prima + quanto); if (voluta.zoom === prima) return;
      if (quanto > 0) { raggio.setFromCamera(mira.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); const { origin: o, direction: d } = raggio.ray, k = (davanti[0].z - o.z) / d.z; if (k > 0) voluta.lato = diLato(voluta.lato + (diLato(o.x + d.x * k) - voluta.lato) * Math.min(1, quanto * 2.5)); }
      else { const k = prima ? voluta.zoom / prima : 0; voluta.lato *= k; }
      indica(-1);
    }
    tela.addEventListener('wheel', e => { e.preventDefault(); ingrandisci(-stringi(-120, 120, e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 4 : 1)) * .0014, e.clientX, e.clientY); }, { passive: false });
    function sposta(e) {                                                       // true se il dito sta muovendo la camera e non suonando
      const p = libere.get(e.pointerId); if (!p) return false; const altra = [...libere].find(([id]) => id !== e.pointerId)?.[1], dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (!trascina && !altra && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 5 : 9)) return true;
      if (!trascina) { trascina = true; giu = null; indica(-1); }
      if (altra) { const era = Math.hypot(p.x - altra.x, p.y - altra.y), ora = Math.hypot(e.clientX - altra.x, e.clientY - altra.y); ingrandisci(Math.log(Math.max(20, ora) / Math.max(20, era)) * .55, (e.clientX + altra.x) / 2, (e.clientY + altra.y) / 2); gira(dx / 2, dy / 2); } else gira(dx, dy);
      p.x = e.clientX; p.y = e.clientY; return true;
    }
    // due dita che si allontanano o si avvicinano ingrandiscono sempre, anche se sono finite sui tasti; se restano ferme e' un accordo
    const tocchi = new Map();
    function pizzico(e) {
      const p = tocchi.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (tocchi.size !== 2 || !dita.size || !libera() || !fermo() || trascinaConfine !== null || lente !== null) return;
      const [[i, a], [j, b]] = tocchi, suonano = dita.has(i) && dita.has(j) && daVicino(), mosso = q => Math.hypot(q.x - q.x0, q.y - q.y0); if (piedi.has(i) || piedi.has(j) || Math.min(mosso(a), mosso(b)) < (suonano ? 22 : 8) || Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x0 - b.x0, a.y0 - b.y0)) < (suonano ? 64 : 24)) return;      // davanti alla tastiera due dita stanno suonando: lo zoom vuole un gesto largo
      for (const [id, q] of tocchi) { molla(id); libere.set(id, { x: q.x, y: q.y }); } trascina = true; giu = null; indica(-1);
    }
    const cartaSotto = e => inSala() ? (scelto?.stato === 'davanti' || !tastoSotto(e)) && spartiti.sotto(e) : stanza < 0 && (foglio.inMano || !tastoSotto(e)) && foglio.sotto(e);      // un foglio sotto il dito: nel prato vero o falso, in sala quale
    // un secondo dito mentre il primo tiene il confine, l'alone o un foglietto: si vuole ingrandire, e tutte e due le dita passano allo zoom. Davanti alla tastiera, invece, puo' suonare
    function cedi(e) {
      const id = trascinaConfine ?? lente ?? (giu?.lavoro ? giu.id : null), p = tocchi.get(id); if (!p || id === e.pointerId || daVicino() && tastoSotto(e)) return;
      if (trascinaConfine !== null) { trascinaConfine = null; cantiere.molla(); } lente = null; cantiere.guarda(null); trascina = true; libere.set(id, { x: p.x, y: p.y });
    }
    tela.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') { tocchi.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); if (tocchi.size === 2) for (const q of tocchi.values()) { q.x0 = q.x; q.y0 = q.y; } cedi(e); }
      giu = null; quiete = 0; if (e.button) return; if (!fermo()) { if (ora - partito > SALTO) { salta(); saltato = true; } return; }
      if (biglietto.sotto(e)) { biglietto.via(); return; }
      if (alCantiere() && cantiere.letto) { apriLavoro(null); return; }          // un tocco qualsiasi, e il foglietto torna sul leggio
      const carta = !dita.size && !libere.size && cartaSotto(e), lavoro = alCantiere() && !dita.size && !libere.size && !tastoSotto(e) ? cantiere.sotto(e) : null; if (lavoro) { giu = { lavoro, id: e.pointerId, x: e.clientX, y: e.clientY, n: 0, i: -1 }; return; }
      const n = carta ? 0 : appoggia(e) || quale(tocca(e)), i = carta ? -1 : zona(n, e), cosa = !n && !carta && libera() ? cose.sotto(e) : null; giu = { carta, stella: !n && !carta ? stellaSotto(e) : null, id: e.pointerId, x: e.clientX, y: e.clientY, n, i, gia: i >= 0 && i === puntata };
      const pedale = !n && !carta && !cosa && !libere.size && libera() && pedaleSotto(e); if (pedale) { giu = null; indica(-1); piedi.set(e.pointerId, pedale); pedali.premi(pedale); tela.setPointerCapture(e.pointerId); return; }
      if (!n && alCantiere() && !dita.size && !libere.size && !metronomoSotto(e) && cantiere.presa(e, e.pointerType === 'mouse' ? 12 : 26)) { trascinaConfine = e.pointerId; cantiere.prendi(e); giu = null; cantiere.sopra = null; tela.setPointerCapture(e.pointerId); return; }
      if (!n && alCantiere() && !dita.size && !libere.size && cantiere.schizzo.sotto(e, cam) && !tocca(e)) giu = { schizzo: true, id: e.pointerId, x: e.clientX, y: e.clientY, n: 0, i: -1 };      // un tocco sulla tavoletta; trascinando, invece, si gira attorno come sul prato
      if (!n && alCantiere() && e.pointerType !== 'mouse' && !dita.size && !libere.size && !metronomoSotto(e) && colpi.some(h => h.point.x < cantiere.confine)) { lente = e.pointerId; cantiere.guarda(e); giu = null; tela.setPointerCapture(e.pointerId); return; }      // il dito tenuto sul legno finito ci guarda attraverso; per girare attorno si trascina il prato o il disegno
      if (n) { suona(e.pointerId, n); tela.setPointerCapture(e.pointerId); }
      else if (libera() && !dita.size) { if (!libere.size) trascina = false; libere.set(e.pointerId, { x: e.clientX, y: e.clientY }); tela.setPointerCapture(e.pointerId); if (libere.size > 1) { giu = null; indica(-1); return; } }
      if (cosa) sfiora(cosa); else if (!n && !carta) if (i >= 0) voce.pizzica(corde[i].nota);                         // il legno, toccato, non fa rumore
      indica(i);                                                               // col dito, dove il nome non e' in vista, il primo tocco lo mostra e il secondo entra
    });
    const scia = new Map();                                                     // l'ultimo punto di ogni dito, per sapere quanto va svelto: passando accanto al foglio in volo lo spinge
    tela.addEventListener('pointermove', e => { pizzico(e); if (trascinaConfine === e.pointerId) { cantiere.trascina(e); quiete = 0; if (e.pointerType === 'mouse') ultimo = e; return; } if (lente === e.pointerId) { cantiere.guarda(e); quiete = 0; return; }
      const p = scia.get(e.pointerId), dt = p ? (e.timeStamp - p.quando) / 1000 : 0; if (!p || dt > .12) scia.set(e.pointerId, { x: e.clientX, y: e.clientY, quando: e.timeStamp }); else if (dt > .006) { if (!inSala() && stanza < 0) foglio.soffia(e.clientX, e.clientY, (e.clientX - p.x) / dt, (e.clientY - p.y) / dt); scia.set(e.pointerId, { x: e.clientX, y: e.clientY, quando: e.timeStamp }); }
      if (dita.has(e.pointerId)) { for (const p of e.getCoalescedEvents?.() ?? [e]) { const n = scivola(p, dita.get(e.pointerId)); if (n) { suona(e.pointerId, n); if (n !== giu?.n) { giu = null; indica(zona(n, e)); } } } return; }
      if (sposta(e)) { if (e.pointerType === 'mouse') ultimo = e; return; }
      if (e.pointerType === 'mouse') { ultimo = e; if (!e.buttons) sopra = e; }                   // si guarda una volta sola per fotogramma, in passo()
    });
    let sulFoglio = false;
    function guarda() { const e = sopra; sopra = null; if (!e) return; if (!fermo()) { cursore.su(false); return; } if (biglietto.sotto(e)) { sulFoglio = false; indica(-1); cursore.su(true); return; } const carta = cartaSotto(e); if (inSala()) spartiti.sopra = carta || null; sulFoglio = !!carta; if (alCantiere()) { const f = tastoSotto(e) ? null : cantiere.sotto(e); cantiere.sopra = f; const c = !f && !cantiere.letto && cantiere.presa(e, 12), m = !f && !c && metronomoSotto(e); cantiere.guarda(e); if (f || cantiere.letto || c || m || !colpi.length && cantiere.schizzo.sotto(e, cam)) { indica(-1); cursore.su(true); return; } } stella = stellaSotto(e); if (stella) { indica(-1); cursore.su(true); return; } if (carta) { indica(-1); cursore.su(true); return; } const n = tastoSotto(e), i = zona(n, e); indica(i); cursore.su(!!(n || i >= 0 || cose.sotto(e) || pedaleSotto(e) || ((!meta || inSala()) && !daVicino() && tocca(e)))); }
    tela.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { sopra = ultimo = stella = cantiere.sopra = null; cantiere.guarda(null); sulFoglio = false; if (spartiti) spartiti.sopra = null; indica(-1); cursore.su(false); } });
    for (const fine of ['pointerup', 'pointercancel', 'lostpointercapture']) tela.addEventListener(fine, e => { if (trascinaConfine === e.pointerId) { trascinaConfine = null; cantiere.molla(); $('confine').value = Math.round((cantiere.scelto + .8) / .8 * 50); } if (lente === e.pointerId) { lente = null; cantiere.guarda(null); } scia.delete(e.pointerId); tocchi.delete(e.pointerId); libere.delete(e.pointerId); if (piedi.has(e.pointerId)) { pedali.lascia(piedi.get(e.pointerId)); piedi.delete(e.pointerId); } molla(e.pointerId); });
    tela.addEventListener('pointerup', e => {
      const g = giu; giu = null; if (!g || g.id !== e.pointerId || !fermo() || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) return;
      if (g.lavoro) { apriLavoro(g.lavoro); return; }
      if (g.schizzo) { cantiere.schizzo.tocca(); return; }
      if (g.n && e.pointerType === 'touch' && !daVicino() && libera() && scelto?.stato !== 'davanti') { ingrandisci(1, e.clientX, e.clientY); avvicinato = true; return; }      // da qui un tasto e' largo quattro punti: il primo tocco porta davanti alla tastiera
      if (inSala()) {
        if (g.carta) { toccaSpartito(g.carta, e); return; } toccato = null; if (scelto?.stato === 'davanti') { spartiti.riponi(scelto); return; } if (g.n || daVicino()) return;
        const o = tocca(e); if (!o) { if (svelato) svela(); else zitta(); } else if (!/^sgabello/.test(o.name)) svela(); return;      // un tocco sul legno apre il pianoforte e mostra i martelletti; uno nel vuoto lo richiude o, se e' chiuso, ferma il brano
      }
      if (diNotte()) { if (!g.n) leggi(g.stella === letto ? null : g.stella); return; }      // un tocco altrove, e il cielo torna libero
      if (alCantiere()) { if (!g.n && metronomoSotto(e)) metronomo.tocca(); return; }      // il metronomo si ferma e riparte con un tocco
      if (g.carta) { if (foglio.inMano) posaFoglio(); else raccogli(); return; }
      if (!meta) { if (!g.n && !daVicino() && tocca(e)) vai('#aperto'); return; }
      if (g.i >= 0 && (e.pointerType === 'mouse' || g.gia || inVista(g.i))) vai(voci[g.i].hash);
    });
    voci.forEach((a, i) => {
      a.onclick = e => { if (spento) return; e.preventDefault(); if (MONDO[i]) sfiora(cosaDi(i)); else voce.pizzica(corde[i].nota); vai(a.hash); }; a.onpointerenter = () => indica(i);
      a.onpointerleave = e => { if (e.pointerType === 'mouse') indica(-1); }; a.onfocus = () => { if (tastiera) indica(i); }; a.onblur = () => { if (tastiera) indica(-1); };
    });
    function salta() { if (alCantiere() && !cantiere.pronto) return; if (opera) costruisci(0); if (voglio === 'prato') { porta(0); t = meta; pezzi.posa(t); annotta(+diNotte()); if (alCantiere()) costruisci(1); } else if (posti[voglio]) { t = meta; if (altrove() && luogo !== voglio) porta(0); porta(durata(voglio)); gia.add(voglio); } mostra(); sopra = ultimo; }
    $('nome').onclick = e => { if (spento) return; e.preventDefault(); if (meta) vai('#inizio'); };
    $('invito').onclick = () => inSala() ? svela() : vai('#aperto'); $('indietro').onclick = indietro;
    $('salta').onclick = salta; $('confine').oninput = e => { cantiere.porta(e.target.value / 50 * .8 - .8); quiete = 0; };
    let saltato = false;                                                        // il tocco che ha saltato un passaggio finisce li': non deve premere anche quello che gli e' comparso sotto
    addEventListener('click', e => { if (!saltato) return; saltato = false; e.preventDefault(); e.stopPropagation(); }, true);
    addEventListener('pointerdown', () => { tastiera = saltato = false; }, true); addEventListener('keydown', () => { saltato = false; }, true);
    addEventListener('keydown', e => { if (e.key !== 'Escape') tastiera = true; else if (!spento && !e.repeat) { if (letto) leggi(null); else if (cantiere.letto) apriLavoro(null); else if (biglietto.attivo) biglietto.via(); else if (foglio.inMano) posaFoglio(); else if (inSala() && scelto) { if (scelto.stato === 'davanti') spartiti.riponi(scelto); else zitta(); } else if (libera() && (voluta.zoom || voluta.giro || voluta.alza)) allontana(); else if (meta) indietro(); }
      if (spento || !libera() || !fermo() || e.ctrlKey || e.metaKey || e.altKey || e.target === $('confine')) return; const passo = innerHeight * .09, d = { ArrowLeft: [passo, 0], ArrowRight: [-passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] }[e.key];
      if (d) { gira(...d); e.preventDefault(); } else if (e.key === '+' || e.key === '-') ingrandisci(e.key === '+' ? .12 : -.12, innerWidth / 2, innerHeight / 2); }, true);
    // barra spaziatrice: il pedale destro, finche' la si tiene (non quando serve a premere un pulsante)
    addEventListener('keydown', e => { if (e.code !== 'Space' || spento || !libera() || !fermo() || e.target.closest?.('a, button')) return; e.preventDefault(); if (!e.repeat) pedali.tieni('destro', true); });
    addEventListener('keyup', e => { if (e.code === 'Space') pedali.tieni('destro', false); });
    addEventListener('popstate', () => { tornando = false; if (!spento) arriva(); });

    // ------------------------------------------------ ogni fotogramma
    const insegue = (a, b, dt, v) => poco.matches ? b : a + (b - a) * (1 - Math.exp(-dt * v));
    const metti = (e, x, y) => { e.style.transform = `translate(${x}px, ${y}px)`; };
    function inquadratura() {
      const k = dolce(stringi(0, 1, sera / .8)), v = avvicina(k > 0 ? inquadra(stato(t).arrivo, cam.aspect, k, sottoLeStelle) : inquadra(stato(t).arrivo, cam.aspect, indietreggia), vista); cam.position.set(...v.camera); cam.lookAt(...v.guarda);
      cam.setViewOffset(cam.aspect, 1, (v.sposta[0] + segui(vista.giro, cam.aspect) * indietreggia * (1 - vista.zoom) ** 2) * cam.aspect, v.sposta[1], cam.aspect, 1); cam.updateMatrixWorld(); return v;
    }
    const alto = new THREE.Vector3(), nomi = [];
    const TURNO = 2.4, PAUSA = 2.6, soli = new Set(); let turno = -1, cenno = -1;            // una stanza per volta, poi una pausa; soli: tasti che si stanno muovendo da soli
    // dopo un po' di quiete i tasti di una stanza si abbassano da soli e la sua corda si accende, con il suo nome
    function suggerisci() {                                                    // che stanza sta suggerendo adesso, -1 nessuna
      const cerca = !esecutore.suona && meta && fermo() && stanza < 0 && puntata < 0 && !dita.size && !trovate && !daVicino() && quiete > ATTESA;
      const s = (quiete - ATTESA) % (corde.length * TURNO + PAUSA), i = cerca && s < corde.length * TURNO ? Math.floor(s / TURNO) : -1, k = i < 0 ? 0 : s - i * TURNO;
      if (i !== turno) { turno = i; if (i >= 0) colpita[i] = ora; }
      for (let j = 0; j <= 2 * ZONA; j++) if (i >= 0 && !poco.matches && k > j * .09 && k < j * .09 + .3) { const n = corde[i].nota - ZONA + j; if (!soli.has(n)) { soli.add(n); premi(n, .24); } }
      for (const n of soli) { const j = i < 0 ? -1 : n - corde[i].nota + ZONA; if (j < 0 || j > 2 * ZONA || k > j * .09 + .3) { soli.delete(n); if (![...dita.values()].includes(n)) lascia(n); } }
      return { i, nome: k > .2 && k < TURNO - .5 ? i : -1 };
    }
    // nel bianco e di notte, dopo un po' di quiete, si fanno notare a turno gli oggetti e le stelle
    function accenna() {
      const quante = luogo === 'limbo' ? cose.oggetti.length : diNotte() && !letto ? notte.punti.length : 0, k = quante && fermo() && puntata < 0 && !stella && !daVicino() && !dita.size && quiete > ATTESA ? Math.floor((quiete - ATTESA) / 3.2) : -1;
      if (k !== cenno) { cenno = k; if (k >= 0 && luogo === 'limbo') cose.muovi(cose.oggetti[k % quante]); } return k >= 0 && diNotte() && (quiete - ATTESA) % 3.2 < 1.4 ? notte.punti[k % quante] : null;
    }
    let scritto = null;
    function nomeStella() { const e = $('titolo'), p = fermo() && !letto && stella; e.classList.toggle('vivo', !!p); if (!p) return; if (scritto !== p) { scritto = p; e.replaceChildren(p.pensiero.titolo, crea('span', quando(p.pensiero.data))); } const { x, y } = notte.schermo(p), m = e.offsetWidth / 2 + 12; metti(e, Math.min(innerWidth - m, Math.max(m, x)), y + 20); }
    function nomeLavoro() { const e = $('titolo'), f = fermo() && cantiere.sopra; e.classList.toggle('vivo', !!f); if (!f) return; if (scritto !== f) { scritto = f; e.replaceChildren(f.lavoro.titolo); } const [x, y] = cantiere.etichetta(f); metti(e, x, y + 14); }
    function titolo() {                                                         // il titolo compare piccolo sotto lo spartito sfiorato
      const f = fermo() && scelto?.stato !== 'davanti' && spartiti.sopra?.stato === 'posato' ? spartiti.sopra : null, e = $('titolo'); e.classList.toggle('vivo', !!f); if (!f) return;
      if (scritto !== f) { scritto = f; e.replaceChildren(f.brano.titolo, Object.assign(document.createElement('span'), { textContent: f.brano.autore })); } const [x, y] = spartiti.etichetta(f), m = e.offsetWidth / 2 + 12; metti(e, Math.min(innerWidth - m, Math.max(m, x)), Math.min(innerHeight - e.offsetHeight - 12, y + 10));
    }
    // i nomi: appena le corde si accendono si leggono tutti. Col cursore poi sbiadiscono, e ognuno torna sfiorando la sua corda; col dito restano
    const inVista = i => liberi > 0 && (colDito || liberi < 5) && (stanza < 0 ? i <= CANTIERE : !!MONDO[i] && luogo === 'limbo'), PANNO = new THREE.Vector3(.5, 1.13, 0), ORLO = new THREE.Vector3(-.73, 1.36, -.28);      // PANNO: un punto del pannello, accanto allo spartito; ORLO: dove comincia il coperchio aperto, su cui stanno scritti i nomi
    const quote = ['150 cm', '120 cm'].map(n => { const e = crea('p', n); e.className = 'quota'; e.ariaHidden = 'true'; $('scena').after(e); return e; });
    function segni(sugg, dt) {                                                 // il cerchio a scena chiusa e i nomi  Le misure: accanto alla loro linea, o sopra se sul telefono accanto non c'e' posto
      { const q = alCantiere() && !daVicino() && !cantiere.letto ? cantiere.quote : null; quote.forEach((e, i) => { e.classList.toggle('vivo', !!q); if (!q) return; const [x, y, cimaX, cimaY] = q[i]; if (!i) metti(e, x, y < 26 ? y + 18 : y - 16); else if (x + 62 < innerWidth) metti(e, x + 34, y); else metti(e, Math.min(innerWidth - 28, cimaX), cimaY - 14); }); $('confine').disabled = !alCantiere() || !fermo(); }
      liberi = meta && fermo() && (stanza < 0 || luogo === 'limbo') && !daVicino() && !esecutore.suona && !foglio.inMano && !biglietto.attivo ? liberi + dt : 0; ritrova(); pagina.toggleAttribute('data-mano', foglio.mano > .02 || biglietto.attivo || daVicino() || passa > .35);
      if (inSala()) { const c = $('invito'), si = fermo() && esecutore.suona && scelto?.stato === 'leggio' && !scoperto && quiete > ATTESA && !daVicino(); if (si) { c.hidden = false; c.ariaLabel = 'Apri il pianoforte e guarda i martelletti'; metti(c, ...schermo(PANNO)); } c.classList.toggle('vivo', si); }      // lo stesso cerchio del prato, finche' non si scopre che il legno si apre
      if (!meta) { const [x, y] = schermo(pannello); metti($('invito'), x, y); $('invito').classList.toggle('vivo', quiete > ATTESA && !daVicino()); }
      voci.forEach((a, i) => {
        const vivo = i === puntata && !!meta && fermo(), accenno = !vivo && i === sugg.nome; const vista = !vivo && !accenno && inVista(i); a.classList.toggle('scelta', vivo); a.classList.toggle('accenno', accenno); a.classList.toggle('vista', vista); a.classList.toggle('toccabile', inVista(i)); if (!vivo && !accenno && !vista) return;
        if (MONDO[i]) { const p = cose.dove(cosaDi(i)), m = a.offsetWidth / 2 + 8; const lato = luogo === 'limbo' && MONDO[i].id !== 'shanghai'; metti(a, Math.min(innerWidth - m, Math.max(m, p.x - (lato ? m + p.r : 0))), lato ? p.y + 22 : p.y - Math.max(10, p.r * .7)); return; }      // nel bianco, di fianco: sopra finirebbe a meta' tra il bianco e il nero
        const [x] = schermo(corde[i].cima), [orlo] = schermo(ORLO), [, y] = schermo(alto.set(corde[i].cima.x, 1.36, corde[i].cima.z)), m = a.offsetWidth / 2 + 8; nomi.push({ a, x: Math.min(innerWidth - m, Math.max(m, orlo + m, x)), y, m: m + (colDito ? -4 : 6) });
      });
      nomi.sort((a, b) => a.x - b.x); for (let giro = 0; giro < 6; giro++) for (let i = 1; i < nomi.length; i++) { const p = nomi[i - 1], q = nomi[i], manca = p.m + q.m - (q.x - p.x); if (manca > 0) { p.x -= manca / 2; q.x += manca / 2; } }
      { const u = nomi.at(-1), fuori = u ? u.x + u.m + 4 - innerWidth : 0; if (fuori > 0) for (const n of nomi) n.x -= fuori; }      // sul telefono le corde sono piu' vicine delle parole: si fanno posto
      for (const n of nomi) metti(n.a, n.x, n.y); nomi.length = 0;
    }
    function passo(dt) {
      let mossa = 0; for (const k in vista) { const q = insegue(vista[k], voluta[k], dt, trascina && libere.size ? 14 : 6); mossa += Math.abs(q - vista[k]); vista[k] = Math.abs(q - voluta[k]) < 1e-5 ? voluta[k] : q; } if (mossa > 1e-4 && ultimo && !libere.size && !dita.size) sopra = ultimo;      // la scena si e' mossa sotto il cursore
      guarda(); ora += dt; quiete = pagina.classList.contains('carica') ? 0 : quiete + dt; const u = prato.uniformi, p = pellicola.uniformi;
      if (t !== meta && !passa && !opera) { quiete = 0; const era = t; t = t < meta ? Math.min(meta, t + dt * APRE) : Math.max(meta, t - dt * 1.5); voce.apri(era, t, t < era ? 1.5 : APRE); pezzi.posa(t, t < era); if (t === meta) { mostra(); sopra = ultimo; } }            // arrivati: si riguarda cosa c'e' sotto il cursore, anche se e' fermo
      const arrivo = voglio === 'prato' || altrove() && luogo !== voglio ? 0 : durata(voglio);      // da un luogo all'altro si ripassa dal bianco
      if (opera && !alCantiere() || alCantiere() && opera < 1 && passa <= 0 && !sera && t === meta && cantiere.pronto) { quiete = 0; costruisci(poco.matches ? +alCantiere() : alCantiere() ? Math.min(1, opera + dt / TEMPO) : Math.max(0, opera - dt / TEMPO * 1.7)); if (fermo()) { mostra(); sopra = ultimo; } }
      else if (arrivo ? sera && t === meta : passa <= 0 && sera !== +diNotte()) { quiete = 0; const prima = fermo(), k = !arrivo && diNotte() ? Math.min(1, sera + dt / SERA) : Math.max(0, sera - dt / SERA * 1.5); annotta(poco.matches ? +(!arrivo && diNotte()) : k); if (fermo() !== prima) { mostra(); sopra = ultimo; } }
      else if (passa !== arrivo && (t === meta || !arrivo)) {                       // se il luogo non e' ancora pronto il pianoforte aspetta nel bianco
        const prima = fermo(), p = arrivo ? Math.min(posti[voglio] ? arrivo : Math.max(passa, SCAMBIO), passa + (poco.matches ? 99 : dt * svelto(voglio, passa) * (gia.has(voglio) ? 1.2 : 1))) : Math.max(0, passa - (poco.matches ? 99 : dt * RITORNO)); quiete = 0; if (p !== passa) porta(p); if (arrivo && p === arrivo) gia.add(voglio); if (fermo() !== prima) { mostra(); sopra = ultimo; }
      }
      const sugg = suggerisci(), s = stato(t), b = passo3d.bianco;
      forza.forEach((f, i) => { const viva = puntata >= 0 ? puntata : stanza >= 0 ? stanza : sugg.i; forza[i] = insegue(f, passa > .85 || passa > 0 && i !== viva ? 0 : viva < 0 ? 1.2 : i === viva ? 2 : diNotte() || alCantiere() ? 0 : .35, dt, diNotte() ? 1.5 : 5); });
      lacca.prato(altrove() ? 0 : 1 - b); const v = inquadratura(), d = Math.hypot(...v.camera.map((q, i) => q - v.guarda[i]));
      if (!poco.matches) u.tempo.value += dt; u.vento.value = (1 - .65 * s.arrivo) * (1 - .8 * biglietto.quiete); if (!poco.matches) p.tempo.value = ora; p.sfoco.value = (s.arrivo + ((inPaese() || luogo === 'limbo' ? .03 : .22) - s.arrivo) * b) * (1 - dolce(stringi(0, 1, sera * 1.5))); p.fuoco.value.set(Math.max(.05, d - 1.35 - 1.25 * b), d + 1.1); const inMano = inSala() ? spartiti.mano : Math.max(foglio.mano, biglietto.mano, cantiere.mano); if (opera) p.fuoco.value.x += (Math.min(p.fuoco.value.x, cantiere.schizzo.casa.pos.distanceTo(cam.position) - .5) - p.fuoco.value.x) * opera; if (inMano > .001) p.fuoco.value.x += (.1 - p.fuoco.value.x) * inMano;        // il foglio in mano e' vicino, ma resta a fuoco
      if (inSala()) {                                                          // prima dei tasti: pezzi.posa li mette tutti a riposo, e quelli che suonano devono ripartire subito
        if (voglio !== 'sala') svelato = false; if (svelo !== +svelato) { const era = svelo; svelo = poco.matches ? +svelato : stringi(0, 1, svelo + (svelato ? dt : -dt) / 1.5); const s = pezzi.posa(svelo && .95 + 1.85 * svelo, true); spartiti.solleva(s.pannello.su / 100, !s.pannello.visibile); voce.apri(.95 + 1.85 * era, .95 + 1.85 * svelo, 1.25); }
      }
      if (cantiere.passo(dt, { suona: dita.size > 0, tic: voce.tic, vicino: vista.zoom })) renderer.shadowMap.needsUpdate = true;
      esecutore.passo(dt); pedali.passo(dt); tasti.passo(dt); cose.mostra(neiMondi() && !inSala() && passa > 2.6); if (cose.passo(dt)) renderer.shadowMap.needsUpdate = true; if (inPaese()) posti[luogo]?.passo(dt, poco.matches);
      if (inSala()) {
        if (attesaBrano > 0 && (attesaBrano -= dt) <= 0 && scelto) esecutore.parti(scelto.brano);
        const era = apreLeggio; apreLeggio = poco.matches ? +spartiti.leggio : stringi(0, 1, apreLeggio + (spartiti.leggio ? dt : -dt) / .8); if (era !== apreLeggio) leggio.posa(apreLeggio);
        if (toccato) spartiti.sopra = toccato; spartiti.passo(dt, { vicino: vista.zoom }); sala.passo(dt, { suona: esecutore.suona || attesaBrano > 0, fermo: poco.matches }); if (spartiti.mosso) renderer.shadowMap.needsUpdate = true; titolo();
      } else foglio.passo(dt, { libero: fermo() && stanza < 0 && quiete > 0 && !daVicino(), tenuto: sulFoglio, vicino: vista.zoom, apertura: s.arrivo, svela: (1 - stringi(0, 1, (passa - .35) / .9)) * (1 - stringi(0, 1, opera * 2.2)) }); biglietto.passo(dt, { vicino: vista.zoom, apertura: s.arrivo });
      luce = insegue(luce, esecutore.suona ? 0 : 1, dt, 3); tasti.luce(luce);        // mentre suona uno spartito nessuna corda si colora
      pezzi.vela(t, i => forza[i] * luce, i => colpita[i] === null ? t - ACCENSIONE(i) : ora - colpita[i]);
      notte.passo(dt, { notte: sera, stella, sopra: stella, letto, cenno: accenna(), pixel: renderer.getPixelRatio() * (telefono ? .9 : 1) }); if (diNotte()) nomeStella(); else if (alCantiere()) nomeLavoro(); else if (!inSala()) $('titolo').classList.remove('vivo'); { const e = 1.04 - .2 * s.buio; renderer.toneMappingExposure = e + (1 - e) * b; u.bianco.value = 1.75 / renderer.toneMappingExposure; } segni(sugg, dt); grilli.passo(dt, sera, voce.suona || esecutore.suona); vento.passo(dt, prato.folata, (1 - .45 * s.arrivo) * (1 - .35 * sera) * (voce.suona || esecutore.suona ? .6 : 1) * (1 - .9 * biglietto.quiete) * (1 - stringi(0, 1, passa / 1.9) + (inPaese() ? .4 * passo3d.sala : 0)));            // nel bianco c'e' silenzio; il vento lascia spazio alle note
      if (gruppi.aggiorna()) renderer.shadowMap.needsUpdate = true;
      renderer.info.reset(); pellicola.disegna(mondo, cantiere);
    }
    // se il computer fatica: meno fili d'erba e meno punti, un gradino per volta, senza toccare il pianoforte
    let prima = performance.now(), lenti = [], gradini = 0, gradiniP = 0; nitido = () => { const d = .9 ** (inPaese() ? gradiniP : gradini); lenti = []; if (d !== densita) { densita = d; misura(); cantiere.misura(); } };      // i paesi sono leggeri: non devono perdere nitidezza per colpa dell'erba
     let tutti; riseminato = () => { tutti = prato.erba.map(m => m.geometry.instanceCount); dirada(); };
    const dirada = () => prato.erba.forEach((m, i) => { m.geometry.instanceCount = Math.round(tutti[i] * [.86, .68, .85, 1][i] ** gradini); });      // vicino al pianoforte resta fitta
    function alleggerisci(ms) {
      const P = inPaese(); if (ms > 250 || (P ? gradiniP : gradini) === 4 || quiete + t < 1 || passa && !fermo()) { lenti = []; return; } lenti.push(ms); if (lenti.length < 15 || lenti.reduce((a, b) => a + b) < 1100) return;
      const meta = lenti.sort((a, b) => a - b)[lenti.length >> 1]; lenti = []; if (meta < 20) return;
      if (P) gradiniP++; else { gradini++; dirada(); } nitido();
    }
    riseminato();
    // dietro il caricamento si prova gia' tutto, anche il pianoforte aperto: cosi' dopo non ci sono scatti
    caricamento.a(.86); cose.insieme.visible = notte.insieme.visible = true; await pellicola.prepara([gruppi.insieme, prato.insieme, cose.insieme, notte.insieme, corde[0].veli[0]], mondo); cose.insieme.visible = notte.insieme.visible = false; if (spento) return; caricamento.a(.93); await Promise.race([foglio.pronto.catch(() => {}), new Promise(r => setTimeout(r, 3000))]); await pellicola.prepara([foglio.insieme, biglietto.insieme], mondo); if (spento) return;
    t = meta = DURATA; pezzi.posa(t); passo(0); await respiro(); if (spento) return; t = meta = 0; pezzi.posa(0); if (location.hash === voci[SALA].hash) await preparaSala(); if (location.hash === voci[CANTIERE].hash) await cantiere.prepara(); { const i = PAESI.find(i => voci[i].hash === location.hash); if (i) await prepara(MONDO[i].id); } if (spento) return; arriva(true); passo(0);
    renderer.setAnimationLoop(() => { const adesso = performance.now(), ms = adesso - prima; prima = adesso; alleggerisci(ms); passo(Math.min(.12, ms / 1000)); });      // prima si alleggerisce, che svuota la tela, poi si disegna: mai un fotogramma nero
    voce.prepara(); caricamento.pronto().then(() => { if (spento) return; pagina.classList.remove('carica'); mostra(); setTimeout(() => { if (!spento) (async () => { await cantiere.prepara(); await preparaSala(); for (const i of PAESI) { await prepara(MONDO[i].id); await new Promise(r => setTimeout(r, 600)); } })().catch(e => console.warn('luoghi:', e)); }, 4000); });      // gli altri luoghi si preparano dopo, mentre si guarda il prato
    window.controllo = { cantiere, metronomo, costruisci, apriLavoro, get opera() { return opera; }, notte, grilli, leggi, annotta, get sera() { return sera; }, get letto() { return letto; }, fermo, lume, lacca, vai, cose, posti, prepara, renderer, mondo, cam, tasti, pezzi, corde, prato, pellicola, davanti, schermo, passo, tocca, quale, tastoSotto, get t() { return t; }, get dove() { return qui(); }, get puntata() { return puntata; }, get quiete() { return quiete; }, suggerisci, audio, voce, pedali, foglio, biglietto, orecchio, suona, esecutore, raccogli, posaFoglio, get sala() { return sala; }, get spartiti() { return spartiti; }, get scelto() { return scelto; }, get luogo() { return luogo; }, get passa() { return passa; }, porta, scegli, zitta, finito, leggio, altezza, sole, vista, voluta, get gradini() { return gradini; }, get densita() { return densita; } };
  }
}
