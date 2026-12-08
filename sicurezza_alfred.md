# Sicurezza di Alfred

Aggiornato: 29 novembre 2026. Descrive solo ciò che esiste. Dove una misura non è ancora stata provata, è scritto.

## Chi può entrare

- Un solo utente nell'archivio. Le nuove iscrizioni sono disattivate: provato, l'archivio dichiara `disable_signup: true`.
- Senza accesso la pagina mostra solo «Accedi con Google» e l'archivio rifiuta ogni lettura (risposta 401, provato).
- L'accesso avviene con Google ed è attivo. Provato dal Mac l'11 novembre 2026.

## Dove stanno i dati

- Archivio: Supabase, progetto «alfred», regione Francoforte, piano gratuito.
- Ogni tabella ha le regole di sicurezza sulle righe attive: ogni riga appartiene a un proprietario e solo lui la legge e la modifica.
- Macro obiettivi delle abitudini: titoli, descrizioni e premi li scrive l'utilizzatore e stanno solo nell'archivio, con le stesse regole sulle righe; nel codice pubblico ci sono solo dati di prova.
- Finanze: i fogli Excel restano sul Mac. Nell'archivio vanno i movimenti letti (con descrizioni e importi), conti, ricorrenti, debiti e obiettivi, protetti dalle stesse regole sulle righe. Nel codice pubblico non ci sono nomi di banche, importi o gestioni. Rapporti e risultato della lettura stanno in `rapporti_finanze/`, fuori dall'archivio pubblico.
- Il programma `finanze/leggi_fogli.py` scrive nell'archivio con la chiave di servizio letta da `.env.segreti`, solo sulle tabelle delle finanze e solo per l'unico utente reale (si ferma se ne trova più di uno). Non esegue pagamenti e non contatta banche.
- Il rapporto di `/finanze` è scritto da Claude Code: i numeri letti dai fogli passano quindi dal servizio Claude dell'abbonamento dell'utilizzatore, come ogni altra conversazione.
- Le prove automatiche usano un utente separato che non vede i dati dell'utilizzatore, e viceversa.
- I file audio della voce (saluti, complimenti, pomodoro) stanno nello spazio privato `voci` dell'archivio, nella cartella dell'utente: li legge solo lui (regola sulle righe di `storage.objects`); li carica `voci/carica_voci.mjs` con la chiave di servizio, solo per l'unico utente reale. Non sono nel codice pubblico.
- Fanno eccezione le prove con Google (`prove/google.prova.mjs` e `prove/routine.prova.mjs`): Google è collegato all'utente reale, quindi la prova apre una sessione a suo nome con la chiave di servizio, senza password e senza inviare email, usa solo dati fittizi, li toglie e chiude la sessione.

## Dove stanno le chiavi

| Chiave | Dove si trova | Chi la può leggere |
|---|---|---|
| Parola d'ordine dell'archivio, chiave di servizio Supabase | `.env.segreti` nella cartella `Alfred` del Mac | Chi usa il Mac |
| ID client e segreto client di Google | `.env.segreti` e, dopo la configurazione, nei segreti di Supabase | Chi usa il Mac; la funzione riservata |
| Chiave di rinnovo di Google | Tabella `google_credenziali` dell'archivio | Solo la funzione riservata. La pagina non ha il permesso di leggerla |
| Indirizzo dello script di avviso di pausa | `.env.segreti` e segreti di Supabase; non compare nella pagina né nel codice pubblico | Chi usa il Mac; la funzione riservata. Chi lo conoscesse potrebbe solo azzerare il conteggio dei giorni, cioè ritardare un avviso |
| Chiave pubblica Supabase | `web/config.js`, visibile a tutti | Chiunque: è fatta per essere pubblica e da sola non apre i dati |

`.env.segreti` è escluso dal controllo di versione e leggibile solo dall'utente del Mac. Un file nascosto non è di per sé una protezione: chi ha accesso al Mac lo può aprire.

## Google Calendar

- Permessi richiesti: elenco dei calendari, orari occupati, lettura degli eventi (`calendar.events.readonly`, aggiunto il 29 novembre 2026 su decisione dell'utilizzatore), gestione dei soli calendari creati da Alfred.
- La funzione riservata scrive solo sul calendario che ha creato lei («Alfred prova»). Degli altri legge gli eventi (titolo, orari, luogo, collegamento all'evento; non descrizioni né invitati) e li passa alla pagina solo per mostrarli: non li salva nell'archivio. L'identificativo Google dei calendari (spesso un indirizzo email) non esce dalla funzione: la pagina riceve un codice di comodo, il nome e il colore.
- Il permesso di lettura degli eventi non consente di scrivere. Non provato con Google reale finché l'utilizzatore non ricollega Google concedendolo: fino ad allora la funzione risponde «permesso nuovo richiesto» (provato il 29 novembre 2026) e la pagina mostra gli orari occupati.
- Provato l'11 novembre 2026: Google ha concesso solo `calendar.app.created`, `calendar.calendarlist.readonly` e `calendar.freebusy`. Nessuno di questi consente di scrivere eventi su calendari non creati da Alfred. Non è stato tentato di proposito un evento fuori da «Alfred prova»: sarebbe stato contro le regole dell'incarico.
- Per le proposte di blocco la funzione restituisce solo inizio e fine degli orari occupati (provato). La nuova azione `ricolora_progetto` cambia solo il colore dei blocchi di Alfred già scritti su «Alfred prova».
- Su autorizzazione dell'utilizzatore (11 novembre 2026) la funzione ha anche un'azione di controllo, `calendari_non_letti`, che legge i nomi dei calendari, mai gli eventi. La pagina non la usa.

## Che cosa può fare un estraneo

- Vedere il codice e la pagina di ingresso. Nient'altro: senza l'account Google dell'utilizzatore l'archivio rifiuta ogni lettura e scrittura, e le iscrizioni sono chiuse.
- Alfred è una pagina web: non ha alcun accesso al Mac. Un attacco ad Alfred non può toccare file o programmi del computer. Unica eccezione voluta: la pagina può chiedere ad Alfred.app (Chrome domanda il permesso) di far sentire una voce o di ricordarla, con l'indirizzo `alfred-mac://voce`. L'app accetta solo voci italiane installate, dice solo due frasi fisse e salva solo il nome della voce e due numeri del tono (velocità e altezza, limitati a 0,6–1,5 e 0,5–2): qualunque sito potrebbe usare lo stesso indirizzo, ma al massimo farebbe parlare il Mac con quelle frasi o cambierebbe voce e tono.
- La protezione più efficace resta quella dell'account Google: verifica in due passaggi attiva.

## Schermata principale, saluto e widget

- Il carattere della schermata principale (Rajdhani, licenza SIL Open Font License, testo in `web/caratteri/OFL.txt`) è copiato nella pagina: nessuna richiesta a Google Fonts o ad altri servizi.
- I brani del saluto non sono online: stanno nella cartella privata `accoglienza/` sul Mac e dentro `Alfred.app`. Il brano del mattino («Back in Black») è protetto da diritti: solo uso personale. Il Notturno di Chopin è di pubblico dominio (registrazione Musopen, CC0).
- Il widget usa lo stesso accesso della pagina (stesso browser): non ha chiavi proprie.

## Codice pubblico

Il codice è pubblico su GitHub. Non contiene chiavi segrete né dati personali; prima di ogni salvataggio c'è un controllo. Contiene l'indirizzo dell'archivio e la chiave pubblica.

Le frasi del giorno di base (`web/frasi/*.json`) sono citazioni pubbliche e stanno nel codice; le frasi scritte dall'utilizzatore e le sue preferite stanno solo nell'archivio. Per 5 giorni dall'8 dicembre 2026 un'automazione sul Mac (`~/Library/Application Support/Alfred/frasi_quotidiane/`, fuori dal codice pubblico, con una sua copia del codice) fa salvataggi e invii da sola: salva SOLO la cartella `web/frasi` e solo se le prove riescono; Claude in quel lavoro può leggere e scrivere file e cercare in rete, ma l'unico comando che può lanciare è `npm run prove`. Se cambia file fuori da `web/frasi`, quei file non vengono salvati e il diario lo segnala.

## Rischi residui

- Chi entra nell'account Google dell'utilizzatore entra anche in Alfred.
- Con la lettura degli eventi, chi entrasse in Alfred vedrebbe anche i titoli degli impegni di tutti i calendari (prima solo gli orari occupati).
- Chi ha accesso al Mac può leggere `.env.segreti`. La chiave di servizio scavalca le regole sulle righe.
- La chiave di rinnovo di Google è conservata in chiaro nell'archivio, protetta dai permessi e non da una cifratura aggiuntiva.
- Il piano gratuito di Supabase non fa copie automatiche: l'unica copia è quella esportata a mano.
- La copia esportata è un file in chiaro: va conservata in un posto sicuro.

## Se qualcosa va storto

- Sospetto accesso indesiderato a Google: revocare «Alfred» da myaccount.google.com/permissions, poi ricollegare.
- Chiave di servizio esposta: rigenerarla dal pannello Supabase (Impostazioni del progetto, chiavi API) e aggiornare `.env.segreti`.
- Segreto client di Google esposto: crearne uno nuovo nella console Google Cloud e aggiornarlo nei segreti di Supabase.

## Incidenti

Nessuno registrato.
