# Da finire

Le cose ancora da sviluppare su Poke Report e sul simulatore, per non perdere il segno.
Il riepilogo di ogni mattina legge questo file e ricorda i punti aperti.

Quando un punto si chiude, lo si sposta in fondo tra i **Fatti**, con la data. Gli stati sono:
**da fare**, **in corso**, **in pausa** (fermo per scelta), **serve una prova** (pronto, manca un test sul telefono o
una partita), **da decidere**.

Ultimo aggiornamento: 2026-12-08

## Poke Report

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 1 | **Notifiche con l'app chiusa.** L'avviso di fine timer non arrivava con l'app chiusa. Corretto un caso: il timer avviato o messo in pausa dal pulsante della notifica restava solo sul telefono, e il server non sapeva che era partito. | serve una prova | Prova del timer da 1 minuto (avviato dall'app e dalla notifica) e, se non arriva, i log della funzione push. |
| 2 | **Test automatici del sito.** Un controllo che a ogni modifica e a ogni aggiornamento dei dati apre le pagine principali (Home, Mazzi, Meta, Laboratorio, Tornei, Gruppo) e segnala errori, come la schermata nera di qualche settimana fa. | da fare | Il riepilogo mattutino fa già un controllo simile ogni giorno; questo lo farebbe a ogni modifica, prima che il sito venga aggiornato. |
| 3 | **Contatore di utilizzo anonimo.** Quante persone aprono il sito e quali sezioni usano davvero, senza nomi né dati personali. | da fare | Decidere se serve: aiuta a capire dove conviene lavorare. |
| 4 | **I tornei del gruppo nel Laboratorio.** Accanto ai dati online, i risultati del gruppo (per esempio "contro Dragapult online si vince il 45%, nel gruppo il 60%"). | da fare | — |
| 5 | **App Android vera** (stesso codice, impacchettato con Capacitor): timer che scorre nella notifica e allarme di fine round garantito anche offline. | da decidere | Dipende da quanti nel gruppo usano Android. |
| 6 | **Torneo live: round previsti e record per il top cut.** | in pausa | Messo da parte: il numero di round cambia da torneo a torneo. |
| 7 | **Versione alternativa di una carta non selezionabile** (la illustrazione alternativa SVP 189). Potrebbe riguardare anche altre carte. | in pausa | Lasciato per il momento, su tua scelta. |

## Simulatore e bot

In pausa dal 2026-12-08: per ora si lavora su Poke Report.

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 8 | **Piano di N's Zoroark: da "in sviluppo" a "pro".** Panchina, energie a turno, combo da KO, Trade, chi inizia: tutto misurato contro i mazzi top (livello 1: dal 31% al 52%; contro Dragapult dal 14% al 43%). | in pausa | Qualche partita contro il bot Zoroark, meglio al livello Avanzato, con i registri annotati. |
| 9 | **Piano di Dragapult**, il prossimo archetipo (è il mazzo più giocato). | in pausa | Partire dai registri già fatti, per esempio la prima energia su Munkidori invece che su Dreepy. |
| 10 | **Zoroark: chi mandare KO e quando, in base ai premi** (per esempio Drakloak adesso con Shred e Dragapult ex il turno dopo). | in pausa | Da fare dopo altre partite di prova: la preparazione su più turni nel simulatore non ha dato miglioramenti misurabili. |
| 11 | **Partite condivise con il gruppo.** Salvare una partita con le note e farla rivedere agli amici mossa per mossa. | in pausa | Da decidere insieme prima di iniziare. |
| 12 | **Carte nuove.** Tutte le carte delle liste del meta sono automatiche; le carte nuove vanno aggiunte quando entrano nelle liste. | in pausa | Quando una carta non funziona come dovrebbe, segnalarla (registro o "Segnala un problema"). |

## Fatti

- 2026-12-07 · Zoroark: energie per due attaccanti a turno (N's PP Up sul secondo Zoroark).
- 2026-12-07 · Bot circa 3 volte più veloce; il bot pensa in un Web Worker.
- 2026-12-06 · Simulatore dentro Poke Report (menu, ruota, pulsante Allenati), segnala un problema, novità del sito.
- 2026-12-06 · Simulatore: tutte le carte delle liste del meta automatiche, gioco contro il bot con tre livelli.
- 2026-12-05 · Simulatore: liste tipiche degli archetipi come avversari, mosse proposte solo se permesse, nomi nel registro.
- 2026-12-04 · Laboratorio del Prof. aperto a tutti, con la ricerca per carta.
- 2026-12-02 · Laboratorio: schede offensive (bonus ai danni da Oggetti, Aiuti, Abilità, Energie e Stadi).
- 2026-12-01 · Blocco D del torneo live: segui gli amici in diretta nel Gruppo.
