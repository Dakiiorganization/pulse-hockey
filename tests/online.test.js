// Tests für den Online-Modus mit einer nachgebauten Datenbank (ohne Internet).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { game, puck, player1, player2, modeSettings, resetMatch } from "../src/logic/state.js";
import * as online from "../src/online/online.js";

let sent, receive, status, calls, failWith;

const backend = {
    async createRoom(state, onData) { if (failWith) throw failWith; receive = onData; return "1234"; },
    async joinRoom(code, onData) { if (failWith) throw failWith; receive = onData; },
    leaveRoom() { calls.push("left"); },
    send(values) { sent.push(structuredClone(values)); }
};

online.bindOnline({
    onStatus: (text) => { status = text; },
    onRoomCode() {},
    onScore() {},
    onMatchStart() { calls.push("start"); resetMatch(); game.phase = "playing"; },
    onMatchEnd() { calls.push("end"); game.phase = "over"; },
    onReturnToMenu() { calls.push("menu"); game.phase = "menu"; },
    onConnectionLost() { calls.push("lost"); game.phase = "paused"; },
    onConnectionBack() { calls.push("back"); game.phase = "playing"; }
}, async () => backend);

beforeEach(() => {
    online.leave();
    modeSettings.opponent = "online";
    resetMatch();
    game.phase = "menu";
    sent = [];
    calls = [];
    failWith = null;
});

function hostData(changes) {
    return {
        createdAt: 1, hostOnline: true, guestOnline: true, matchId: 7, phase: "playing",
        winner: 0, score1: 0, score2: 0, banner: false,
        p1: { x: 100, y: 500 }, puck: { x: 90, y: 200, vx: 1, vy: 2 },
        effects: [0, 0, 0, 0, 0, 0], counters: { hit: 0, wall: 0, shield: 0, item: 0 },
        ...changes
    };
}

async function startAsHost() {
    await online.createRoom();
    receive({ createdAt: 1, hostOnline: true, guestOnline: true });
    game.phase = "playing";
    online.matchStarted();
}

test("Start erst, wenn ein Gegner da ist", async () => {
    assert.equal(online.canStart(), false);
    await online.createRoom();
    assert.equal(online.canStart(), false);
    receive({ createdAt: 1, guestOnline: true });
    assert.equal(online.canStart(), true);
});

test("Der Host schickt das Spielende sofort, auch direkt nach einer Nachricht", async () => {
    await startAsHost();
    online.sendState(true);
    Object.assign(game, { phase: "over", winner: 1, score1: 7 });
    online.sendState(true);
    assert.equal(sent.at(-1).phase, "over");
    assert.equal(sent.at(-1).score1, 7);
});

test("Der Gast sieht alles gespiegelt", async () => {
    await online.joinRoom("1234");
    receive(hostData({ score1: 2, effects: [300, 0, 0, 0, 0, 200], item: { id: "BIG", x: 60, y: 300 } }));
    online.guestStep();
    assert.equal(game.score2, 2);
    assert.ok(player2.bigTimer > 0 && player1.shieldTimer > 0);
    assert.ok(puck.x > 180 && puck.y > 320);
});

test("Spielende und Revanche kommen beim Gast an", async () => {
    await online.joinRoom("1234");
    receive(hostData());
    receive(hostData({ phase: "over", winner: 1, score1: 7 }));
    assert.equal(game.winner, 2);
    receive(hostData({ matchId: 8 }));
    assert.deepEqual(calls, ["start", "end", "start"]);
    assert.equal(game.score2, 0);
});

test("Verbindungsabbruch unterbricht das Match bis zur Rückkehr", async () => {
    await startAsHost();
    receive({ createdAt: 1, guestOnline: false });
    receive({ createdAt: 1, guestOnline: true });
    assert.deepEqual(calls, ["lost", "back"]);
});

test("Geschlossener Raum führt zurück ins Menü", async () => {
    await online.joinRoom("1234");
    receive(hostData());
    receive(null);
    assert.equal(game.phase, "menu");
    assert.equal(online.isGuest(), false);
    assert.match(status, /geschlossen/);
});

test("Fehler werden verständlich angezeigt", async () => {
    await online.joinRoom("12");
    assert.match(status, /4-stellig/);
    failWith = new Error("PERMISSION_DENIED");
    await online.createRoom();
    assert.equal(status, "Online-Dienst nicht erreichbar.");
    assert.equal(online.isHost(), false);
});
