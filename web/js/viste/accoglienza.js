// Accoglienza in stile Jarvis: schermata animata, saluto a voce e riepilogo del giorno.
// Si apre da sola alla prima apertura della giornata su ogni dispositivo, oppure quando la apre Alfred.app.
// Voce e musica: aperta da Alfred.app (Mac) le suona l'app dal computer; altrove la pagina parla
// con la voce del dispositivo dopo un tocco (i browser non lasciano parlare una pagina senza un gesto). Niente musica dalla pagina.

import { h } from '../ui.js';
import { partiRoma, giornoRoma, giornoTesto, oraTesto } from '../fuso.js';
import { fasciaAccoglienza } from '../riepilogo.js';
import { datiDiOggi, anello, listaDaFare, listaIndietro, impegniDiOggi, listaImpegni, abitudiniDiOggi } from './oggi.js';
import { apriAttivita } from './attivita.js';

const CHIAVE_GIORNO = 'alfred-accoglienza';

// Aperta da Alfred.app? L'app passa ?app=mac (e &accoglienza=1 quando ha appena suonato il saluto).
const parametri = new URLSearchParams(location.search);
if (parametri.get('app') === 'mac') sessionStorage.setItem('alfred-da-app', 'mac');
const daApp = () => sessionStorage.getItem('alfred-da-app') === 'mac';
const chiestaDallApp = parametri.get('accoglienza') === '1';

/** Vero se l'accoglienza va mostrata ora: richiesta dall'app, oppure prima apertura di oggi su questo dispositivo. */
export function accoglienzaDovuta() {
  if (chiestaDallApp) return true;
  return localStorage.getItem(CHIAVE_GIORNO) !== giornoRoma(new Date());
}

function vocePreferita() {
  const voci = window.speechSynthesis?.getVoices?.() || [];
  const italiane = voci.filter((v) => /^it/i.test(v.lang));
  return ['Luca', 'Reed', 'Eddy', 'Rocko', 'Alice'].map((n) => italiane.find((v) => v.name.startsWith(n))).find(Boolean) || italiane[0] || null;
}

function parla(frase) {
  if (!frase || !('speechSynthesis' in window)) return false;
  const u = new SpeechSynthesisUtterance(frase);
  u.lang = 'it-IT'; u.rate = 0.95; u.pitch = 0.9;
  const v = vocePreferita(); if (v) u.voice = v;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

export function apriAccoglienza() {
  localStorage.setItem(CHIAVE_GIORNO, giornoRoma(new Date()));
  if (document.querySelector('.accoglienza')) return;
  const adesso = new Date();
  const f = fasciaAccoglienza(partiRoma(adesso).ora);
  // La pagina parla solo se non l'ha già fatto l'app e se non è notte.
  const vocePagina = !daApp() && !!f.frase && 'speechSynthesis' in window;
  const d = datiDiOggi(adesso);
  const ab = abitudiniDiOggi(adesso);

  const zonaImpegni = h('div', {}, h('p', { class: 'vuoto-riepilogo' }, 'Leggo il calendario…'));
  impegniDiOggi((voci, errore) => zonaImpegni.replaceChildren(...[listaImpegni(voci, adesso),
    errore ? h('p', { class: 'vuoto-riepilogo' }, `Eventi di Google non disponibili: ${errore}`) : null].filter(Boolean)), adesso);

  const chiudi = () => {
    window.speechSynthesis?.cancel?.();
    radice.classList.add('in-uscita');
    setTimeout(() => radice.remove(), 350);
    document.removeEventListener('keydown', tasto);
  };
  const tasto = (e) => { if (e.key === 'Escape') chiudi(); };
  const vaiA = (a) => { chiudi(); apriAttivita(a.id); };

  const riepilogo = h('div', { class: 'acc-riepilogo' },
    h('div', { class: 'acc-anelli' }, anello('Oggi', d.giorno), anello('Settimana', d.settimana),
      h('div', { class: 'anello abitudini-cifra' }, h('strong', {}, ab.totale ? `${ab.fatte}/${ab.totale}` : '—'), h('small', {}, 'Abitudini'))),
    h('section', { class: 'acc-pannello' }, h('h2', {}, 'Da fare oggi'), listaDaFare(d.daFare, { alClic: vaiA })),
    h('section', { class: 'acc-pannello' }, h('h2', {}, 'Rimaste indietro'), listaIndietro(d.indietro, { alClic: vaiA })),
    h('section', { class: 'acc-pannello' }, h('h2', {}, 'In calendario oggi'), zonaImpegni),
    h('section', { class: 'acc-pannello' }, h('h2', {}, 'Abitudini di oggi'), ab.el),
    h('div', { class: 'acc-azioni' }, h('button', { class: 'acc-entra', onclick: chiudi }, 'Entra in Alfred')));

  const mostraRiepilogo = () => radice.classList.add('con-riepilogo');
  const nucleo = h('button', {
    class: 'acc-nucleo', 'aria-label': vocePagina ? 'Tocca per ascoltare Alfred' : 'Mostra il riepilogo',
    onclick: () => { if (vocePagina) parla(f.frase); mostraRiepilogo(); },
  }, h('span', { class: 'anello-hud a1' }), h('span', { class: 'anello-hud a2' }), h('span', { class: 'anello-hud a3' }),
  h('span', { class: 'acc-marchio' }, 'ALFRED'));

  const radice = h('div', { class: 'accoglienza', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Benvenuto' },
    h('button', { class: 'acc-chiudi', 'aria-label': 'Chiudi', onclick: chiudi }, '✕'),
    h('div', { class: 'acc-testa' },
      nucleo,
      h('div', { class: 'acc-saluto' },
        h('h1', {}, `${f.saluto}.`),
        h('p', {}, f.frase ? f.frase.replace(`${f.saluto}, `, '').replace(/^./, (c) => c.toUpperCase()) : 'È tardi: niente voce né musica a quest\'ora.'),
        h('p', { class: 'acc-ora' }, `${giornoTesto(giornoRoma(adesso))} · ${oraTesto(adesso)}`),
        vocePagina ? h('button', { class: 'acc-ascolta', onclick: () => { parla(f.frase); mostraRiepilogo(); } }, '▶ Tocca per ascoltare Alfred') : null)),
    riepilogo);

  document.body.append(radice);
  document.addEventListener('keydown', tasto);
  if (!vocePagina) setTimeout(mostraRiepilogo, 900);
  // Le voci del browser a volte arrivano dopo: basta chiederle una volta perché siano pronte al tocco.
  window.speechSynthesis?.getVoices?.();
}
