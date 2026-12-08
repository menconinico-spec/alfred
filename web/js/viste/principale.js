// Schermata principale in stile Jarvis: cervello digitale animato al centro, la giornata a sinistra,
// le cartelle dei progetti a destra. Si apre a ogni apertura di Alfred senza una pagina precisa nell'indirizzo
// (Alfred.app, l'icona sul telefono, il segnalibro) e dal marchio «Alfred» della barra laterale.
// Clic sul cervello: la gestione (le pagine di sempre). Clic su una cartella: quel progetto.
// In basso a sinistra il pulsante «Configura Alfred» (voce, tono, saluto: js/viste/configura.js).
// Voce e musica: aperta da Alfred.app le suona il Mac; altrove la pagina parla solo dopo un tocco. La pagina non suona musica.

import { h } from '../ui.js';
import { S, attivitaDelProgetto } from '../archivio.js';
import { partiRoma, giornoRoma, aggiungiGiorni, giornoTesto, oraTesto } from '../fuso.js';
import { fasciaAccoglienza } from '../riepilogo.js';
import { haVoce, suonaVoce, FILE_SALUTO } from '../voci.js';
import { eAperta, blocchiFuturi } from '../stato.js';
import { datiDiOggi, anello, listaDaFare, listaIndietro, impegniDiOggi, listaImpegni, abitudiniDiOggi } from './oggi.js';
import { apriAttivita, colore } from './attivita.js';
import { daApp, parla } from './voce.js';
import { avviaCervello } from './cervello.js';
import { apriConfigura } from './configura.js';
import { fasciaMacro } from './macro_obiettivi.js';
import { fraseSchermataPrincipale } from './frasi.js';

let aperta = null; // stato della schermata mentre è aperta

/** Vero se l'indirizzo non indica una pagina precisa (#/qualcosa): allora all'apertura si mostra la schermata principale. */
export function principaleDovuta(hash = location.hash) {
  return !/^#\/[^/]/.test(hash);
}

const DATA = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long' });
const dataLunga = (d) => DATA.format(d).replace(/^./, (c) => c.toUpperCase());

/** 'oggi alle 15:00', 'domani alle 9:30', 'mer 9 dic alle 10:00' */
function quando(istante, adesso) {
  const g = giornoRoma(istante), oggi = giornoRoma(adesso);
  const giorno = g === oggi ? 'oggi' : g === aggiungiGiorni(oggi, 1) ? 'domani' : giornoTesto(g);
  return `${giorno} alle ${oraTesto(istante)}`;
}

/** Cartella di un progetto: attività aperte e la prossima cosa in programma. */
function cartella(p, i, anima, futuri, adesso) {
  const aperte = attivitaDelProgetto(p.id).filter(eAperta);
  const ids = new Set(aperte.map((a) => a.id));
  const blocco = futuri.find((b) => ids.has(b.attivita_id));
  const oggi = giornoRoma(adesso);
  let prossima = 'niente in programma';
  if (blocco) prossima = `${aperte.find((a) => a.id === blocco.attivita_id).titolo} · ${quando(blocco.inizio, adesso)}`;
  else {
    const s = aperte.filter((a) => a.scadenza && a.scadenza >= oggi).sort((x, y) => x.scadenza.localeCompare(y.scadenza))[0];
    if (s) prossima = `${s.titolo} · scade ${s.scadenza === oggi ? 'oggi' : giornoTesto(s.scadenza)}`;
  }
  const el = h('button', {
    class: `pr-cartella ${anima ? 'pr-vola' : ''}`,
    style: `--colore:${colore(p)};${anima ? `--ritardo:${(0.35 + i * 0.13).toFixed(2)}s` : ''}`,
    onclick: () => esci({ progetto: p.id, cartella: el }),
  },
  h('span', { class: 'pr-linguetta', 'aria-hidden': 'true' }),
  h('span', { class: 'pr-cartella-nome' }, h('span', { class: 'pr-pallino', 'aria-hidden': 'true' }), p.nome),
  h('span', { class: 'pr-cartella-dati' }, aperte.length === 1 ? '1 attività aperta' : `${aperte.length} attività aperte`),
  h('small', {}, `Prossima: ${prossima}`));
  return el;
}

/** Riempie le due colonne con i dati dell'archivio. La prima volta i pezzi entrano animati, poi si aggiornano e basta. */
function riempi() {
  const a = aperta;
  if (!a || a.inUscita) return;
  if (!S.caricato) {
    a.sinistra.replaceChildren(h('p', { class: 'pr-attesa' }, S.errore || 'Carico la tua giornata…'));
    a.destra.replaceChildren();
    return;
  }
  const anima = !a.riempita;
  a.riempita = true;
  const adesso = new Date();
  const pezzo = (el, i) => {
    if (anima) { el.classList.add('pr-entra'); el.style.setProperty('--ritardo', `${(0.15 + i * 0.14).toFixed(2)}s`); }
    return el;
  };
  const d = datiDiOggi(adesso), ab = abitudiniDiOggi(adesso);
  if (!a.impegni) {
    const zona = h('div', {}, h('p', { class: 'vuoto-riepilogo' }, 'Leggo il calendario…'));
    a.impegni = zona;
    impegniDiOggi((voci, errore) => zona.replaceChildren(...[listaImpegni(voci, adesso),
      errore ? h('p', { class: 'vuoto-riepilogo' }, `Eventi di Google non disponibili: ${errore}`) : null].filter(Boolean)), adesso);
  }
  const vaiA = (att) => { chiudi(); apriAttivita(att.id); };
  const scorri = a.sinistra.scrollTop;
  a.sinistra.replaceChildren(
    pezzo(h('p', { class: 'pr-etichetta' }, 'La tua giornata'), 0),
    pezzo(h('section', { class: 'pr-pannello pr-anelli', 'aria-label': 'Completamento' },
      anello('Oggi', d.giorno), anello('Settimana', d.settimana),
      h('div', { class: 'anello abitudini-cifra' }, h('strong', {}, ab.totale ? `${ab.fatte}/${ab.totale}` : '—'), h('small', {}, 'Abitudini'))), 1),
    pezzo(h('section', { class: 'pr-pannello' }, h('h2', {}, 'Da fare oggi'), listaDaFare(d.daFare, { alClic: vaiA })), 2),
    pezzo(h('section', { class: 'pr-pannello' }, h('h2', {}, 'Rimaste indietro'), listaIndietro(d.indietro, { alClic: vaiA })), 3),
    pezzo(h('section', { class: 'pr-pannello' }, h('h2', {}, 'In calendario oggi'), a.impegni), 4),
    pezzo(h('section', { class: 'pr-pannello' }, h('h2', {}, 'Abitudini di oggi'), ab.el), 5));
  a.sinistra.scrollTop = scorri;
  const macro = fasciaMacro({ alClic: () => { location.hash = '#/abitudini'; chiudi(); } });
  if (macro && anima) pezzo(macro, 1);
  a.fascia.replaceChildren(...(macro ? [macro] : []));
  const fr = fraseSchermataPrincipale();
  a.frase.replaceChildren(...(fr ? [fr] : []));
  a.radice.classList.toggle('con-macro', !!macro);
  const futuri = blocchiFuturi(S.blocchi, adesso).sort((x, y) => new Date(x.inizio) - new Date(y.inizio));
  a.destra.replaceChildren(
    pezzo(h('p', { class: 'pr-etichetta' }, 'Progetti'), 1),
    ...(S.progetti.length ? S.progetti.map((p, i) => cartella(p, i, anima, futuri, adesso)) : [h('p', { class: 'vuoto-riepilogo' }, 'Nessun progetto.')]));
}

/** Da chiamare quando l'archivio cambia: aggiorna la schermata se è aperta. */
export function aggiornaPrincipale() { riempi(); }

/** Chiude la schermata e lascia vedere la pagina sotto. */
function chiudi() {
  const a = aperta;
  if (!a) return;
  aperta = null;
  clearInterval(a.orologio);
  document.removeEventListener('keydown', a.tasto);
  window.speechSynthesis?.cancel?.();
  a.radice.classList.add('in-uscita');
  setTimeout(() => { a.cervello.ferma(); a.radice.remove(); }, 380);
}

/** Uscita animata: nel cervello (gestione) oppure dentro una cartella (progetto). */
function esci({ progetto = null, cartella: el = null } = {}) {
  const a = aperta;
  if (!a || a.inUscita) return;
  a.inUscita = true;
  if (progetto) {
    el?.classList.add('si-apre');
    location.hash = `#/progetto/${progetto}`;
    setTimeout(chiudi, 420);
  } else {
    a.cervello.entra();
    a.radice.classList.add('pr-zoom');
    setTimeout(chiudi, 620);
  }
}

export function apriPrincipale() {
  if (aperta) return;
  const adesso = new Date();
  const f = fasciaAccoglienza(partiRoma(adesso).ora);
  // La pagina parla solo dopo un tocco, mai se a parlare è già Alfred.app, mai di notte.
  const vocePagina = !daApp() && !!f.frase && 'speechSynthesis' in window;
  const ora = h('p', { class: 'pr-ora' });
  const segnaOra = () => { const x = new Date(); ora.textContent = `${dataLunga(x)} · ${oraTesto(x)}`; };
  segnaOra();
  const tela = h('canvas', { class: 'pr-tela', 'aria-hidden': 'true' });
  const nucleo = h('button', { class: 'pr-nucleo', 'aria-label': 'Entra nella gestione di Alfred', onclick: () => esci() });
  // La colonna di sinistra scorre; il pulsante «Configura Alfred» resta fermo in fondo.
  const sinistra = h('div', { class: 'pr-voci' });
  const configura = h('button', { class: 'pr-configura', onclick: () => apriConfigura({ alleImpostazioni: () => { location.hash = '#/dati'; chiudi(); } }) },
    h('span', { class: 'pr-configura-segno', 'aria-hidden': 'true' }, '⚙'), 'Configura Alfred');
  const destra = h('nav', { class: 'pr-destra', 'aria-label': 'Progetti' });
  const fascia = h('div', { class: 'pr-fascia' });
  const frase = h('div', { class: 'pr-frase-posto' });
  const radice = h('div', { class: 'principale', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Schermata principale di Alfred' },
    tela,
    h('div', { class: 'pr-griglia' },
      h('aside', { class: 'pr-sinistra', 'aria-label': 'La tua giornata' }, sinistra, configura),
      h('div', { class: 'pr-centro' },
        h('header', { class: 'pr-testa' },
          h('p', { class: 'pr-marchio' }, 'ALFRED'),
          h('h1', {}, f.saluto),
          ora,
          vocePagina ? h('button', { class: 'pr-ascolta', onclick: () => { if (haVoce(FILE_SALUTO[f.fascia])) suonaVoce(FILE_SALUTO[f.fascia]).then((ok) => { if (!ok) parla(f.frase); }); else parla(f.frase); } }, '▶ Ascolta Alfred') : null,
          frase),
        fascia,
        nucleo,
        h('p', { class: 'pr-suggerimento' }, 'Tocca il cervello per entrare nella gestione · tocca una cartella per aprire il progetto')),
      destra));
  const tasto = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) chiudi(); };
  document.body.append(radice);
  aperta = { radice, sinistra, destra, fascia, frase, riempita: false, impegni: null, inUscita: false, tasto,
    cervello: avviaCervello(tela, nucleo), orologio: setInterval(segnaOra, 15000) };
  document.addEventListener('keydown', tasto);
  riempi();
  // Le voci del browser a volte arrivano dopo: basta chiederle una volta perché siano pronte al tocco.
  if (vocePagina) window.speechSynthesis.getVoices?.();
}
