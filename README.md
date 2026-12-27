# Ruota della Fortuna — online con gli amici 🎡

Gioco web standalone ispirato al celebre show: gira la ruota, chiama le
consonanti, compra le vocali e indovina la frase nascosta. Si gioca online
con gli amici tramite **codice stanza** o **link invito** (anche WhatsApp),
**senza account**. 2–6 giocatori, mobile-first.

## Come si gioca

1. L'host crea una stanza e manda il link/codice agli amici.
2. Gli amici entrano dal link (o inseriscono il codice) con il loro nome.
3. L'host avvia la partita: 3 manche con frasi italiane per categorie.
4. Nel proprio turno si può:
   - **Girare la ruota** e chiamare una consonante: punti = valore dello
     spicchio × quante volte la lettera compare. Se c'è, si continua.
   - **Comprare una vocale** per 250 punti della manche.
   - **Dare la soluzione**: se è giusta si vince la manche (minimo 500 punti).
5. **BANCAROTTA** azzera i punti della manche, **PASSA** fa perdere il turno.
6. Chi ha più punti dopo 3 manche va in **finale**: lettere R S T L N E già
   scoperte, sceglie 3 consonanti + 1 vocale e prova la soluzione per il
   bonus di 5.000 punti. Poi l'host può avviare la **rivincita**.

## Come funziona online

- Nessun server proprio: i messaggi passano da un broker MQTT pubblico
  (EMQX, WebSocket) senza account, con traffico basso (annuncio host ogni
  60 secondi prima dell'inizio e su richiesta, broadcast solo a ogni
  azione). Prima si usava ntfy.sh, che dal 16/12/2026 blocca la
  pubblicazione dalle pagine web.
- L'**host è autoritativo**: la frase segreta sta solo sul suo telefono, gli
  ospiti mandano azioni e l'host le valida e rimanda lo stato pubblico
  (la frase in chiaro viaggia solo a manche finita).
- I messaggi sono **cifrati AES-GCM** con chiave derivata dal codice stanza
  (10 caratteri) e il topic MQTT è un hash del codice: chi non ha il codice
  non legge niente.
- Se la connessione online cade, il gioco lo segnala a schermo e riprova
  da solo con attese crescenti; alla riconnessione l'host rimanda lo stato
  e l'ospite rientra nella stanza.
- Se l'host ricarica la pagina, dalla home può **riprendere la stanza**
  (stato salvato sul suo telefono). Se un ospite si disconnette, rientra
  con lo stesso link e ritrova il suo posto.

## Pubblicare su GitHub Pages

1. Crea un nuovo repository pubblico (es. `Ruota-della-Fortuna`).
2. Carica `index.html`, `manifest.webmanifest`, `sw.js` e questo README
   nella root del branch `main`.
3. In **Settings → Pages** scegli *Deploy from a branch*, branch `main`,
   cartella `/ (root)`.
4. Il gioco sarà su `https://<utente>.github.io/Ruota-della-Fortuna/`.

## Sviluppo e test

La logica pura del gioco è nel blocco `/*LOGIC-BEGIN*/ … /*LOGIC-END*/`
di `index.html`. I test la estraggono e la provano con Node:

```bash
node tests/run.mjs
```

72 frasi originali in 9 categorie (Natale, Cucina, Modi di dire, Cinema,
Napoli e Italia, Sport, Musica, Animali, Casa e famiglia).
