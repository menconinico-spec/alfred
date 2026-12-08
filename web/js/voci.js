// Voce registrata di Alfred (ElevenLabs) nella pagina, sul Mac e sull'iPhone.
// I file stanno nello spazio privato dell'archivio (cartella dell'utilizzatore, li carica voci/carica_voci.mjs):
// non sono nel codice pubblico. Se un file manca la pagina non usa voci meccaniche: resta il testo scritto.

import { sb } from './archivio.js';

/** Complimenti per un titolo nuovo: il testo N corrisponde al file complimento-N.mp3. */
export const COMPLIMENTI = [
  'Complimenti Signore, nuovo titolo conquistato. La costanza la sta trasformando.',
  'Eccellente, Signore. Un altro gradino salito: continui così.',
  'Signore, oggi ha alzato l\'asticella. Ne vado fiero.',
  'Nuovo titolo, Signore. La disciplina sta dando i suoi frutti.',
  'Bravo Signore. Un passo alla volta, sta diventando la persona che ha deciso di essere.',
  'Traguardo raggiunto, Signore. Se lo goda, e poi torniamo al lavoro.',
  'Magnifico, Signore. Le abitudini fanno il carattere, e il suo si vede.',
  'Signore, un nuovo titolo porta il suo nome. Avanti verso il prossimo.',
  'Ottimo lavoro, Signore. La promessa fatta a se stesso è stata mantenuta.',
  'Complimenti, Signore. Pochi arrivano fin qui: lei sì.',
];
/** Frasi del pomodoro: file pomodoro-inizio.mp3 e pomodoro-fine.mp3; dal secondo della sequenza pomodoro-ripartenza.mp3 (se c'è). */
export const FRASE_INIZIO_POMODORO = 'Inizio del tempo, buon lavoro in focus.';
export const FRASE_FINE_POMODORO = 'Fine del tempo: riposati, bevi, prendi aria e luce, muoviti. Niente telefono.';
/** File del saluto per fascia del giorno (come in Alfred.app). */
export const FILE_SALUTO = { mattina: 'buongiorno.mp3', pomeriggio: 'buon-pomeriggio.mp3', sera: 'buonasera.mp3' };

const disponibili = new Set();
const copie = new Map(); // nome → indirizzo del file già scaricato
let utente = null;
let lettore = null;
// Un attimo di silenzio, per «sbloccare» il lettore al primo tocco (Safari su iPhone suona solo dopo un gesto).
const SILENZIO = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA'; // 0,05 secondi di silenzio

const elemento = () => { if (!lettore) { lettore = new Audio(); lettore.preload = 'auto'; } return lettore; };

/** Legge l'elenco dei file registrati (una volta, dopo l'accesso). Senza file o senza rete resta vuoto. */
export async function preparaVoci() {
  try {
    const { data: { session } } = await sb.auth.getSession();
    utente = session?.user?.id || null;
    if (!utente) return;
    const { data } = await sb.storage.from('voci').list(utente, { limit: 100 });
    disponibili.clear();
    for (const f of data || []) disponibili.add(f.name);
  } catch { /* senza voci registrate la pagina resta solo scritta */ }
}

/** C'è il file registrato? */
export const haVoce = (nome) => disponibili.has(nome);

/** Al primo tocco sulla pagina il lettore viene «sbloccato», così potrà suonare anche più tardi (fine del pomodoro, titolo nuovo). */
export function sbloccaAlPrimoTocco() {
  const sblocca = () => {
    const a = elemento();
    if (!a.src) { a.src = SILENZIO; a.play().then(() => a.pause()).catch(() => {}); }
    try { contesto = contesto || new (window.AudioContext || window.webkitAudioContext)(); contesto.resume?.(); } catch { /* senza audio */ }
  };
  window.addEventListener('pointerdown', sblocca, { once: true, capture: true });
}

/** Fa sentire un file registrato. Vero se è partito; falso se manca, non si scarica o il browser lo blocca. */
export async function suonaVoce(nome) {
  if (!haVoce(nome) || !utente) return false;
  try {
    let indirizzo = copie.get(nome);
    if (!indirizzo) {
      const { data, error } = await sb.storage.from('voci').download(`${utente}/${nome}`);
      if (error) throw error;
      indirizzo = URL.createObjectURL(data);
      copie.set(nome, indirizzo);
    }
    const a = elemento();
    a.pause();
    a.src = indirizzo;
    await a.play();
    return true;
  } catch { return false; }
}

let contesto = null;
/** Rintocco breve (senza file): segnala inizio e fine del pomodoro quando manca la voce registrata. */
export function rintocco() {
  try {
    contesto = contesto || new (window.AudioContext || window.webkitAudioContext)();
    contesto.resume?.();
    const t = contesto.currentTime;
    for (const [frequenza, ritardo] of [[880, 0], [1318.5, 0.18]]) {
      const o = contesto.createOscillator(), v = contesto.createGain();
      o.type = 'sine'; o.frequency.value = frequenza;
      v.gain.setValueAtTime(0.0001, t + ritardo);
      v.gain.exponentialRampToValueAtTime(0.25, t + ritardo + 0.02);
      v.gain.exponentialRampToValueAtTime(0.0001, t + ritardo + 1.2);
      o.connect(v).connect(contesto.destination);
      o.start(t + ritardo); o.stop(t + ritardo + 1.3);
    }
  } catch { /* senza audio: resta la frase scritta */ }
}

/** Il prossimo complimento (a rotazione, ricordata sul dispositivo): { indice, testo, file }. */
export function prossimoComplimento() {
  const i = (Number(localStorage.getItem('alfred-complimento')) || 0) % COMPLIMENTI.length;
  localStorage.setItem('alfred-complimento', String(i + 1));
  return { indice: i, testo: COMPLIMENTI[i], file: `complimento-${i + 1}.mp3` };
}
