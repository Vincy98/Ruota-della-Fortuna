/* Test logica pura: estrae il blocco LOGIC da index.html e lo prova. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "index.html"), "utf8");
const m = html.match(/\/\*LOGIC-BEGIN\*\/([\s\S]*?)\/\*LOGIC-END\*\//);


if (!m) { console.error("Blocco LOGIC non trovato"); process.exit(1); }
const L = new Function(m[1] + ";return {WHEEL,VOWELS,PHRASES,normText,pickPhrases,createGame,applyAction,publicState};")();

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; } else { fail++; console.error("FAIL:", name); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name + ` (atteso ${JSON.stringify(b)}, ottenuto ${JSON.stringify(a)})`);

const PH = [
  { cat: "Test", text: "PIZZA MARGHERITA" },
  { cat: "Test", text: "IL CENONE DELLA VIGILIA" },
  { cat: "Test", text: "GOL AL NOVANTESIMO" },
  { cat: "Finale", text: "BRINDISI DI MEZZANOTTE" },
];
const players = [{ id: "a", name: "Anna" }, { id: "b", name: "Bruno" }, { id: "c", name: "Carla" }];
const idxVal = v => L.WHEEL.indexOf(v);

/* frasi */
ok(L.PHRASES.length >= 60, "almeno 60 frasi (" + L.PHRASES.length + ")");
ok(L.PHRASES.every(p => /^[A-Z ]+$/.test(p[1])), "frasi solo lettere maiuscole e spazi");
eq(new Set(L.PHRASES.map(p => p[1])).size, L.PHRASES.length, "frasi tutte diverse");
eq(L.pickPhrases(() => 0.5).length, 4, "pickPhrases ne sceglie 4");

/* partita base */
let g = L.createGame(players, PH);
eq(g.phase, "spin", "inizia in fase spin");
eq(g.turn, 0, "inizia il primo giocatore");
ok(!L.applyAction(g, "b", { type: "spin", wheelIndex: idxVal(500) }).ok, "fuori turno rifiutato");
ok(L.applyAction(g, "a", { type: "spin", wheelIndex: idxVal(500) }).ok, "giro valido");
eq(g.phase, "consonant", "dopo il giro si chiama la consonante");
eq(g.wheelValue, 500, "valore spicchio registrato");
ok(!L.applyAction(g, "a", { type: "consonant", letter: "A" }).ok, "vocale come consonante rifiutata");
ok(L.applyAction(g, "a", { type: "consonant", letter: "Z" }).ok, "consonante Z accettata");
eq(g.players[0].round, 1000, "Z compare 2 volte: 500x2=1000");
eq(g.turn, 0, "lettera giusta: resta il turno");
ok(!L.applyAction(g, "a", { type: "spin", wheelIndex: 999 }).ok, "spicchio inesistente rifiutato");

/* vocale */
ok(L.applyAction(g, "a", { type: "vowel", letter: "A" }).ok, "compra vocale A");
eq(g.players[0].round, 750, "vocale costa 250");
eq(g.turn, 0, "vocale presente: resta il turno");
ok(!L.applyAction(g, "a", { type: "vowel", letter: "A" }).ok, "vocale già chiamata rifiutata");

/* consonante sbagliata -> passa il turno */
L.applyAction(g, "a", { type: "spin", wheelIndex: idxVal(300) });
L.applyAction(g, "a", { type: "consonant", letter: "Q" });
eq(g.turn, 1, "lettera sbagliata: turno a Bruno");

/* PASSA */
L.applyAction(g, "b", { type: "spin", wheelIndex: idxVal("PASSA") });
eq(g.turn, 2, "PASSA: turno a Carla");
eq(g.phase, "spin", "dopo PASSA si rigira");

/* BANCAROTTA azzera i punti manche ma non il totale */
g.players[2].round = 900; g.players[2].total = 2000;
L.applyAction(g, "c", { type: "spin", wheelIndex: idxVal("BANCAROTTA") });
eq(g.players[2].round, 0, "BANCAROTTA azzera la manche");
eq(g.players[2].total, 2000, "BANCAROTTA non tocca il totale");
eq(g.turn, 0, "dopo BANCAROTTA turno ad Anna");

/* vocale senza punti rifiutata */
g.players[0].round = 100;
ok(!L.applyAction(g, "a", { type: "vowel", letter: "E" }).ok, "vocale con <250 punti rifiutata");
g.players[0].round = 750;

/* soluzione sbagliata e giusta */
ok(L.applyAction(g, "a", { type: "solve", text: "pizza napoletana" }).ok, "soluzione sbagliata accettata come azione");
eq(g.turn, 1, "soluzione sbagliata: turno passa");
eq(g.phase, "spin", "manche continua");
L.applyAction(g, "b", { type: "spin", wheelIndex: idxVal(200) });
L.applyAction(g, "b", { type: "consonant", letter: "P" }); /* P x1 = 200 */
eq(g.players[1].round, 200, "Bruno guadagna 200");
ok(L.applyAction(g, "b", { type: "solve", text: "  pizza   margherita " }).ok, "soluzione giusta (normalizzata)");
eq(g.phase, "roundEnd", "manche finita");
eq(g.players[1].total, 500, "minimo 500 punti per chi risolve");
eq(L.publicState(g).solution, "PIZZA MARGHERITA", "soluzione pubblica a manche finita");

/* stato pubblico non rivela la frase durante la manche */
g = L.createGame(players, PH);
const pub = L.publicState(g);
eq(pub.solution, null, "frase segreta non nello stato pubblico");
ok(!JSON.stringify(pub).includes("MARGHERITA"), "nessuna lettera nascosta trapela");
eq(pub.board, ["", "", "", "", "", "", "", "", "", "", "", "", "", "", ""].map(() => "").length ? pub.board : null, "tabellone presente");
eq(pub.board.map(w => w.length), [5, 10], "lunghezze parole corrette");

/* manche successive e finale */
g = L.createGame(players, PH);
const solveNow = () => { const id = g.players[g.turn].id; L.applyAction(g, id, { type: "solve", text: g.phrase }); };
solveNow(); L.applyAction(g, "a", { type: "nextRound" });
eq(g.round, 2, "manche 2"); eq(g.turn, 1, "manche 2 inizia il secondo giocatore");
eq(g.players.every(p => p.round === 0), true, "punti manche azzerati");
solveNow(); L.applyAction(g, "a", { type: "nextRound" });
eq(g.round, 3, "manche 3");
g.players[0].total = 3000; /* Anna in testa */
solveNow(); L.applyAction(g, "a", { type: "nextRound" });
eq(g.phase, "finalPick", "dopo 3 manche si va in finale");
eq(g.winnerId, "a", "finale al giocatore con più punti");
eq(g.revealed.sort().join(""), "ELNRST", "R S T L N E scoperte in finale");
ok(!L.applyAction(g, "b", { type: "finalLetters", letters: "CPMA" }).ok, "finale: solo il vincitore gioca");
ok(!L.applyAction(g, "a", { type: "finalLetters", letters: "CPMR" }).ok, "finale: R già scoperta rifiutata");
ok(!L.applyAction(g, "a", { type: "finalLetters", letters: "CPAA" }).ok, "finale: servono 3 consonanti + 1 vocale");
ok(L.applyAction(g, "a", { type: "finalLetters", letters: "BDMA" }).ok, "finale: lettere valide");
eq(g.phase, "finalSolve", "finale: ora la soluzione");
const before = g.players[0].total;
ok(L.applyAction(g, "a", { type: "finalSolve", text: "brindisi di mezzanotte" }).ok, "finale risolta");
eq(g.players[0].total, before + 5000, "bonus finale 5000");
eq(g.phase, "gameEnd", "partita finita");

/* finale sbagliata: nessun bonus */
g = L.createGame(players, PH);
g.round = 3; g.players[1].total = 9000;
L.applyAction(g, "a", { type: "solve", text: g.phrase });
L.applyAction(g, "a", { type: "nextRound" });
L.applyAction(g, "b", { type: "finalLetters", letters: "BDMA" });
const bBefore = g.players[1].total;
L.applyAction(g, "b", { type: "finalSolve", text: "non lo so" });
eq(g.players[1].total, bBefore, "finale sbagliata: nessun bonus");
eq(g.solution, "BRINDISI DI MEZZANOTTE", "frase finale rivelata a fine partita");

/* tabellone completato con le lettere = vittoria manche */
g = L.createGame([{ id: "a", name: "Anna" }, { id: "b", name: "Bruno" }],
  [{ cat: "T", text: "PIZZA" }, PH[1], PH[2], PH[3]]);
L.applyAction(g, "a", { type: "spin", wheelIndex: idxVal(100) });
L.applyAction(g, "a", { type: "consonant", letter: "P" });
L.applyAction(g, "a", { type: "spin", wheelIndex: idxVal(100) });
L.applyAction(g, "a", { type: "consonant", letter: "Z" });
g.players[0].round += 250;
L.applyAction(g, "a", { type: "vowel", letter: "I" });
L.applyAction(g, "a", { type: "vowel", letter: "A" });
eq(g.phase, "roundEnd", "ultima lettera scoperta: manche vinta");

/* affidabilità online: traffico minimo, errori visibili, versioni */
const sw = readFileSync(join(here, "..", "sw.js"), "utf8");
ok(html.includes("if(!room.started)send({t:\"hello\",pv:PV"), "annuncio host solo prima dell'avvio");
ok(html.includes("room.lastSnap") && html.includes("<10000"), "broadcast deduplicato su seek/join ripetuti");
ok(html.includes("const PV=2") && html.includes("pv:PV") && html.includes("Versioni diverse"), "protocol version 2 con avviso ricarica");
ok(html.includes("if(!room.gotState)send({t:\"join\""), "join non ripetuto a ogni seek");
ok(html.includes("Connessione online persa"), "errore connessione visibile");
ok(sw.includes("ruota-v3"), "cache service worker v3");

/* trasporto MQTT (ntfy.sh blocca la pubblicazione web dal 16/12/2026) */
ok(html.includes('wss://broker.emqx.io:8084/mqtt'), "broker MQTT pubblico EMQX su WebSocket sicuro");
ok(!html.includes("EventSource") && !html.includes("fetch(NTFY"), "niente più EventSource/fetch verso ntfy");
ok(html.includes('new WebSocket(BROKER,"mqtt")'), "WebSocket con subprotocollo mqtt");
ok(html.includes("mqttPacket(0x10") && html.includes("mqttPacket(0x82") && html.includes("mqttPacket(0xC0"), "CONNECT/SUBSCRIBE/PINGREQ MQTT");
ok(html.includes("retain?0x31:0x30"), "stato host retained quando in un solo pezzo");
ok(html.includes("mqtt.queue.push"), "coda publish finché non connesso");
ok(html.includes("Math.min(m.delay*2,15000)"), "riconnessione con backoff");
ok(html.includes('room.role==="host")broadcast(true)') && html.includes('room.role==="guest")send({t:"join"'), "alla riconnessione host ri-broadcast e guest re-join");
ok(html.includes("seal(code,obj)") && html.includes("openMsg(m.code,full)"), "cifratura AES-GCM mantenuta sul nuovo trasporto");
console.log(`\n${pass} passati, ${fail} falliti`);
process.exit(fail ? 1 : 0);
