// Chiamate alla funzione riservata che parla con Google Calendar.
// La pagina non contatta mai Google direttamente e non possiede le sue chiavi.

import { CONFIG } from '../config.js';
import { sb, S, notifica, caricaTutto } from './archivio.js';

export const googleCollegato = () => !!S.sinc?.calendario_id;

export async function chiama(azione, parametri = {}) {
  const { data: { session } } = await sb.auth.getSession();
  let risposta;
  try {
    risposta = await fetch(`${CONFIG.url}/functions/v1/calendario`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session?.access_token || ''}`,
        apikey: CONFIG.chiavePubblica,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ azione, ...parametri }),
    });
  } catch {
    return fallisci('Rete non disponibile: Google Calendar non è stato raggiunto. Nessuna modifica al calendario.', 'rete');
  }
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) return fallisci(dati.errore || `Errore della funzione calendario (${risposta.status})`, dati.codice || 'ignoto');
  S.erroreGoogle = null;
  return dati;
}

function fallisci(messaggio, codice) {
  S.erroreGoogle = messaggio;
  notifica();
  const e = new Error(messaggio);
  e.codice = codice;
  throw e;
}

/** Recepisce le novità del calendario di prova e rilegge l'archivio. Restituisce l'elenco delle modifiche. */
export async function sincronizza() {
  const esito = await chiama('sincronizza');
  await caricaTutto();
  return esito;
}

const memoriaOccupati = new Map();

/** Orari occupati negli altri calendari (solo intervalli). Tenuti in memoria per due minuti. */
export async function occupati(da, a) {
  const chiave = `${da.toISOString()}|${a.toISOString()}`;
  const nota = memoriaOccupati.get(chiave);
  if (nota && Date.now() - nota.quando < 120000) return nota.dati;
  const dati = await chiama('occupato', { da: da.toISOString(), a: a.toISOString() });
  memoriaOccupati.set(chiave, { quando: Date.now(), dati });
  return dati;
}

const memoriaEventi = new Map();

/**
 * Eventi di tutti i calendari Google nel periodo (titoli compresi), solo da mostrare: non vengono salvati.
 * Tenuti in memoria per due minuti; `svuotaEventi()` li fa rileggere subito.
 */
export async function eventi(da, a) {
  const chiave = `${da.toISOString()}|${a.toISOString()}`;
  const nota = memoriaEventi.get(chiave);
  if (nota && Date.now() - nota.quando < 120000) return nota.dati;
  const dati = await chiama('eventi', { da: da.toISOString(), a: a.toISOString() });
  memoriaEventi.set(chiave, { quando: Date.now(), dati });
  return dati;
}

export function svuotaEventi() { memoriaEventi.clear(); memoriaOccupati.clear(); }

/**
 * Scrive (o aggiorna) in Google Calendar la routine di una scheda, come evento che si ripete.
 * Restituisce { conflitto: true } se nel frattempo l'evento è stato cambiato in Google: si riscrive solo con forza.
 */
export const scriviScheda = (schedaId, forza = false) => chiama('scrivi_scheda', { scheda_id: schedaId, forza });
/** Toglie dal calendario la routine di una scheda; la scheda resta. */
export const togliScheda = (schedaId) => chiama('togli_scheda', { scheda_id: schedaId });
