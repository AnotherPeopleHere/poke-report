# Poke Report per Android

L'app apre il sito pubblicato (https://anotherpeoplehere.github.io/poke-report/), quindi ogni modifica al sito arriva da sola.
Dentro l'app aggiunge le cose che il browser non garantisce:

- la notifica del round in corso, con il conto alla rovescia che scorre anche ad app chiusa, e il pulsante Pausa / Avvia;
- l'allarme di fine round, esatto, anche con il telefono in standby e senza internet;
- dopo un riavvio del telefono l'allarme viene rimesso da solo;
- i file: salvare un'immagine o un registro nella cartella Download/Poke Report, condividerli con le altre app, stampare o
  salvare in PDF il resoconto del simulatore (il browser dentro l'app non sa scaricare file né aprire la condivisione);
- il tasto Indietro: chiude prima la finestra o il menu aperto, poi torna alla pagina prima, poi mette l'app in secondo piano;
- le notifiche del gruppo con l'app chiusa (round degli amici, partite condivise, commenti), via Firebase Cloud Messaging:
  il browser dentro l'app non ha le notifiche web. Vedi sotto.

Il sito parla con l'app da `assets/tlive.js` (`window.Capacitor.Plugins.RoundTimer`: `show`, `clear`, `pending`, `info`) e da
`assets/core.js` (`window.Capacitor.Plugins.Files`: `save`, `share`, `print`; `window.__prBack` per il tasto Indietro), da
`assets/push.js` (`window.Capacitor.Plugins.Push`: `token`, `remove`); il
simulatore fa lo stesso in `poke-sim/ui/app.js`. Con un'app vecchia senza `Files` il sito fa come nel browser.
Il codice nativo è in `android/app/src/main/java/io/github/anotherpeoplehere/pokereport/`.

Un APK nuovo serve solo quando cambia questa cartella. Quando succede, alzare `versionCode` e `versionName` in
`android/app/build.gradle` e gli stessi numeri in `/app.json`: l'app avvisa chi ha la versione vecchia.

## Notifiche del gruppo (Firebase)

L'interruttore *Notifiche con l'app chiusa* del profilo, dentro l'app, chiede a Firebase l'indirizzo del telefono (un
token) e lo salva in `push_subscriptions` come `fcm:<token>`. La Edge Function `push` manda a questi indirizzi con l'API
FCM v1; agli altri con Web Push come prima. La fine del timer non passa di qui: l'app ha già il suo allarme.

Serve una volta sola:

1. su https://console.firebase.google.com un progetto con un'app Android `io.github.anotherpeoplehere.pokereport`;
2. il suo `google-services.json` in `android/app/` (non contiene password: si può tenere nel repository). Senza il file
   l'app si compila lo stesso, ma l'interruttore risponde che le notifiche non sono pronte;
3. *Impostazioni progetto → Account di servizio → Genera nuova chiave privata*: il file JSON scaricato va, intero, nel
   segreto `FCM_SERVICE_ACCOUNT` della Edge Function (Supabase → Edge Functions → Secrets). Questa è una chiave vera:
   non va nel repository;
4. ridistribuire la funzione `push` con il codice di `supabase/functions/push/index.ts`.

## La chiave di firma

Ogni APK dato al gruppo è firmato con la stessa chiave: è il motivo per cui un aggiornamento si installa sopra la versione
vecchia. La chiave non è nel repository: sta nei segreti di GitHub (`POKE_KEYSTORE_B64`, la chiave in base64, e
`POKE_KEYSTORE_PASSWORD`). Il flusso `.github/workflows/android.yml` la usa per firmare e, su main, pubblica la release
`app-v<versione>` con `poke-report.apk`. Se la chiave va persa, gli aggiornamenti non si installano più sopra: tenerne una copia
di sicurezza fuori da GitHub.

## Compilare

Servono Node 24, Java 21 e l'Android SDK (piattaforma 37).

```bash
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
```

L'APK è in `android/app/build/outputs/apk/debug/app-debug.apk` (firmato con la chiave di prova del computer: solo per provare).
Per un APK firmato con la chiave vera: `POKE_KEYSTORE=/percorso/chiave.p12 POKE_KEYSTORE_PASSWORD=… ./gradlew assembleRelease`.
