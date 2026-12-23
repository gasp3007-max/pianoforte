// La scena del sito: il pianoforte nel prato. Si apre con un clic; aperto, alcuni tasti portano a una stanza, e lo si scopre passandoci sopra.
// Dove si trova chi guarda è scritto nell'indirizzo (#aperto, #musica…): così funzionano il tasto indietro del browser e i collegamenti diretti.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ACCENSIONE, CAMPO, DURATA, LIMITI, avvicina, inquadra, latoMassimo, stato } from './movimento.js';
import { NASCOSTO, raggruppa } from './raggruppa.js';
import { creaAudio } from './audio.js';
import { creaCaricamento } from './caricamento.js';
import { creaCursore } from './cursore.js';
import { creaPellicola } from './pellicola.js';
import { creaPrato, versoSole } from './prato.js';
import { FARI, INGRESSO, RITORNO, SCAMBIO, TUTTO, creaMiscela, riflessiBianchi, tempi } from './limbo.js';
import { BRANI } from './brani.js';
import { creaBiglietto } from './biglietto.js';
import { creaOrecchio } from './dediche.js';
import { creaEsecutore } from './esecutore.js';
import { creaFoglio } from './foglio.js';
import { preparaPedali } from './pedali.js';
import { preparaPezzi } from './pezzi.js';
import { preparaTasti } from './tasti.js';
import { preparaLeggio } from './leggio.js';
import { creaSuperficie } from './superficie.js';
import { creaVento } from './vento.js';
import { creaVoce } from './voce.js';

const ATTESA = 6;                                                             // secondi di quiete prima che compaia un suggerimento
const ZONA = 3;                                                               // quanti tasti a destra e a sinistra della nota di una stanza portano a quella stanza
const SALA = 0;                                                               // la stanza che e' una sala da concerto
const $ = id => document.getElementById(id), pagina = document.documentElement;
const scena = $('scena'), voci = [...document.querySelectorAll('nav a')], stanze = voci.map(a => $(a.hash.slice(1)));
const poco = matchMedia('(prefers-reduced-motion: reduce)');                   // chi ha le animazioni ridotte passa subito al risultato
let renderer, audio, vento, cursore, caricamento, spento = !pagina.classList.contains('tre-d');                    // gia' spento: pagina semplice scelta a mano

// se il 3D non parte o si interrompe resta la pagina semplice, con tutte le stanze
function semplice() {
  spento = true; renderer?.setAnimationLoop(null); audio?.spegni(); cursore?.via(); caricamento?.smetti(); pagina.className = 'semplice'; delete pagina.dataset.luogo; document.title = 'Giulio';
  for (const a of voci) a.removeAttribute('style'); for (const s of stanze) s.inert = false;
  $(location.hash.slice(1))?.scrollIntoView();
}
if (!spento) try { renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' }); } catch { semplice(); }

const respiro = () => new Promise(r => setTimeout(r, 0));                      // lascia che la pagina si ridisegni tra un lavoro lungo e l'altro
if (renderer) avvia().catch(e => { console.error(e); semplice(); });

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
  sole.shadow.mapSize.setScalar(2048); Object.assign(sole.shadow, { radius: 6, bias: -.0003, normalBias: .002 });
  Object.assign(sole.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 12 });

  cursore = creaCursore(poco); audio = creaAudio($('suono')); vento = creaVento(audio);
  let densita = 1, dritto = innerWidth < innerHeight, riseminato = () => {};                                                            // punti disegnati: mai piu' di 2,6 milioni, meno se il computer fatica
  const misura = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(densita * Math.min(devicePixelRatio, telefono ? 2 : 1.5, Math.max(1, Math.sqrt(2.6e6 / (w * h))))); renderer.setSize(w, h); pellicola.misura(w, h); cam.aspect = w / h; if (dritto !== w < h) { dritto = w < h; prato.semina([0, 1].map(s => inquadra(s, w / h).camera)); riseminato(); }     // telefono girato: l'erba si rimette davanti a chi guarda
    prato.uniformi.pixel.value = 2 * Math.tan(CAMPO * Math.PI / 360) / (h * renderer.getPixelRatio()); };
  addEventListener('resize', misura); misura();

  const arrivato = await modello; if (spento) return; caricamento.a(.8); await respiro(); await accendi(arrivato);

  async function accendi({ scene: modello, parser }) {
    const nodi = new Set(); for (const [o, a] of parser.associations) if (a?.nodes !== undefined) nodi.add(o);
    modello.traverse(o => { if (o.isMesh) for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) if (t) t.anisotropy = 8; });
    const gruppi = raggruppa(modello, { telefono }); mondo.add(gruppi.insieme, modello);
    const tasti = preparaTasti(modello, cam), pezzi = preparaPezzi({ modello, cam, tasti }), corde = pezzi.corde, voce = creaVoce(audio, corde), pedali = preparaPedali({ modello, tasti, voce, poco }), piedi = new Map();       // piedi: che pedale sta premendo ogni dito
    const premi = (n, forza) => { tasti.premi(n); voce.premi(n, forza); }, lascia = n => { tasti.lascia(n); voce.lascia(n); };
    modello.updateMatrixWorld(true);
    const centro = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), pezzo = {}; modello.traverse(o => { const m = /^tasto_(\d\d)/.exec(o.name); if (m) pezzo[+m[1]] ??= o; });
    const pannello = centro(modello.getObjectByName('frontale')), davanti = corde.map(c => { const b = new THREE.Box3().setFromObject(pezzo[c.nota]); return b.getCenter(new THREE.Vector3()).setY(b.max.y).setZ(b.max.z - .03); });

    // lo spartito nel prato e il brano che il pianoforte suona da solo
    const altezza = creaSuperficie(['sgabello_cuscino', 'sgabello_bottoni'].map(n => modello.getObjectByName(n))), foglio = creaFoglio({ renderer, cam, brani: BRANI, poco, altezza, folata: prato.folata, cambiato: () => scrivi() }); foglio.pronto.catch(e => console.warn('spartito:', e)); prato.insieme.add(foglio.insieme);
    const esecutore = creaEsecutore({ audio, tasti, voce, pedali, volta: n => { if (scelto) spartiti.volta(scelto, n); else foglio.volta(n); voce.carta(); }, finito: () => { if (scelto) finito(); else posaFoglio(); } });
    // le melodie nascoste: chi suona le prime note di un brano riceve una dedica
    const orecchio = creaOrecchio(), biglietto = creaBiglietto({ renderer, cam, poco, arrivato: d => { voce.carta(); $('dedica').textContent = d.testo ?? d.descrizione ?? ''; }, andato: () => { voce.carta(); $('dedica').textContent = ''; } }); mondo.add(biglietto.insieme);
    function ascolta(n) { if (esecutore.suona || biglietto.attivo) { orecchio.dimentica(); return; } const d = orecchio.sente(n, performance.now() / 1000); if (d) biglietto.porta(d); }
    const scrivi = () => { $('foglio').textContent = `${foglio.inMano ? 'Lascia andare' : 'Raccogli e ascolta'} lo spartito: ${foglio.brano.titolo}, ${foglio.brano.autore}`; };
    function raccogli() { const b = foglio.brano; if (!foglio.raccogli(() => esecutore.parti(b))) return; biglietto.via(); esecutore.prepara(b); voce.carta(); scrivi(); }
    function posaFoglio() { if (!foglio.inMano) return; esecutore.ferma(); foglio.lascia(); voce.carta(); scrivi(); }
    $('foglio').onclick = () => foglio.inMano ? posaFoglio() : raccogli(); foglio.pronto.then(scrivi, () => $('foglio').remove());

    // ------------------------------------------------ la sala da concerto: si prepara a parte, e si costruisce attorno al pianoforte passando dal bianco (vedi limbo.js)
    const leggio = preparaLeggio(modello), bianchi = riflessiBianchi(renderer).texture, mescola = creaMiscela(renderer), neutra = new THREE.Color(0xfff6ec), verso = new THREE.Vector3();
    const giorno = { env: mondo.environment, quanto: mondo.environmentIntensity, colore: sole.color.clone(), forza: sole.intensity, posto: sole.position.clone() };
    let sala = null, spartiti = null, arriva3d = null, riflessi = null, luogo = 'prato', voglio = 'prato', passa = 0, passo3d = tempi(0), gia = false, scelto = null, toccato = null, attesaBrano = 0, apreLeggio = 0;       // voglio: dove si sta andando; gia: chi l'ha gia' visto costruirsi aspetta meno; passa: a che punto e' il passaggio, 0 prato, TUTTO sala; scelto: lo spartito sul leggio
    const inSala = () => luogo === 'sala', libera = () => stanza < 0 || inSala();                      // libera: qui si suona e si gira attorno al pianoforte
    let ascoltati = []; try { ascoltati = JSON.parse(localStorage.getItem('ascoltati')) ?? []; } catch { /* la sala non ricorda */ }
    const ricorda = () => sala.ricorda(ascoltati.map(id => BRANI.findIndex(b => b.id === id)).filter(i => i >= 0), BRANI.every(b => ascoltati.includes(b.id)));
    const preparaSala = () => arriva3d ??= (async () => {
      const [{ creaSala, LUCE }, { creaSpartiti }] = await Promise.all([import('./sala.js'), import('./spartiti.js')]); await respiro();
      const s = creaSala({ renderer, telefono, dritto: innerWidth < innerHeight, rumore: prato.uniformi.rumore, pixel: prato.uniformi.pixel, bianco: prato.uniformi.bianco }); await respiro(); spartiti = creaSpartiti({ renderer, cam, brani: BRANI, poco, altezza }); s.insieme.add(spartiti.insieme); riflessi = s.riflessi(); await respiro();
      mondo.add(s.insieme); s.insieme.visible = true; const prima = pellicola.prepara([s.insieme], mondo); s.insieme.visible = false; await Promise.all([prima, spartiti.pronto.catch(e => console.warn('spartiti:', e))]); s.luce = { ...LUCE, colore: new THREE.Color(LUCE.colore) }; sala = s; ricorda(); elenco();
    })();
    function trasloca(dove) {                                                     // cambia il luogo attorno al pianoforte: quando attorno e' tutto bianco, e non si nota
      if (luogo === dove) return; luogo = dove; const s = inSala(); prato.insieme.visible = !s; sala.insieme.visible = s;
      if (!s) { zitta(true); leggio.posa(0); apreLeggio = 0; } audio.sala(s); renderer.shadowMap.needsUpdate = true; pagina.dataset.luogo = qui();
    }
    // porta il passaggio all'istante p: il prato, la luce, i pezzi del pianoforte, la sala
    function porta(p) {
      const era = passa, eraPiano = passo3d.pianoforte; passa = p; const s = passo3d = tempi(p), u = prato.uniformi; if (p > SCAMBIO !== inSala()) trasloca(p > SCAMBIO ? 'sala' : 'prato');
      u.velato.value = s.cielo; u.raggio.value = s.raggio;
      if (s.pianoforte !== null) { pezzi.posa(s.pianoforte, true); if (eraPiano !== null && era !== p) voce.apri(eraPiano, s.pianoforte, 1.5); } else if (eraPiano !== null) pezzi.posa(t);
      sole.color.copy(giorno.colore).lerp(neutra, s.bianco); sole.intensity = giorno.forza; sole.position.copy(giorno.posto);
      mondo.environment = mescola(giorno.env, bianchi, s.bianco); mondo.environmentIntensity = giorno.quanto + (1 - giorno.quanto) * s.bianco;
      if (sala) { sala.nasce(s);
        if (s.sala > 0) { sole.color.lerp(sala.luce.colore, s.sala); sole.intensity = giorno.forza * (1 - s.sala) + sala.luce.forza * s.fari; sole.position.normalize().lerp(verso.copy(sala.luce.verso), s.sala).normalize().multiplyScalar(6); mondo.environment = mescola(bianchi, riflessi, s.sala); mondo.environmentIntensity = 1 - s.sala * (.35 - .35 * s.fari); }
        spartiti.svela(Math.min(1, Math.max(0, (p - INGRESSO) / .5))); if (era < INGRESSO && p >= INGRESSO && p < TUTTO) spartiti.arrivano();
        FARI.forEach((q, i) => { if (era < q && p >= q) voce.faro(i, true, p - era > .2 ? i * .2 : 0); else if (!i && era >= q && p < q) voce.faro(0, false); }); }
      if (s.pianoforte !== eraPiano || s.sala > 0) renderer.shadowMap.needsUpdate = true; if (p > 1.7 && p < 5.8) pagina.dataset.limbo = ''; else delete pagina.dataset.limbo;
    }
    // gli spartiti sul palco
    const righe = new Map();
    function elenco() { const l = $('brani'); l.replaceChildren(...BRANI.map((b, i) => { const v = document.createElement('li'), p = document.createElement('button'); p.onclick = () => { const f = spartiti.fogli[i]; if (!f || !inSala() || !fermo()) return; if (scelto === f) zitta(); else scegli(f); }; v.append(p); righe.set(b.id, p); return v; })); descrivi(); }
    function descrivi() { for (const b of BRANI) { const p = righe.get(b.id); if (p) p.textContent = `${scelto?.brano === b ? 'Smetti di ascoltare' : 'Ascolta'} ${b.titolo}, ${b.autore}${ascoltati.includes(b.id) ? ' (gia\u0300 ascoltato)' : ''}`; } }
    function scegli(f) { zitta(); scelto = f; toccato = null; esecutore.prepara(f.brano); voce.carta(); spartiti.scegli(f, () => { voce.carta(); attesaBrano = 1.5; }); descrivi(); }
    function zitta(subito) { attesaBrano = 0; if (!scelto) return; const f = scelto; scelto = null; esecutore.ferma(); spartiti.posa(f); if (!subito) voce.carta(); descrivi(); }
    function finito() { const { id } = scelto.brano; if (!ascoltati.includes(id)) { ascoltati.push(id); try { localStorage.setItem('ascoltati', JSON.stringify(ascoltati)); } catch { /* vale per questa visita */ } } ricorda(); zitta(); }
    function toccaSpartito(f, e) {                                              // sul palco: col dito il primo tocco mostra il titolo, il secondo lo sceglie
      if (f === scelto) { if (f.stato === 'davanti') spartiti.riponi(f); else spartiti.leggi(f); voce.carta(); return; }
      if (e.pointerType !== 'mouse' && toccato !== f) { toccato = f; return; } scegli(f);
    }

    // ------------------------------------------------ dove siamo
    let t = 0, meta = 0, stanza = -1;                                          // t: secondi dell'apertura; stanza: quale corda, -1 nessuna
    let dentro = 0, luce = 1, puntata = -1, ora = 0, quiete = 0, trovate = false;         // quiete: da quanto non succede niente; trovate: ha gia' scoperto che i tasti portano da qualche parte
    const vista = { giro: 0, alza: 0, zoom: 0, lato: 0 }, voluta = { ...vista }, daVicino = () => voluta.zoom > .45;            // dove l'utente ha portato la camera, e dove la sta portando. Da vicino si suona e basta
    let tastiera = false, tornando = false, ritorno = null;                                       // chi usa la tastiera riparte da dove era entrato
    const forza = [1, 1, 1, 1], colpita = [null, null, null, null];
    const qui = () => stanza === SALA ? 'sala' : stanza >= 0 ? 'stanza' : meta ? 'aperto' : 'lontano', fermo = () => t === meta && (voglio === 'sala' ? passa > TUTTO - .5 : passa < .35), nome = h => h || '#inizio';
    function vai(dove) { if (nome(location.hash) === dove) return; history.pushState({ da: nome(location.hash) }, '', dove); arriva(); }
    function indietro() { if (tornando) return;                                                      // se si arriva da li', e' lo stesso "indietro" del browser: la cronologia non si allunga
      const dove = stanza >= 0 ? '#aperto' : '#inizio'; if (history.state?.da === dove) { tornando = true; history.back(); } else { history.replaceState(null, '', dove); arriva(); }
    }
    function arriva(subito = poco.matches) {
      const prima = stanza, eraMeta = meta; stanza = voci.findIndex(a => a.hash === location.hash); meta = stanza >= 0 || location.hash === '#aperto' ? DURATA : 0; puntata = -1; quiete = 0; Object.assign(voluta, { giro: 0, alza: 0, zoom: 0, lato: 0 }); pedali.alza();      // ogni luogo riparte dalla sua inquadratura
      if (stanza >= 0 && t < DURATA) subito = true;                             // arrivo diretto in una stanza: niente attesa
      voglio = stanza === SALA ? 'sala' : 'prato'; if (stanza === SALA) preparaSala().catch(e => { console.error(e); semplice(); });
      if (subito) { t = meta; if (voglio === 'prato') { porta(0); pezzi.posa(t); } else if (sala) porta(TUTTO); Object.assign(vista, voluta); }
      if (stanza >= 0) { trovate = true; colpita[stanza] = ora; posaFoglio(); biglietto.via(); orecchio.dimentica(); }
      stanze.forEach((s, i) => { s.classList.toggle('aperta', i === stanza && i !== SALA); s.inert = i !== stanza; if (i === stanza) s.scrollTop = 0; });
      pagina.dataset.luogo = qui(); document.title = stanza >= 0 ? `${voci[stanza].textContent}, Giulio` : 'Giulio';
      if (stanza >= 0) { ritorno = null; if (stanza !== prima) stanze[stanza].querySelector('h2').focus({ preventScroll: true }); }
      else if (!meta) ritorno = eraMeta ? $('invito') : null;
      else ritorno = prima >= 0 ? voci[prima] : eraMeta ? null : voci[0];
      mostra();
    }
    function mostra() {
      $('invito').hidden = !!meta || !fermo(); $('salta').hidden = fermo(); $('indietro').hidden = !meta || !fermo();
      for (const a of voci) a.style.visibility = meta && fermo() ? 'visible' : 'hidden';                                     // raggiungibili con Tab, ma trasparenti finche' non li si scopre
      if (!fermo() || !ritorno) return; const f = document.activeElement;
      if (tastiera && (!f || f === document.body || f === $('indietro') || f.closest('[inert]') || f.hidden)) ritorno.focus({ preventScroll: true }); ritorno = null;
    }

    // ------------------------------------------------ clic e tocchi
    const raggio = new THREE.Raycaster(), dita = new Map(); let sopra = null, ultimo = null; raggio.layers.enable(NASCOSTO); let giu = null;
    function tocca(e) {                                                        // il pezzo visibile sotto il dito
      raggio.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
      let o = raggio.intersectObject(modello, true).find(h => { for (let p = h.object; p; p = p.parent) if (!p.visible) return false; return true; })?.object;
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
    const zona = (n, e) => !meta || inSala() || daVicino() ? -1 : n ? corde.findIndex(c => Math.abs(c.nota - n) <= ZONA) : corda(e);                    // che stanza c'e' qui sotto, -1 nessuna
    function indica(i) { if (i === puntata) return; puntata = i; if (i >= 0) { colpita[i] = ora; trovate = true; } }
    const suona = (id, n) => { if (dita.get(id) === n) return; if (dita.has(id)) lascia(dita.get(id)); dita.set(id, n); premi(n); if (!inSala()) ascolta(n); };
    const tela = renderer.domElement;
    // ------------------------------------------------ girare attorno e avvicinarsi: si trascina tutto cio' che non e' un tasto; rotella o due dita per lo zoom
    const libere = new Map(), stringi = (a, b, x) => Math.min(b, Math.max(a, x)); let trascina = false; const diLato = x => stringi(-latoMassimo(cam.aspect), latoMassimo(cam.aspect), x);
    function gira(dx, dy) {
      const vicino = voluta.zoom ** 2, metri = 2 * Math.tan(CAMPO * Math.PI / 360) * .9 / innerHeight; quiete = 0;                          // da vicino, piu' che girare, si scorre lungo la tastiera
      voluta.giro = stringi(-LIMITI.giro, LIMITI.giro, voluta.giro - dx / innerHeight * 1.15 * (1 - .75 * vicino)); voluta.lato = diLato(voluta.lato - dx * metri * vicino);
      voluta.alza = stringi(LIMITI.giu, LIMITI.su, voluta.alza + dy / innerHeight * .8);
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
    const cartaSotto = e => inSala() ? (scelto?.stato === 'davanti' || !tastoSotto(e)) && spartiti.sotto(e) : stanza < 0 && (foglio.inMano || !tastoSotto(e)) && foglio.sotto(e);      // un foglio sotto il dito: nel prato vero o falso, in sala quale
    tela.addEventListener('pointerdown', e => {
      giu = null; quiete = 0; if (e.button || !fermo()) return;
      if (biglietto.sotto(e)) { biglietto.via(); return; }
      const carta = !dita.size && !libere.size && cartaSotto(e);
      const n = carta ? 0 : tastoSotto(e) || quale(tocca(e)), i = carta ? -1 : zona(n, e); giu = { carta, id: e.pointerId, x: e.clientX, y: e.clientY, n, i, gia: i >= 0 && i === puntata };
      const pedale = !n && !carta && libera() && pedaleSotto(e); if (pedale) { giu = null; indica(-1); piedi.set(e.pointerId, pedale); pedali.premi(pedale); tela.setPointerCapture(e.pointerId); return; }
      if (n) { suona(e.pointerId, n); tela.setPointerCapture(e.pointerId); }
      else if (libera() && !dita.size) { if (!libere.size) trascina = false; libere.set(e.pointerId, { x: e.clientX, y: e.clientY }); tela.setPointerCapture(e.pointerId); if (libere.size > 1) { giu = null; indica(-1); return; } }
      if (!n && !carta) if (i >= 0) voce.pizzica(corde[i].nota); else if (meta || daVicino()) { const o = tocca(e); if (o && !/^sgabello/.test(o.name)) voce.bussa(); }       // il legno risponde subito; chi lo apre sente invece l'accordo
      indica(i);                                                               // col dito: il primo tocco mostra il nome, il secondo entra
    });
    const scia = new Map();                                                     // l'ultimo punto di ogni dito, per sapere quanto va svelto: passando accanto al foglio in volo lo spinge
    tela.addEventListener('pointermove', e => {
      const p = scia.get(e.pointerId), dt = p ? (e.timeStamp - p.quando) / 1000 : 0; if (!p || dt > .12) scia.set(e.pointerId, { x: e.clientX, y: e.clientY, quando: e.timeStamp }); else if (dt > .006) { if (!inSala() && stanza < 0) foglio.soffia(e.clientX, e.clientY, (e.clientX - p.x) / dt, (e.clientY - p.y) / dt); scia.set(e.pointerId, { x: e.clientX, y: e.clientY, quando: e.timeStamp }); }
      if (dita.has(e.pointerId)) { for (const p of e.getCoalescedEvents?.() ?? [e]) { const n = tastoSotto(p); if (n) { suona(e.pointerId, n); if (n !== giu?.n) { giu = null; indica(zona(n, e)); } } } return; }
      if (sposta(e)) { if (e.pointerType === 'mouse') ultimo = e; return; }
      if (e.pointerType === 'mouse') { ultimo = e; if (!e.buttons) sopra = e; }                   // si guarda una volta sola per fotogramma, in passo()
    });
    let sulFoglio = false;
    function guarda() { const e = sopra; sopra = null; if (!e) return; if (!fermo()) { cursore.su(false); return; } if (biglietto.sotto(e)) { sulFoglio = false; indica(-1); cursore.su(true); return; } const carta = cartaSotto(e); if (inSala()) spartiti.sopra = carta || null; sulFoglio = !!carta; if (carta) { indica(-1); cursore.su(true); return; } const n = tastoSotto(e), i = zona(n, e); indica(i); cursore.su(!!(n || i >= 0 || pedaleSotto(e) || (!meta && !daVicino() && tocca(e)))); }
    tela.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { sopra = ultimo = null; sulFoglio = false; if (spartiti) spartiti.sopra = null; indica(-1); cursore.su(false); } });
    for (const fine of ['pointerup', 'pointercancel', 'lostpointercapture']) tela.addEventListener(fine, e => { scia.delete(e.pointerId); libere.delete(e.pointerId); if (piedi.has(e.pointerId)) { pedali.lascia(piedi.get(e.pointerId)); piedi.delete(e.pointerId); } if (dita.has(e.pointerId)) { lascia(dita.get(e.pointerId)); dita.delete(e.pointerId); } });
    tela.addEventListener('pointerup', e => {
      const g = giu; giu = null; if (!g || g.id !== e.pointerId || !fermo() || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) return;
      if (inSala()) { if (g.carta) toccaSpartito(g.carta, e); else { toccato = null; if (scelto?.stato === 'davanti') spartiti.riponi(scelto); else if (scelto && !g.n && tocca(e)) zitta(); } return; }      // un tocco sul legno e il pianoforte smette
      if (g.carta) { if (foglio.inMano) posaFoglio(); else raccogli(); return; }
      if (!meta) { if (!g.n && !daVicino() && tocca(e)) vai('#aperto'); return; }
      if (g.i >= 0 && (e.pointerType === 'mouse' || g.gia)) vai(voci[g.i].hash);
    });
    voci.forEach((a, i) => {
      a.onclick = e => { if (spento) return; e.preventDefault(); voce.pizzica(corde[i].nota); vai(a.hash); }; a.onpointerenter = () => indica(i);
      a.onpointerleave = e => { if (e.pointerType === 'mouse') indica(-1); }; a.onfocus = () => { if (tastiera) indica(i); }; a.onblur = () => { if (tastiera) indica(-1); };
    });
    $('nome').onclick = e => { if (spento) return; e.preventDefault(); if (meta) vai('#inizio'); };
    $('invito').onclick = () => vai('#aperto'); $('indietro').onclick = indietro;
    $('salta').onclick = () => { if (voglio === 'prato') { porta(0); t = meta; pezzi.posa(t); } else if (sala) { t = meta; porta(TUTTO); gia = true; } mostra(); sopra = ultimo; };
    addEventListener('pointerdown', () => { tastiera = false; }, true);
    addEventListener('keydown', e => { if (e.key !== 'Escape') tastiera = true; else if (!spento && !e.repeat) { if (biglietto.attivo) biglietto.via(); else if (foglio.inMano) posaFoglio(); else if (inSala() && scelto) { if (scelto.stato === 'davanti') spartiti.riponi(scelto); else zitta(); } else if (libera() && (voluta.zoom || voluta.giro || voluta.alza)) Object.assign(voluta, { giro: 0, alza: 0, zoom: 0, lato: 0 }); else if (meta) indietro(); }
      if (spento || !libera() || !fermo() || e.ctrlKey || e.metaKey || e.altKey) return; const passo = innerHeight * .09, d = { ArrowLeft: [passo, 0], ArrowRight: [-passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] }[e.key];
      if (d) { gira(...d); e.preventDefault(); } else if (e.key === '+' || e.key === '-') ingrandisci(e.key === '+' ? .12 : -.12, innerWidth / 2, innerHeight / 2); }, true);
    // barra spaziatrice: il pedale destro, finche' la si tiene (non quando serve a premere un pulsante)
    addEventListener('keydown', e => { if (e.code !== 'Space' || spento || !libera() || !fermo() || e.target.closest?.('a, button')) return; e.preventDefault(); if (!e.repeat) pedali.tieni('destro', true); });
    addEventListener('keyup', e => { if (e.code === 'Space') pedali.tieni('destro', false); });
    addEventListener('popstate', () => { tornando = false; if (!spento) arriva(); });

    // ------------------------------------------------ ogni fotogramma
    const insegue = (a, b, dt, v) => poco.matches ? b : a + (b - a) * (1 - Math.exp(-dt * v));
    const metti = (e, x, y) => { e.style.transform = `translate(${x}px, ${y}px)`; };
    function inquadratura() {
      const v = avvicina(inquadra(stato(t).arrivo, cam.aspect), vista); cam.position.set(...v.camera); cam.lookAt(...v.guarda);
      cam.setViewOffset(cam.aspect, 1, v.sposta[0] * cam.aspect, v.sposta[1], cam.aspect, 1); cam.updateMatrixWorld(); return v;
    }
    const alto = new THREE.Vector3();
    const TURNO = 2.4, PAUSA = 2.6, soli = new Set(); let turno = -1;            // una stanza per volta, poi una pausa; soli: tasti che si stanno muovendo da soli
    // dopo un po' di quiete i tasti di una stanza si abbassano da soli e la sua corda si accende; con le animazioni ridotte affiora invece il nome
    function suggerisci() {                                                    // che stanza sta suggerendo adesso, -1 nessuna
      const cerca = !esecutore.suona && meta && fermo() && stanza < 0 && puntata < 0 && !dita.size && !trovate && !daVicino() && quiete > ATTESA;
      const s = (quiete - ATTESA) % (4 * TURNO + PAUSA), i = cerca && s < 4 * TURNO ? Math.floor(s / TURNO) : -1, k = i < 0 ? 0 : s - i * TURNO;
      if (i !== turno) { turno = i; if (i >= 0) colpita[i] = ora; }
      for (let j = 0; j <= 2 * ZONA; j++) if (i >= 0 && !poco.matches && k > j * .09 && k < j * .09 + .3) { const n = corde[i].nota - ZONA + j; if (!soli.has(n)) { soli.add(n); premi(n, .24); } }
      for (const n of soli) { const j = i < 0 ? -1 : n - corde[i].nota + ZONA; if (j < 0 || j > 2 * ZONA || k > j * .09 + .3) { soli.delete(n); if (![...dita.values()].includes(n)) lascia(n); } }
      return { i, nome: poco.matches && k > .2 && k < TURNO - .5 ? i : -1 };
    }
    let scritto = null;
    function titolo() {                                                         // il titolo compare piccolo sotto lo spartito sfiorato
      const f = fermo() && scelto?.stato !== 'davanti' && spartiti.sopra?.stato === 'posato' ? spartiti.sopra : null, e = $('titolo'); e.classList.toggle('vivo', !!f); if (!f) return;
      if (scritto !== f) { scritto = f; e.replaceChildren(f.brano.titolo, Object.assign(document.createElement('span'), { textContent: f.brano.autore })); } const [x, y] = spartiti.etichetta(f), m = e.offsetWidth / 2 + 12; metti(e, Math.min(innerWidth - m, Math.max(m, x)), Math.min(innerHeight - e.offsetHeight - 12, y + 10));
    }
    function segni(sugg) {                                                     // il cerchio a scena chiusa e i nomi
      if (!meta) { const [x, y] = schermo(pannello); metti($('invito'), x, y); $('invito').classList.toggle('vivo', quiete > ATTESA && !daVicino()); }
      voci.forEach((a, i) => {
        const vivo = i === puntata && !!meta && fermo(), accenno = !vivo && i === sugg.nome; a.classList.toggle('scelta', vivo); a.classList.toggle('accenno', accenno); if (!vivo && !accenno) return;
        const [x] = schermo(corde[i].cima), [, y] = schermo(alto.set(corde[i].cima.x, 1.36, corde[i].cima.z)), m = a.offsetWidth / 2 + 8; metti(a, Math.min(innerWidth - m, Math.max(m, x)), y);
      });
    }
    function passo(dt) {
      let mossa = 0; for (const k in vista) { const q = insegue(vista[k], voluta[k], dt, trascina && libere.size ? 14 : 6); mossa += Math.abs(q - vista[k]); vista[k] = Math.abs(q - voluta[k]) < 1e-5 ? voluta[k] : q; } if (mossa > 1e-4 && ultimo && !libere.size && !dita.size) sopra = ultimo;      // la scena si e' mossa sotto il cursore
      guarda(); ora += dt; quiete = pagina.classList.contains('carica') ? 0 : quiete + dt; const u = prato.uniformi, p = pellicola.uniformi;
      if (t !== meta && !passa) { quiete = 0; const era = t; t = t < meta ? Math.min(meta, t + dt) : Math.max(meta, t - dt * 1.5); voce.apri(era, t, t < era ? 1.5 : 1); pezzi.posa(t, t < era); if (t === meta) { mostra(); sopra = ultimo; } }            // arrivati: si riguarda cosa c'e' sotto il cursore, anche se e' fermo
      const arrivo = voglio === 'sala' ? TUTTO : 0;
      if (passa !== arrivo && (t === meta || !arrivo)) {                       // se la sala non e' ancora pronta il pianoforte aspetta nel bianco
        const prima = fermo(), p = arrivo ? Math.min(sala ? TUTTO : Math.max(passa, SCAMBIO), passa + (poco.matches ? 99 : dt * (gia ? 1.5 : 1))) : Math.max(0, passa - (poco.matches ? 99 : dt * RITORNO)); quiete = 0; if (p !== passa) porta(p); if (p === TUTTO) gia = true; if (fermo() !== prima) { mostra(); sopra = ultimo; }
      }
      const sugg = suggerisci(), s = stato(t), b = passo3d.bianco; dentro = insegue(dentro, stanza > SALA ? 1 : 0, dt, 2.6);
      forza.forEach((f, i) => { const viva = puntata >= 0 ? puntata : stanza >= 0 ? stanza : sugg.i; forza[i] = insegue(f, passa > .85 || passa > 0 && i !== viva ? 0 : viva < 0 ? 1.2 : i === viva ? 2 : .35, dt, 5); });
      const v = inquadratura(), d = Math.hypot(...v.camera.map((q, i) => q - v.guarda[i]));
      if (!poco.matches) u.tempo.value += dt; u.vento.value = (1 - .65 * s.arrivo) * (1 - .8 * biglietto.quiete); if (!poco.matches) p.tempo.value = ora; p.sfoco.value = s.arrivo + (.22 - s.arrivo) * b; p.fuoco.value.set(Math.max(.05, d - 1.35 - 1.25 * b), d + 1.1); const inMano = inSala() ? spartiti.mano : Math.max(foglio.mano, biglietto.mano); if (inMano > .001) p.fuoco.value.x += (.1 - p.fuoco.value.x) * inMano;        // il foglio in mano e' vicino, ma resta a fuoco
      esecutore.passo(dt); pedali.passo(dt); tasti.passo(dt);
      if (inSala()) {
        if (attesaBrano > 0 && (attesaBrano -= dt) <= 0 && scelto) esecutore.parti(scelto.brano);
        const era = apreLeggio; apreLeggio = poco.matches ? +spartiti.leggio : stringi(0, 1, apreLeggio + (spartiti.leggio ? dt : -dt) / .8); if (era !== apreLeggio) leggio.posa(apreLeggio);
        if (toccato) spartiti.sopra = toccato; spartiti.passo(dt, { vicino: vista.zoom }); sala.passo(dt, { suona: esecutore.suona || attesaBrano > 0, fermo: poco.matches }); if (spartiti.mosso) renderer.shadowMap.needsUpdate = true; titolo();
      } else foglio.passo(dt, { libero: fermo() && stanza < 0 && quiete > 0, tenuto: sulFoglio, vicino: vista.zoom, apertura: s.arrivo, svela: 1 - stringi(0, 1, (passa - .35) / .9) }); biglietto.passo(dt, { vicino: vista.zoom, apertura: s.arrivo });
      luce = insegue(luce, esecutore.suona ? 0 : 1, dt, 3); tasti.luce(luce);        // mentre suona uno spartito nessuna corda si colora
      pezzi.vela(t, i => forza[i] * luce, i => colpita[i] === null ? t - ACCENSIONE(i) : ora - colpita[i]);
      if (!inSala()) $('titolo').classList.remove('vivo'); { const e = (1.04 - .2 * s.buio) * (1 - .22 * dentro); renderer.toneMappingExposure = e + (1 - e) * b; u.bianco.value = 1.75 / renderer.toneMappingExposure; } segni(sugg); vento.passo(dt, prato.folata, (1 - .45 * s.arrivo) * (voce.suona || esecutore.suona ? .6 : 1) * (1 - .9 * biglietto.quiete) * (1 - stringi(0, 1, passa / 1.9)));            // nel bianco c'e' silenzio; il vento lascia spazio alle note
      if (gruppi.aggiorna()) renderer.shadowMap.needsUpdate = true;
      renderer.info.reset(); pellicola.disegna(mondo);
    }
    // se il computer fatica: meno fili d'erba e meno punti, un gradino per volta, senza toccare il pianoforte
    let prima = performance.now(), lenti = [], gradini = 0; let tutti; riseminato = () => { tutti = prato.erba.map(m => m.geometry.instanceCount); dirada(); };
    const dirada = () => prato.erba.forEach((m, i) => { m.geometry.instanceCount = Math.round(tutti[i] * [.86, .68, .85, 1][i] ** gradini); });      // vicino al pianoforte resta fitta
    function alleggerisci(ms) {
      if (ms > 250 || gradini === 4 || quiete + t < 1) return; lenti.push(ms); if (lenti.length < 15 || lenti.reduce((a, b) => a + b) < 1100) return;
      const meta = lenti.sort((a, b) => a - b)[lenti.length >> 1]; lenti = []; if (meta < 20) return;
      gradini++; dirada(); densita = .9 ** gradini; misura();
    }
    riseminato();
    // dietro il caricamento si prova gia' tutto, anche il pianoforte aperto: cosi' dopo non ci sono scatti
    caricamento.a(.86); await pellicola.prepara([gruppi.insieme, prato.insieme, corde[0].veli[0]], mondo); if (spento) return; caricamento.a(.93); await Promise.race([foglio.pronto.catch(() => {}), new Promise(r => setTimeout(r, 3000))]); await pellicola.prepara([foglio.insieme, biglietto.insieme], mondo); if (spento) return;
    t = meta = DURATA; pezzi.posa(t); passo(0); await respiro(); if (spento) return; t = meta = 0; pezzi.posa(0); if (location.hash === voci[SALA].hash) await preparaSala(); if (spento) return; arriva(true); passo(0);
    renderer.setAnimationLoop(() => { const adesso = performance.now(), ms = adesso - prima; prima = adesso; passo(Math.min(.12, ms / 1000)); alleggerisci(ms); });
    voce.prepara(); caricamento.pronto().then(() => { if (spento) return; pagina.classList.remove('carica'); mostra(); setTimeout(() => { if (!spento) preparaSala().catch(e => console.warn('sala:', e)); }, 4000); });      // la sala si prepara dopo, mentre si guarda il prato
    window.controllo = { renderer, mondo, cam, tasti, pezzi, corde, prato, pellicola, davanti, schermo, passo, tocca, quale, tastoSotto, get t() { return t; }, get dove() { return qui(); }, get puntata() { return puntata; }, get quiete() { return quiete; }, suggerisci, audio, voce, pedali, foglio, biglietto, orecchio, suona, esecutore, raccogli, posaFoglio, get sala() { return sala; }, get spartiti() { return spartiti; }, get scelto() { return scelto; }, get luogo() { return luogo; }, get passa() { return passa; }, porta, scegli, zitta, finito, leggio, altezza, sole, vista, voluta, get gradini() { return gradini; } };
  }
}
