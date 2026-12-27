/* Simulazione due client: host autoritativo + ospite che manda azioni.
   L'ospite vede solo lo stato pubblico serializzato (come via MQTT). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "index.html"), "utf8");
const m = html.match(/\/\*LOGIC-BEGIN\*\/([\s\S]*?)\/\*LOGIC-END\*\//);
const L = new Function(m[1] + ";return {WHEEL,createGame,applyAction,publicState};")();

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error("FAIL:", n); } };

const PH = [
  { cat: "Cucina", text: "PIZZA MARGHERITA" },
  { cat: "Natale", text: "IL CENONE DELLA VIGILIA" },
  { cat: "Sport", text: "GOL AL NOVANTESIMO" },
  { cat: "Finale", text: "BRINDISI DI MEZZANOTTE" },
];
/* host */
const host = { players: [{ id: "host", name: "Vincenzo" }], game: null, seq: 0 };
/* ospite: riceve solo JSON pubblico */
const guest = { id: "guest1", pub: null, seq: 0 };
function broadcast() {
  host.seq++;
  const wire = JSON.stringify({ seq: host.seq, pub: host.game ? L.publicState(host.game) : null, players: host.players });
  const d = JSON.parse(wire); /* come se arrivasse dal broker MQTT */
  if (d.seq > guest.seq) { guest.seq = d.seq; guest.pub = d.pub; }
  return wire;
}
function guestAct(action) {
  /* l'host estrae lo spicchio per spinReq, come nel gioco vero */
  if (action.type === "spinReq") action = { type: "spin", wheelIndex: L.WHEEL.indexOf(400) };
  const r = L.applyAction(host.game, guest.id, action);
  broadcast();
  return r;
}
function hostAct(action) { const r = L.applyAction(host.game, "host", action); broadcast(); return r; }

/* join ospite */
host.players.push({ id: guest.id, name: "Amico" });
host.game = L.createGame(host.players, PH);
const wire0 = broadcast();
ok(guest.pub && guest.pub.board.join(" ") === "_____ __________", "ospite vede il tabellone coperto");
ok(!wire0.includes("MARGHERITA") && !wire0.includes("PIZZA"), "la frase segreta NON viaggia verso l'ospite");

/* host gira e sbaglia lettera -> turno all'ospite */
hostAct({ type: "spin", wheelIndex: L.WHEEL.indexOf(500) });
ok(guest.pub.phase === "consonant" && guest.pub.wheelValue === 500, "ospite vede giro e valore");
hostAct({ type: "consonant", letter: "Q" });
ok(guest.pub.turn === 1, "turno passato all'ospite");

/* ospite fuori turno / azioni invalide */
ok(!hostAct({ type: "spin", wheelIndex: 0 }).ok, "host fuori turno rifiutato");

/* ospite gira (spinReq), chiama Z: 400x2 */
ok(guestAct({ type: "spinReq" }).ok, "ospite chiede il giro, host estrae");
eq400: { ok(guest.pub.wheelValue === 400, "spicchio estratto dall'host: 400"); }
ok(guestAct({ type: "consonant", letter: "Z" }).ok, "ospite chiama Z");
ok(guest.pub.players[1].round === 800, "ospite guadagna 800 punti");
ok(guest.pub.board[0] === "__ZZ_", "lettere scoperte visibili all'ospite");
ok(guest.pub.turn === 1, "ospite resta di turno");

/* ospite compra vocale e risolve */
ok(guestAct({ type: "vowel", letter: "A" }).ok, "ospite compra la A");
ok(guest.pub.players[1].round === 550, "vocale pagata 250");
ok(guestAct({ type: "solve", text: "pizza margherita" }).ok, "ospite risolve");
ok(guest.pub.phase === "roundEnd" && guest.pub.solution === "PIZZA MARGHERITA", "soluzione rivelata a fine manche");
ok(guest.pub.players[1].total === 550, "punti manche accreditati al totale");

/* avanti fino alla finale con sole azioni host/ospite alternate */
for (let r = 0; r < 2; r++) {
  hostAct({ type: "nextRound" });
  const turnId = host.game.players[host.game.turn].id;
  const act = turnId === "host" ? hostAct : guestAct;
  act({ type: "solve", text: host.game.phrase });
}
hostAct({ type: "nextRound" });
ok(guest.pub.phase === "finalPick", "finale raggiunta in simulazione");
const winner = guest.pub.winnerId;
const wAct = winner === "host" ? hostAct : guestAct;
ok(wAct({ type: "finalLetters", letters: "BDMA" }).ok, "vincitore sceglie le lettere");
ok(wAct({ type: "finalSolve", text: "brindisi di mezzanotte" }).ok, "vincitore risolve la finale");
ok(guest.pub.phase === "gameEnd" && guest.pub.finalBonus === 5000, "bonus finale accreditato");

console.log(`\nSimulazione host+ospite: ${pass} passati, ${fail} falliti`);
process.exit(fail ? 1 : 0);
