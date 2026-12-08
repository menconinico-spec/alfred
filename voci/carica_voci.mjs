// Carica i file audio della voce di Alfred (registrati con ElevenLabs) nello spazio privato dell'archivio,
// cartella dell'unico utente reale: la pagina li fa sentire sul Mac e sull'iPhone. I file NON stanno nel codice pubblico.
//
// Uso (dalla cartella Alfred):  node voci/carica_voci.mjs
// Legge la cartella privata ../accoglienza/ e carica i file che trova, con il nome che la pagina si aspetta.
// Un file che manca viene solo segnalato: per quella frase la pagina resta in silenzio (o usa il testo scritto).
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = dirname(fileURLToPath(import.meta.url));
const CARTELLA = join(qui, '..', '..', 'accoglienza');
const segreti = Object.fromEntries(readFileSync(join(qui, '..', '.env.segreti'), 'utf8').split('\n').filter((r) => r.includes('='))
  .map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1)]));
const URL_SB = segreti.SUPABASE_URL;
const servizio = { apikey: segreti.SUPABASE_CHIAVE_SERVIZIO, Authorization: `Bearer ${segreti.SUPABASE_CHIAVE_SERVIZIO}` };

/** Nome del file nella cartella accoglienza → nome nello spazio privato (lo stesso che usa web/js/voci.js). */
export const FILE = [
  ['Buongiorno.mp3', 'buongiorno.mp3'],
  ['Buon pomeriggio.mp3', 'buon-pomeriggio.mp3'],
  ['Buonasera.mp3', 'buonasera.mp3'],
  ['Ben trovato.mp3', 'ben-trovato.mp3'],
  ...Array.from({ length: 10 }, (_, i) => [`Complimento ${i + 1}.mp3`, `complimento-${i + 1}.mp3`]),
  ['Inizio del tempo.mp3', 'pomodoro-inizio.mp3'],
  ['Fine del tempo.mp3', 'pomodoro-fine.mp3'],
  ['Ripartenza del tempo.mp3', 'pomodoro-ripartenza.mp3'], // dal secondo pomodoro della sequenza in poi
];

const elenco = await (await fetch(`${URL_SB}/auth/v1/admin/users?per_page=200`, { headers: servizio })).json();
const reali = elenco.users.filter((u) => !u.email?.endsWith('@alfred.invalid'));
if (reali.length !== 1) { console.log(`Mi aspettavo un solo utente reale, ne trovo ${reali.length}: mi fermo.`); process.exit(1); }
const uid = reali[0].id;

let caricati = 0;
const mancanti = [];
for (const [da, a] of FILE) {
  const percorso = join(CARTELLA, da);
  if (!existsSync(percorso)) { mancanti.push(da); continue; }
  const r = await fetch(`${URL_SB}/storage/v1/object/voci/${uid}/${a}`, {
    method: 'POST', headers: { ...servizio, 'Content-Type': 'audio/mpeg', 'x-upsert': 'true' }, body: readFileSync(percorso),
  });
  if (!r.ok) { console.log(`Non caricato «${da}»: ${r.status} ${(await r.text()).slice(0, 200)}`); continue; }
  caricati++;
  console.log(`Caricato «${da}»`);
}
console.log(`\nCaricati ${caricati} file su ${FILE.length}.`);
if (mancanti.length) console.log(`Mancano nella cartella accoglienza: ${mancanti.join(', ')}`);
