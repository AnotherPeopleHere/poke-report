# Da finire

Le cose ancora da sviluppare su Poke Report e sul simulatore, per non perdere il segno.
Il riepilogo di ogni mattina legge questo file e ricorda i punti aperti.

Quando un punto si chiude, lo si sposta in fondo tra i **Fatti**, con la data. Gli stati sono:
**da fare**, **in corso**, **in pausa** (fermo per scelta), **da valutare** (idea messa da parte, da riprendere solo se serve), **serve una prova** (pronto, manca un test sul telefono o
una partita), **da decidere**.

Ultimo aggiornamento: 2026-12-26

## Poke Report

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 6 | **Torneo live: round previsti e record per il top cut.** | serve una prova | Fatto il 9/12: giocatori, round svizzeri e top cut si inseriscono (all’inizio o durante il torneo), perché li annuncia l’organizzatore; il sito dice a che round sei, quanti punti bastano di solito (stima da tornei svizzeri simulati di quella grandezza) e quanti ne mancano, anche nel riquadro della Home. Prossimo passo: provarlo in un torneo vero e confrontare la soglia con il top cut reale. |
| 15 | **Probabilità di top cut prima del torneo (“Che mazzo porto?”).** Dai risultati contro i mazzi del meta e dalla grandezza del torneo, la probabilità di arrivare al top cut con un mazzo o con un altro, per scegliere cosa giocare. | serve una prova | Pubblicato il 19/12 nella pagina I miei tornei: League Cup, torneo grande, Regional (giorno 2 a 19 punti) o numeri a scelta; fino a 5 mazzi; dati online di Limitless più i tuoi round (valgono 3 partite online). Prossimo passo: usarlo prima di un torneo vero e decidere se i tuoi round devono pesare di più. |

## Da valutare

Idee messe da parte: da riprendere solo se servono davvero.

| # | Cosa | Stato | Note |
|---|---|---|---|
| 17 | **Storico delle versioni del mazzo.** Ogni modifica alla lista diventa una versione, ognuna con il suo record, per vedere se il cambio di due carte ha aiutato davvero. | da valutare | Idea dalla ricerca del 19/12 (DeckSequence). Prossimo passo: decidere quando una modifica diventa una versione nuova (a ogni salvataggio o solo quando lo scegli tu) e una bozza. |

## Simulatore e bot

Di nuovo in corso: il bot migliora con i registri annotati delle partite.

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 8 | **Piano di N's Zoroark: da "in sviluppo" a "pro".** Panchina, energie a turno, combo da KO, Trade, chi inizia: tutto misurato contro i mazzi top (livello 1: dal 31% al 52%; contro Dragapult dal 14% al 43%). | in corso | Il 20/12 dai registri contro Crustle: corretto Shred (passa Mysterious Rock Inn, contro Crustle 32% → 46%) e Munkidori sempre in gioco contro Crustle (+2 punti). Dal registro successivo: Fezandipiti ex non occupa più i posti in panchina di Zekrom e Munkidori, anche al livello intermedio. Con la lista di dicembre (Yveltal): Zorua prima di Yveltal e Munkidori, niente Energia a Yveltal finché Zorua non è carico (63% → 64% contro i mazzi top). Il 21/12 dalla partita del gruppo con Zoroark contro Crustle: Boss's Orders su Mega Kangaskhan ex anche senza KO, due Munkidori, Azurill con Gravity Gemstone lasciato in attivo, Kangaskhan bloccato lasciato lì mentre Munkidori sposta i danni (contro Crustle 282 → 291 su 600). Lo stesso giorno il bot generico, quello dei mazzi senza un piano: Lumiose City solo quando non può attaccare, Petrel non cerca un altro Petrel, Switch quando l'attivo è bloccato (Crustle: 1196 → 1295 vittorie su 1800). Il 22/12, contro Crustle: per risparmiare Azurill o Kangaskhan si scarta solo l'attacco che lo manda KO, non anche gli altri (Shred al posto di Rampaging Thunder; caso raro, vittorie invariate). Il 9/12 applicate le note di due registri (contro Slowking e contro Dragapult): Meowth ex prima di Team Rocket’s Watchtower e mai dopo l’Aiuto del turno, Lillie’s Determination invece di Black Belt’s Training finché nessuno Zoroark è carico, niente Energia su N’s Zekrom, Budew attivo per rallentare quando il mazzo riparte; nel simulatore Metallic Hammer copiato da Slowking fa 300 anche senza Metallo. Poi altri tre registri (Basic Box, Mega Excadrill, Talonflame Dusknoir): con la mano vuota Meowth ex viene prima del secondo Zorua, N’s PP Up aspetta uno Zorua in panchina, niente Energia su Meowth ex e Pecharunt ex. Dal registro Dragapult n. 3: mai Energie su Budew, Trade si ferma con il mazzo quasi finito (partita persa per mazzo vuoto). L’Energia del turno non si scarta più: con un attivo bloccato paga la ritirata e attacca lo Zoroark carico. Dal registro contro Mega Lucario: Meowth ex solo a mano morta, Budew presto contro i mazzi di Strumenti, Pecharunt ex non attivo contro la sua debolezza. Prossimo passo: altre partite annotate per vedere se il bot tiene in piedi la partita quando è sotto. |
| 9 | **Piano di Dragapult**, il prossimo archetipo (è il mazzo più giocato). | in corso | Il 20/12 dal registro annotato contro Zoroark: l'ultimo Drakloak resta Drakloak (Recon Directive) finché c'è un Dragapult ex e lui non ha Energie (81,3% → 81,9% contro i mazzi top). Il 16/12 pubblicato in versione "in sviluppo", con un gioco tutto suo: prima due o tre linee di Dreepy, Fire e Psychic sulle linee (il tipo che manca per Phantom Dive), Darkness solo su Munkidori, Risky Ruins solo dopo aver messo i nostri Base in panchina, Ultra Ball mai a costo della linea, Budew attivo all'inizio, sempre per primo. Contro gli 8 mazzi top: livello 1 dal 73% al 78%, intermedio dal 71% al 73%. Il 17/12 il primo Phantom Dive passa dal turno 9 al 7: a pari KO sceglie Phantom Dive invece di Jet Headbutt, e un attivo che non può ritirarsi (Fezandipiti ex dall'inizio) prende l'Energia per lasciare il posto a Dragapult ex carico; vittorie invariate (livello 1 83%, intermedio 71%). Resta il limite delle Energie (8 più Crispin). Prossimo passo: le note dei registri delle partite contro il bot. |
| 10 | **Zoroark: chi mandare KO e quando, in base ai premi** (per esempio Drakloak adesso con Shred e Dragapult ex il turno dopo). | in corso | Il 20/12 dal registro annotato contro Dragapult: niente KO da 1 premio che regala Unfair Stamp mentre uno Zoroark ex è pronto per il KO su un Pokémon ex il turno dopo (Itchy Pollen al suo posto). Effetto misurato quasi nullo (68% → 68%). Prima: Da fare dopo altre partite di prova: la preparazione su più turni nel simulatore non ha dato miglioramenti misurabili. Il 20/12 dal secondo registro: con tre Energie Oscurità in mano Ultra Ball scartava Judge e l'altra Ultra Ball; ora la terza Energia è la prima da scartare (contro Dragapult 36% → 39%). Servono altri registri annotati, meglio se di partite perse contro Dragapult. |
| 11 | **Partite condivise con il gruppo.** Salvare una partita con le note e farla rivedere agli amici mossa per mossa. | serve una prova | Pubblicato il 17/12 (sito e simulatore): Condividi dal menu ⋯ del simulatore, sezione Partite nel Gruppo, modalità rivedi con commenti su ogni mossa, Gioca da qui, notifiche per partite nuove e commenti. Supabase pronto (tabelle, funzione push, due Database Webhooks). Il 23/12 corretti i nomi: chi guarda una partita contro il bot legge il nome dell'autore, non "Tu" (vale anche per le partite già condivise). Prossimo passo: una prova con un amico del gruppo, notifiche comprese. |
| 12 | **Carte nuove.** Le carte nuove vanno rese automatiche quando entrano nelle liste del meta. | in pausa | Il prossimo set, Mega Evolution: Flowing Fists, esce il 6/2/2027: le sue carte si aggiungono quando entrano nelle liste. Quando una carta non funziona come dovrebbe, segnalarla (registro o "Segnala un problema"). |

## Fatti

- 2026-12-26 · Simulatore: Indietro ed Esc non bloccano più la partita quando una carta chiede una scelta; nel foglio c'è "Torna indietro" per annullare la mossa; i tocchi ripetuti non scrivono più righe doppie nel registro. (Il tasto Indietro è ancora da provare sull'app Android vera.)
- 2026-12-26 · Sito e simulatore, ritocchi: "Benvenuto" e novità non si aprono più una dopo l'altra, ✕ delle finestre rotonda, nomi lunghi dei mazzi interi in Home, "tocca a te" su una riga (dal 30/12 anche con uno Stadio in gioco), testi piccoli più scuri nel tema chiaro.
- 2026-12-25 · Sito: leggera nevicata sull'animazione di apertura, dall'8 dicembre al 6 gennaio (si accende e si spegne da sola ogni anno).
- 2026-12-24 · Sito e simulatore, testi leggibili: testate colorate (anche nell'editor dei mazzi, con il colore della cartella), attacchi senza Energie con il bordo tratteggiato invece che sbiaditi, scritte piccole più grandi e più scure.
- 2026-12-24 · Simulatore: con la panchina a 8 posti (Area Zero) carte larghe almeno 40 px dai telefoni da 390 px in su; sugli schermi bassi la barra in basso resta visibile anche con un avviso aperto; nel registro singolari giusti ("1 carta", "1 premio").
- 2026-12-24 · Sito: avvio più leggero sui telefoni lenti (circa metà del tempo bloccato).
- 2026-12-23 · Simulatore: con uno Stadio in gioco si leggono di nuovo il risultato e l'avviso "Stai rivedendo la mossa"; nel registro niente righe vuote (le scelte dicono che cosa è stato scelto, le carte nascoste del bot restano nascoste) e frasi corrette ("Il tuo Budew usa…", "1 segnalino danno"); in partita tasti con un'area di tocco di almeno 40 px; il calcolo dei danni sta sotto il nome dell'attacco.
- 2026-12-23 · Sito e simulatore, colori più leggibili: barra in basso, danni sulle carte, rosso del tema scuro, verdi del Laboratorio. In I miei mazzi la ricerca non è più tagliata.
- 2026-12-23 · Riepilogo del mattino: ora legge anche le segnalazioni degli utenti (poke-feedback).
- 2026-12-22 · Simulatore e sito, le voci di UI e UX del riepilogo del mattino: testi piccoli più leggibili nei due temi, tasti con un'area di tocco di almeno 40 px, niente scorrimento di lato nella schermata iniziale, frasi in seconda persona contro il bot ("Metti", "Inizi tu"), avvisi sopra la mano su telefono.
- 2026-12-22 · Simulatore: Itchy Pollen e Oceanic Gloom bloccano solo gli Strumenti, non gli Oggetti Pokémon.
- 2026-12-20 · Simulatore: Eri mostra tutta la mano dell'avversario (in grigio le carte che non si possono scegliere); gli aggiornamenti del simulatore arrivano alla prima apertura, senza la cache di 10 minuti del browser.
- 2026-12-20 · Simulatore, Shred di N's Zekrom (anche copiato da Night Joker): passa le Abilità che proteggono il Pokémon attivo (Mysterious Rock Inn di Crustle, Armor Tail, Cornerstone Stance). Segnalato da un registro Crustle contro Zoroark.
- 2026-12-19 · Simulatore, documentazione e regole (punto 20): README e REGOLE.md riallineati, tutte le 41 regole applicate con il loro test; "fino a X" (R32) ed effetti durante il controllo tra un turno e l'altro (R39: veleni più forti, Perilous Jungle, Magmortar, Snorlax, Team Rocket's Tyranitar).
- 2026-12-19 · Simulatore, carte delle liste del meta (punto 18): 25 carte fanno ora da sole il loro effetto (Enamorus, Gouging Fire ex, Handheld Fan, Regigigas, Scoop Up Cyclone, Flutter Mane, Farigiraf ex, Hop's Zacian ex, Ruffian…), ognuna con il suo test. Il 19/12 anche Backtrack Badge (rilancio delle monete, una volta per turno): ora sono automatiche tutte le carte delle liste del meta.
- 2026-12-19 · Simulatore e dati delle carte: controllato che il simulatore pubblicato legga già ogni giorno le carte del sito (la copia nel suo repository serve solo di riserva e per i test); la copia è stata riallineata.
- 2026-12-19 · Proxy da stampare: in Esporta lista la scheda Proxy crea un PDF A4 con le carte a grandezza reale (9 per foglio, linee di taglio), con le immagini o solo testo, senza Energie base o una copia per carta.
- 2026-12-19 · App Android vera (0.5): il sito dentro un'app con il round nella notifica, l'allarme di fine round, l'accesso dal link della mail, Scarica e Condividi, tasto Indietro e notifiche del gruppo con l'app chiusa; tutte le funzioni provate sul telefono il 18/12. APK sempre al link fisso `releases/latest/download/poke-report.apk`.
- 2026-12-18 · Nuova apertura del sito: un muro rosso con un taglio, una Pokéball bianca disegnata attorno alla sfera azzurra che ruota e si apre, poi le due metà diventano le barre del sito (sul computer la sfera diventa la lente in alto). Una volta al giorno, si salta con un tocco; il giorno conta solo ad animazione finita, così funziona anche nell'app. Barra in alto riordinata: da destra profilo, novità, segnala un problema, guida.
- 2026-12-18 · Più gruppi per persona: fino a 5, ognuno con un nome; menu nella pagina Gruppo, Entra/Rinomina/Esci nel profilo, scelta del gruppo quando si condivide una partita (`supabase/gruppi.sql`). Provato sul telefono.
- 2026-12-18 · App 0.5: notifiche del gruppo con l'app chiusa via Firebase (round degli amici, partite condivise, commenti), provate sul telefono.
- 2026-12-17 · Prima versione del sito salvata come etichetta `v1` (release su GitHub) e rami di prova già uniti cancellati: resta solo main.
- 2026-12-14 · Meta riordinata in quattro schede visibili (Archetipi, Tornei, Carte, Tendenze) su telefono e computer; fonte e periodo solo dove servono; elenco dei Regional da aprire come gli altri tornei.
- 2026-12-13 · Meta: fonti Regional, Online e City League giapponesi con periodo 7/15/30 giorni; ricerca per carta con % d'uso, archetipi che la giocano e liste; torneo aperto sulla stessa pagina con classifica, liste in testo o immagine unica, apertura nel creatore di mazzi e copia.
- 2026-12-10 · Simulatore: look di Poke Report con tema chiaro e scuro condiviso, campo unico come un tappetino (lo Stadio colora il terreno), panchina fino a 8, scelte sulle carte assegnate divise per Pokémon, resoconto della partita in PDF e note dei mazzi salvate nell'account.
- 2026-12-10 · Nuovo look del sito (direzione Pokédex): tutte le pagine (Home, I miei mazzi, Meta e Consigli, Laboratorio, I miei tornei, Gruppo), barra in basso con il tasto Menu e la ruota, giro di controllo sul telefono (testi, tocchi da 40 px, nessuno scorrimento di lato).
- 2026-12-08 · Versioni alternative: le 67 promo senza immagine ora si scelgono, e l'import usa la versione scritta nella lista (es. SVP 189).
- 2026-12-08 · Laboratorio: i risultati del gruppo accanto ai dati online (record per matchup e percentuale del gruppo con il mazzo).
- 2026-12-08 · Contatore di utilizzo anonimo: aperture, pagine e azioni, con la sezione Statistiche nel profilo (solo per l'amministratore).
- 2026-12-08 · Controllo automatico del sito: a ogni modifica apre tutte le pagine su un telefono simulato; i dati nuovi vengono salvati solo se il sito si apre ancora (altrimenti arriva un'email da GitHub).
- 2026-12-08 · Home: riquadro «Torneo live» in cima mentre un torneo è in corso (record, round, timer, pulsante per segnare il prossimo round).
- 2026-12-08 · Notifiche con l'app chiusa: arrivano la prova e la fine del timer (avviato dall'app o dalla notifica). La vibrazione la decide il telefono, nelle impostazioni delle notifiche del sito.
- 2026-12-07 · Zoroark: energie per due attaccanti a turno (N's PP Up sul secondo Zoroark).
- 2026-12-07 · Bot circa 3 volte più veloce; il bot pensa in un Web Worker.
- 2026-12-06 · Simulatore dentro Poke Report (menu, ruota, pulsante Allenati), segnala un problema, novità del sito.
- 2026-12-06 · Simulatore: tutte le carte delle liste del meta automatiche, gioco contro il bot con tre livelli.
- 2026-12-05 · Simulatore: liste tipiche degli archetipi come avversari, mosse proposte solo se permesse, nomi nel registro.
- 2026-12-04 · Laboratorio del Prof. aperto a tutti, con la ricerca per carta.
- 2026-12-02 · Laboratorio: schede offensive (bonus ai danni da Oggetti, Aiuti, Abilità, Energie e Stadi).
- 2026-12-01 · Blocco D del torneo live: segui gli amici in diretta nel Gruppo.
