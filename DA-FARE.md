# Da finire

Le cose ancora da sviluppare su Poke Report e sul simulatore, per non perdere il segno.
Il riepilogo di ogni mattina legge questo file e ricorda i punti aperti.

Quando un punto si chiude, lo si sposta in fondo tra i **Fatti**, con la data. Gli stati sono:
**da fare**, **in corso**, **in pausa** (fermo per scelta), **serve una prova** (pronto, manca un test sul telefono o
una partita), **da decidere**.

Ultimo aggiornamento: 2026-12-09

## Poke Report

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 5 | **App Android vera** (stesso codice, impacchettato con Capacitor): timer che scorre nella notifica e allarme di fine round garantito anche offline. | da decidere | Dipende da quanti nel gruppo usano Android. |
| 6 | **Torneo live: round previsti e record per il top cut.** | serve una prova | Fatto il 9/12: giocatori, round svizzeri e top cut si inseriscono (all’inizio o durante il torneo), perché li annuncia l’organizzatore; il sito dice a che round sei, quanti punti bastano di solito (stima da tornei svizzeri simulati di quella grandezza) e quanti ne mancano, anche nel riquadro della Home. Prossimo passo: provarlo in un torneo vero e confrontare la soglia con il top cut reale. |
| 13 | **Nuovo look del sito** (direzione "Pokédex"), con le stesse funzioni di adesso. | serve una prova | Fatti il passo 1 (colori, caratteri, riquadri, pulsanti) e il passo 2 (barra rossa in alto, barra in basso sul telefono con la lente del Pokémon preferito). Pagine: fatta la Home; I miei mazzi in rifacimento (bozza scelta: libreria a vetrina B, editor lista C + griglia B): fatte la libreria a vetrina (colori delle cartelle, copertina con le carte), l'intestazione dell'editor, la griglia e la modalità lista con lo schermo. Fatta anche Meta (con Consigli): fascia colorata con podio, numeri e pannelli con la striscia, medaglie ai primi 3. Fatto il Laboratorio (fascia verde acqua, schede in rilievo; la nota «In parole semplici» gialla ovunque), I miei tornei (fascia blu con i filtri, date a foglietto di calendario, storico con il bordo colorato per risultato), Gruppo (fascia arancione con codice e filtri, classifica con le medaglie e barre colorate per risultato); la ruota del menu ha al centro lo stesso vetrino blu del tasto Menu. Tutte le pagine principali sono fatte. Il 9/12 giro di controllo sul telefono: testi allineati, tutto ciò che si tocca da almeno 40 px, etichetta Menu leggibile, numeri di Tornei su due righe, nessun errore né scorrimento di lato. Prossimo passo: una prova vera sul telefono; se va bene passa tra i Fatti. |

## Simulatore e bot

In pausa dal 2026-12-08: per ora si lavora su Poke Report.

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 8 | **Piano di N's Zoroark: da "in sviluppo" a "pro".** Panchina, energie a turno, combo da KO, Trade, chi inizia: tutto misurato contro i mazzi top (livello 1: dal 31% al 52%; contro Dragapult dal 14% al 43%). | in corso | Il 9/12 applicate le note di due registri (contro Slowking e contro Dragapult): Meowth ex prima di Team Rocket’s Watchtower e mai dopo l’Aiuto del turno, Lillie’s Determination invece di Black Belt’s Training finché nessuno Zoroark è carico, niente Energia su N’s Zekrom, Budew attivo per rallentare quando il mazzo riparte; nel simulatore Metallic Hammer copiato da Slowking fa 300 anche senza Metallo. Poi altri tre registri (Basic Box, Mega Excadrill, Talonflame Dusknoir): con la mano vuota Meowth ex viene prima del secondo Zorua, N’s PP Up aspetta uno Zorua in panchina, niente Energia su Meowth ex e Pecharunt ex. Dal registro Dragapult n. 3: mai Energie su Budew, Trade si ferma con il mazzo quasi finito (partita persa per mazzo vuoto). L’Energia del turno non si scarta più: con un attivo bloccato paga la ritirata e attacca lo Zoroark carico. Dal registro contro Mega Lucario: Meowth ex solo a mano morta, Budew presto contro i mazzi di Strumenti, Pecharunt ex non attivo contro la sua debolezza. Prossimo passo: altre partite annotate per vedere se il bot tiene in piedi la partita quando è sotto. |
| 9 | **Piano di Dragapult**, il prossimo archetipo (è il mazzo più giocato). | in pausa | Partire dai registri già fatti, per esempio la prima energia su Munkidori invece che su Dreepy. |
| 10 | **Zoroark: chi mandare KO e quando, in base ai premi** (per esempio Drakloak adesso con Shred e Dragapult ex il turno dopo). | in pausa | Da fare dopo altre partite di prova: la preparazione su più turni nel simulatore non ha dato miglioramenti misurabili. |
| 11 | **Partite condivise con il gruppo.** Salvare una partita con le note e farla rivedere agli amici mossa per mossa. | in pausa | Da decidere insieme prima di iniziare. |
| 12 | **Carte nuove.** Tutte le carte delle liste del meta sono automatiche; le carte nuove vanno aggiunte quando entrano nelle liste. | in pausa | Quando una carta non funziona come dovrebbe, segnalarla (registro o "Segnala un problema"). |

## Fatti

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
