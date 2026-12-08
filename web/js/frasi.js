// Regole delle frasi del giorno e dei rimproveri di Alfred (passo 3b). Funzioni pure.
//
// Frasi: in web/frasi/<tema>.json (citazioni vere con autore e fonte; versetti con libro, capitolo e versetto),
// più quelle scritte dall'utilizzatore (tabella frasi_mie, solo nel suo archivio). Una frase per tema al giorno.
// Livelli: 1 sempre; 2 dal quarto gradino dell'area; 3 dal settimo (le più profonde si sbloccano salendo).
// Scelta: una preferita non vista da almeno 7 giorni torna per prima; altrimenti quella vista meno di recente
// (mai vista = prima di tutte, nell'ordine dell'elenco): chi è appena uscita riparte dal fondo.

import { aggiungiGiorni } from './fuso.js';
import { perGiorno, prevista, fatta } from './abitudini.js';

export const TEMI_FRASI = [['Corpo', 'corpo'], ['Mente', 'mente'], ['Spirito', 'spirito'], ['Business', 'business'], ['Produttività', 'produttivita']];
export const RITORNO_PREFERITA_GIORNI = 7;

/** Livello massimo di frase sbloccato dal gradino dell'area. */
export const livelloSbloccato = (gradino) => (gradino >= 7 ? 3 : gradino >= 4 ? 2 : 1);

/**
 * Frase del giorno per un tema.
 * frasi: elenco { id, livello } già del tema; preferite: Set di id; ultimaVolta: Map id → ultimo giorno in cui è uscita.
 */
export function scegli(frasi, { preferite = new Set(), ultimaVolta = new Map(), oggi, livello = 1 }) {
  const valide = frasi.filter((f) => (f.livello ?? 1) <= livello);
  if (!valide.length) return null;
  const quando = (f) => ultimaVolta.get(f.id) ?? '';
  const preferitaPronta = valide
    .filter((f) => preferite.has(f.id) && (!quando(f) || quando(f) <= aggiungiGiorni(oggi, -RITORNO_PREFERITA_GIORNI)))
    .sort((a, b) => quando(a).localeCompare(quando(b)))[0];
  if (preferitaPronta) return preferitaPronta;
  // La meno recente; a parità (mai uscite) vale l'ordine dell'elenco.
  return valide.reduce((m, f) => (quando(f) < quando(m) ? f : m), valide[0]);
}

/**
 * Rispetto degli ultimi giorni (oggi escluso: non è finito): volte fatte su volte richieste, per tutte le abitudini attive.
 * Volte a settimana: richieste in proporzione ai giorni (3 a settimana su 7 giorni = 3). Null se non c'è nulla da chiedere.
 */
export function rispettoRecente(abitudini, registrazioni, oggi, giorni = 7) {
  const dal = aggiungiGiorni(oggi, -giorni);
  let richieste = 0, fatte = 0;
  for (const ab of abitudini.filter((a) => !a.archiviata)) {
    const m = perGiorno(registrazioni, ab.id);
    if (ab.frequenza === 'volte_settimana') {
      let disponibili = 0, n = 0;
      for (let g = dal; g < oggi; g = aggiungiGiorni(g, 1)) { if (g < ab.inizio) continue; disponibili++; if (fatta(ab, m.get(g))) n++; }
      const chieste = Math.round(((ab.volte_settimana || 1) * disponibili) / 7);
      richieste += chieste; fatte += Math.min(n, chieste);
    } else {
      for (let g = dal; g < oggi; g = aggiungiGiorni(g, 1)) {
        if (!prevista(ab, g)) continue;
        richieste++;
        if (fatta(ab, m.get(g))) fatte++;
      }
    }
  }
  return richieste ? { fatte, richieste, percentuale: Math.round((fatte / richieste) * 100) } : null;
}

export const SOGLIA_DURO = 50;
export const SOGLIA_VOLGARE = 30;

/** Rimproveri, scelti dall'utilizzatore: duri sotto il 50%, volgari sotto il 30% negli ultimi 7 giorni. */
export const RIMPROVERI = {
  duro: [
    'Signore, questa settimana ha fatto meno della metà di quello che si era promesso. Le promesse a se stessi sono le prime da mantenere.',
    'Signore, la disciplina non va in vacanza. Lei sì, a quanto vedo. Rientri.',
    'Le abitudini non si costruiscono con le intenzioni, Signore. Si costruiscono con le spunte. E qui ne mancano parecchie.',
    'Signore, il titolo che vuole non arriverà da solo. Oggi è un buon giorno per smettere di rimandare.',
    'Mezzo impegno porta mezzi risultati, Signore. Lei non è nato per le mezze misure.',
    'Signore, mi permetta: così non si va da nessuna parte. Riprenda da una sola abitudine, oggi.',
  ],
  volgare: [
    'Che mi hai creato a fare se non mi utilizzi, stronzo?',
    'Signore, con rispetto parlando: si sta prendendo per il culo da solo. Si alzi e faccia quello che ha deciso.',
    'Meno del trenta per cento. Signore, così è una presa in giro. Muova il culo, adesso.',
    'Signore, le scuse non fanno muscoli, non pagano conti e non portano a Dio. Basta cazzate: una spunta, oggi.',
    'Ha deciso lei queste abitudini, Signore, non io. Quindi o le cancella, o smette di fare lo scansafatiche del cazzo.',
    'Signore, sta buttando nel cesso il lavoro dei giorni buoni. Ricominci adesso, non lunedì.',
  ],
};

/** Rimprovero del giorno (stesso per tutta la giornata), oppure null se va bene o non c'è da misurare. */
export function rimprovero(rispetto, oggi) {
  if (!rispetto) return null;
  const tono = rispetto.percentuale < SOGLIA_VOLGARE ? 'volgare' : rispetto.percentuale < SOGLIA_DURO ? 'duro' : null;
  if (!tono) return null;
  const elenco = RIMPROVERI[tono];
  const n = Number(oggi.replaceAll('-', '')) % elenco.length;
  return { tono, testo: elenco[n], ...rispetto };
}

/** Controllo di un elenco di frasi caricato da web/frasi/<tema>.json: restituisce gli errori trovati. */
export function controllaElenco(elenco, prefisso) {
  const errori = [];
  const visti = new Set(), testi = new Set();
  if (!Array.isArray(elenco)) return ['non è un elenco'];
  elenco.forEach((f, i) => {
    const dove = `#${i + 1} (${f?.id ?? 'senza id'})`;
    if (!f || typeof f !== 'object') { errori.push(`${dove}: non è una frase`); return; }
    if (typeof f.id !== 'string' || !f.id.startsWith(`${prefisso}-`)) errori.push(`${dove}: id deve iniziare con «${prefisso}-»`);
    if (visti.has(f.id)) errori.push(`${dove}: id ripetuto`);
    visti.add(f.id);
    for (const campo of ['testo', 'autore', 'fonte']) if (typeof f[campo] !== 'string' || !f[campo].trim()) errori.push(`${dove}: manca «${campo}»`);
    if (![1, 2, 3].includes(f.livello)) errori.push(`${dove}: livello deve essere 1, 2 o 3`);
    const chiave = String(f.testo || '').toLowerCase().replace(/[^a-zàèéìòù]/g, '');
    if (testi.has(chiave)) errori.push(`${dove}: frase ripetuta`);
    testi.add(chiave);
  });
  return errori;
}
