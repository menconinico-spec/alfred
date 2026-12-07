// Voce di Alfred: scelta della voce e saluto parlato.
// Sul Mac, se la pagina è aperta da Alfred.app, la voce del saluto è quella dell'app: l'app passa l'elenco
// delle sue voci (?voci=[[identificativo, nome], …]&voce=<identificativo>) e la scelta torna all'app
// con l'indirizzo alfred-mac://voce?id=<identificativo> (con &prova=1 la fa solo ascoltare).
// Altrove la pagina parla con le voci del dispositivo; la scelta resta sul dispositivo (localStorage «alfred-voce»).

import { h } from '../ui.js';

const CHIAVE = 'alfred-voce';
const FRASE_PROVA = 'Buongiorno Signore, sono Alfred. Come posso esserti utile?';
const FRASE_SCELTA = 'Perfetto Signore. Da ora in poi parlerò con questa voce.';

// I parametri si leggono subito: la pagina li toglie dall'indirizzo appena partita.
const parametri = new URLSearchParams(location.search);
if (parametri.get('app') === 'mac') {
  sessionStorage.setItem('alfred-da-app', 'mac');
  if (parametri.get('voci')) sessionStorage.setItem('alfred-voci-app', parametri.get('voci'));
  if (parametri.get('voce')) sessionStorage.setItem('alfred-voce-app', parametri.get('voce'));
}

/** Vero se la pagina è stata aperta da Alfred.app sul Mac. */
export const daApp = () => sessionStorage.getItem('alfred-da-app') === 'mac';

/** Voci di Alfred.app, come le ha passate l'app: [{ id, nome }]. */
export function vociDellApp() {
  try {
    return JSON.parse(sessionStorage.getItem('alfred-voci-app') || '[]')
      .filter((v) => Array.isArray(v) && v.length === 2)
      .map(([id, nome]) => ({ id: String(id), nome: String(nome) }));
  } catch { return []; }
}

/** Fa parlare Alfred.app con una voce (prova) o le fa salvare la scelta. Chrome chiede il permesso di aprire l'app. */
function chiediAllApp(id, prova) {
  h('a', { href: `alfred-mac://voce?id=${encodeURIComponent(id)}${prova ? '&prova=1' : ''}` }).click();
}

export const vociItaliane = () => (window.speechSynthesis?.getVoices?.() || []).filter((v) => /^it/i.test(v.lang));
const nomeBreve = (v) => v.name.replace(/\s*\(.*\)\s*$/, '');

/** Voce scelta su questo dispositivo; altrimenti la migliore italiana disponibile. */
export function voceScelta() {
  const italiane = vociItaliane();
  const salvata = localStorage.getItem(CHIAVE);
  return italiane.find((v) => v.name === salvata)
    || ['Luca', 'Federica', 'Paola', 'Alice', 'Reed', 'Eddy'].map((n) => italiane.find((v) => v.name.startsWith(n))).find(Boolean)
    || italiane[0] || null;
}

/** La pagina parla (serve un gesto dell'utilizzatore: i browser non lasciano parlare una pagina da sola). */
export function parla(frase, voce = voceScelta()) {
  if (!frase || !('speechSynthesis' in window)) return false;
  const u = new SpeechSynthesisUtterance(frase);
  u.lang = 'it-IT'; u.rate = 0.95; u.pitch = 0.9;
  if (voce) u.voice = voce;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

function rigaVoce(nome, inUso, ascolta, scegli) {
  return h('li', { class: inUso ? 'in-uso' : '' },
    h('span', { class: 'voce-titolo' }, nome),
    inUso ? h('small', {}, 'in uso') : null,
    h('button', { onclick: ascolta, 'aria-label': `Ascolta la voce ${nome}` }, '▶ Ascolta'),
    inUso ? null : h('button', { class: 'primario', onclick: scegli, 'aria-label': `Scegli la voce ${nome}` }, 'Scegli'));
}

/** Riquadro «Voce di Alfred» della pagina Dati e collegamenti. */
export function riquadroVoce() {
  const zona = h('div', {});

  const partiApp = () => {
    const scelta = sessionStorage.getItem('alfred-voce-app');
    return [
      h('p', {}, 'La voce con cui Alfred.app ti saluta sul Mac alla prima apertura della giornata.'),
      h('ul', { class: 'lista-voci' }, vociDellApp().map((v) => rigaVoce(v.nome, v.id === scelta,
        () => chiediAllApp(v.id, true),
        () => { chiediAllApp(v.id, false); sessionStorage.setItem('alfred-voce-app', v.id); disegna(); }))),
      h('p', { class: 'nota' }, '«Ascolta» e «Scegli» fanno parlare Alfred.app: Chrome ti chiede il permesso di aprirla, rispondi di sì.'),
    ];
  };

  const partiDispositivo = () => {
    if (!('speechSynthesis' in window)) return [h('p', { class: 'nota' }, 'Questo browser non sa parlare: su questo dispositivo Alfred resta muto.')];
    const voci = vociItaliane();
    if (!voci.length) return [h('p', { class: 'nota' }, 'Nessuna voce italiana trovata su questo dispositivo.')];
    const attuale = voceScelta();
    return [
      h('p', {}, 'La voce con cui la pagina ti saluta su questo dispositivo, dopo un tocco sulla schermata di benvenuto. Ogni dispositivo ha le sue voci e ricorda la sua scelta.'),
      h('ul', { class: 'lista-voci' }, voci.map((v) => rigaVoce(nomeBreve(v) + (v.localService ? '' : ' (in rete)'), v.name === attuale?.name,
        () => parla(FRASE_PROVA, v),
        () => { localStorage.setItem(CHIAVE, v.name); parla(FRASE_SCELTA, v); disegna(); }))),
      /Mac/i.test(navigator.platform) ? h('p', { class: 'nota' }, 'Sul Mac il saluto del mattino lo fa Alfred.app: per sceglierne la voce apri Alfred dall\'icona Alfred.app e torna qui.') : null,
    ];
  };

  const disegna = () => zona.replaceChildren(...(daApp() && vociDellApp().length ? partiApp() : partiDispositivo()).filter(Boolean));
  // Le voci del browser a volte arrivano qualche istante dopo l'apertura.
  if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => { if (zona.isConnected) disegna(); };
  disegna();

  return h('section', { class: 'riquadro' },
    h('h2', {}, 'Voce di Alfred'),
    zona,
    h('p', { class: 'nota' }, 'Voci più naturali (per esempio Luca o Federica) si scaricano gratis dalle impostazioni del Mac o dell\'iPhone, nella parte dedicata ai contenuti letti ad alta voce.'));
}
