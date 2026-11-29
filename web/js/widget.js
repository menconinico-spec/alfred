// Widget di Alfred: finestra piccola sempre aperta con la giornata. Stesso accesso della pagina principale.
// Tre misure (piccola, media, grande) con i pulsanti − e +, oppure trascinando i bordi: misura e posizione si ricordano.
// Cosa mostra: ora e completamento, prossimo impegno, attività di oggi per priorità, rimaste indietro,
// abitudini di oggi (con spunta), impegni in calendario, ore della settimana per progetto.

import { h } from './ui.js';
import { sb, S, caricaTutto, alCambio } from './archivio.js';
import { svuotaEventi } from './google.js';
import { giornoRoma, giornoTesto, oraTesto, intervalloTesto } from './fuso.js';
import {
  datiDiOggi, anello, listaDaFare, listaIndietro, impegniDiOggi, listaImpegni, abitudiniDiOggi, orePerProgetto, prossimo, traQuanto,
} from './viste/oggi.js';

const radice = document.getElementById('widget');
const MISURE = [['piccola', 340, 470], ['media', 420, 720], ['grande', 840, 760]];
const CHIAVE_FINESTRA = 'alfred-widget-finestra';
let impegni = null, erroreImpegni = null, ultimoCarico = 0;

// ---------- misura e posizione della finestra ----------
function ricordaFinestra() {
  localStorage.setItem(CHIAVE_FINESTRA, JSON.stringify({ l: window.outerWidth, a: window.outerHeight, x: window.screenX, y: window.screenY }));
}
function ripristinaFinestra() {
  const s = JSON.parse(localStorage.getItem(CHIAVE_FINESTRA) || 'null');
  try {
    if (s) { window.resizeTo(s.l, s.a); window.moveTo(s.x, s.y); } else window.resizeTo(MISURE[1][1], MISURE[1][2]);
  } catch { /* in una scheda normale del browser la misura non si può cambiare: nessun problema */ }
}
function cambiaMisura(passo) {
  const l = window.outerWidth;
  let i = MISURE.findIndex(([, ml]) => l <= ml + 20);
  if (i < 0) i = MISURE.length - 1;
  const [, nl, na] = MISURE[Math.max(0, Math.min(MISURE.length - 1, i + passo))];
  window.resizeTo(nl, na);
  setTimeout(() => { ricordaFinestra(); disegna(); }, 150);
}
let attesaMisura;
window.addEventListener('resize', () => { clearTimeout(attesaMisura); attesaMisura = setTimeout(() => { ricordaFinestra(); disegna(); }, 300); });
window.addEventListener('beforeunload', ricordaFinestra);
setInterval(() => { // la posizione non ha un evento proprio: si controlla ogni tanto
  const s = JSON.parse(localStorage.getItem(CHIAVE_FINESTRA) || 'null');
  if (s && (s.x !== window.screenX || s.y !== window.screenY)) ricordaFinestra();
}, 5000);

// ---------- dati ----------
const apriAlfred = (percorso = '') => window.open(`./${percorso}`, '_blank');

function leggiImpegni() {
  impegniDiOggi((voci, errore) => { impegni = voci; erroreImpegni = errore; disegna(); });
}

async function aggiorna(forzato = false) {
  if (!forzato && Date.now() - ultimoCarico < 290000) return;
  ultimoCarico = Date.now();
  try { await caricaTutto(); } catch { /* resta visibile l'ultima copia */ }
  svuotaEventi();
  leggiImpegni();
}

function disegna() {
  if (!S.caricato) return;
  const adesso = new Date();
  const d = datiDiOggi(adesso);
  const ab = abitudiniDiOggi(adesso);
  const pros = impegni ? prossimo(impegni, adesso) : null;
  const larghezza = window.innerWidth;
  const grande = larghezza >= 700;

  const testa = h('header', { class: 'w-testa' },
    h('div', { class: 'w-ora' }, h('strong', {}, oraTesto(adesso)), h('small', {}, giornoTesto(giornoRoma(adesso)))),
    h('div', { class: 'w-anelli' }, anello('Oggi', d.giorno), anello('Settimana', d.settimana)),
    h('div', { class: 'w-comandi' },
      h('button', { 'aria-label': 'Rimpicciolisci', title: 'Rimpicciolisci', onclick: () => cambiaMisura(-1) }, '−'),
      h('button', { 'aria-label': 'Ingrandisci', title: 'Ingrandisci', onclick: () => cambiaMisura(1) }, '+'),
      h('button', { 'aria-label': 'Aggiorna', title: 'Aggiorna', onclick: () => aggiorna(true) }, '↻'),
      h('button', { 'aria-label': 'Apri Alfred', title: 'Apri Alfred', onclick: () => apriAlfred() }, '↗')));

  const sezione = (titolo, contenuto, classe = '') => h('section', { class: `w-sezione ${classe}` }, h('h2', {}, titolo), contenuto);
  const prossimoEl = sezione('Prossimo impegno', pros
    ? h('div', { class: 'w-prossimo', style: `--colore:${pros.colore}` }, h('strong', {}, pros.titolo),
      h('small', {}, `${intervalloTesto(pros.inizio, pros.fine)} · ${traQuanto(pros.inizio, adesso)}`))
    : h('p', { class: 'vuoto-riepilogo' }, impegni ? 'Nient\'altro in calendario oggi.' : 'Leggo il calendario…'));
  const daFare = sezione(`Da fare oggi${d.daFare.length ? ` · ${d.daFare.length}` : ''}`, listaDaFare(d.daFare, { massimo: grande ? 12 : 6, alClic: () => apriAlfred('#/matrice') }), 'w-dafare');
  const indietro = sezione(`Rimaste indietro${d.indietro.length ? ` · ${d.indietro.length}` : ''}`, listaIndietro(d.indietro, { massimo: grande ? 8 : 4, alClic: () => apriAlfred('#/matrice') }), 'w-indietro');
  const abitudini = sezione(`Abitudini · ${ab.totale ? `${ab.fatte} su ${ab.totale}` : 'nessuna oggi'}`, ab.el, 'w-abitudini');
  const giornata = sezione('In calendario oggi', impegni
    ? [listaImpegni(impegni, adesso), erroreImpegni ? h('p', { class: 'vuoto-riepilogo' }, `Eventi di Google non disponibili: ${erroreImpegni}`) : null]
    : h('p', { class: 'vuoto-riepilogo' }, 'Leggo il calendario…'), 'w-giornata');
  const ore = sezione('Ore della settimana', orePerProgetto(adesso), 'w-ore');

  radice.replaceChildren(h('div', { class: `w-griglia ${grande ? 'grande' : ''}` },
    testa,
    h('div', { class: 'w-colonna' }, prossimoEl, daFare, abitudini, indietro),
    h('div', { class: 'w-colonna' }, giornata, ore),
    S.errore ? h('p', { class: 'w-errore' }, S.errore) : null));
}

// ---------- avvio ----------
async function avvia() {
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    radice.replaceChildren(h('div', { class: 'w-accesso' }, h('h1', {}, 'Alfred'),
      h('p', {}, 'Per vedere il widget accedi prima ad Alfred in questo browser.'),
      h('button', { class: 'primario', onclick: () => apriAlfred() }, 'Apri Alfred')));
    return;
  }
  ripristinaFinestra();
  try { await caricaTutto(); } catch (e) { radice.replaceChildren(h('p', { class: 'w-errore' }, e.message)); return; }
  ultimoCarico = Date.now();
  alCambio(disegna);
  disegna();
  leggiImpegni();
}

setInterval(() => { if (document.visibilityState === 'visible') disegna(); }, 30000); // ora e «tra quanto»
setInterval(() => aggiorna(true), 300000); // dati ogni cinque minuti
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') aggiorna(); });
setInterval(() => { if (document.visibilityState === 'visible' && S.caricato) { svuotaEventi(); leggiImpegni(); } }, 120000); // eventi ogni due minuti

avvia();
