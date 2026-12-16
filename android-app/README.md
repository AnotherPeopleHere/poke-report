# Poke Report per Android

L'app apre il sito pubblicato (https://anotherpeoplehere.github.io/poke-report/), quindi ogni modifica al sito arriva da sola.
Dentro l'app aggiunge le cose che il browser non garantisce:

- la notifica del round in corso, con il conto alla rovescia che scorre anche ad app chiusa, e il pulsante Pausa / Avvia;
- l'allarme di fine round, esatto, anche con il telefono in standby e senza internet;
- dopo un riavvio del telefono l'allarme viene rimesso da solo.

Il sito parla con l'app da `assets/tlive.js` (`window.Capacitor.Plugins.RoundTimer`: `show`, `clear`, `pending`, `info`).
Il codice nativo è in `android/app/src/main/java/io/github/anotherpeoplehere/pokereport/`.

Un APK nuovo serve solo quando cambia questa cartella. Quando succede, alzare `versionCode` e `versionName` in
`android/app/build.gradle` e gli stessi numeri in `/app.json`: l'app avvisa chi ha la versione vecchia.

## Compilare

Servono Node 24, Java 21 e l'Android SDK (piattaforma 37).

```bash
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
```

L'APK è in `android/app/build/outputs/apk/debug/app-debug.apk`.
