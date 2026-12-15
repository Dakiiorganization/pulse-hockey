// Tests for the online mode with a fake database (no internet needed).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { game, puck, player1, player2, itemState, modeSettings, resetMatch } from "../src/logic/state.js";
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

test("The match can only start once an opponent has joined", async () => {
    assert.equal(online.canStart(), false);
    await online.createRoom();
    assert.equal(online.canStart(), false);
    receive({ createdAt: 1, guestOnline: true });
    assert.equal(online.canStart(), true);
});

test("The host sends the match end immediately, even right after another message", async () => {
    await startAsHost();
    online.sendState(true);
    Object.assign(game, { phase: "over", winner: 1, score1: 7 });
    online.sendState(true);
    assert.equal(sent.at(-1).phase, "over");
    assert.equal(sent.at(-1).score1, 7);
});

test("The guest sees everything mirrored", async () => {
    await online.joinRoom("1234");
    receive(hostData({ score1: 2, effects: [300, 0, 0, 0, 0, 200], item: { id: "BIG", x: 60, y: 300 } }));
    online.guestStep();
    assert.equal(game.score2, 2);
    assert.ok(player2.bigTimer > 0 && player1.shieldTimer > 0);
    assert.ok(puck.x > 180 && puck.y > 320);
});

test("Match end and rematch reach the guest", async () => {
    await online.joinRoom("1234");
    receive(hostData());
    receive(hostData({ phase: "over", winner: 1, score1: 7 }));
    assert.equal(game.winner, 2);
    receive(hostData({ matchId: 8 }));
    assert.deepEqual(calls, ["start", "end", "start"]);
    assert.equal(game.score2, 0);
});

test("A lost connection pauses the match until the opponent returns", async () => {
    await startAsHost();
    receive({ createdAt: 1, guestOnline: false });
    receive({ createdAt: 1, guestOnline: true });
    assert.deepEqual(calls, ["lost", "back"]);
});

test("A closed room leads back to the menu", async () => {
    await online.joinRoom("1234");
    receive(hostData());
    receive(null);
    assert.equal(game.phase, "menu");
    assert.equal(online.isGuest(), false);
    assert.match(status, /geschlossen/);
});

test("Errors are shown in plain language", async () => {
    await online.joinRoom("12");
    assert.match(status, /4-stellig/);
    failWith = new Error("PERMISSION_DENIED");
    await online.createRoom();
    assert.equal(status, "Online-Dienst nicht erreichbar.");
    assert.equal(online.isHost(), false);
});

test("Broken or hostile data from the database is ignored", async () => {
    await online.joinRoom("1234");
    receive(hostData({ item: { id: "XXX", x: 1, y: 1 }, effects: null, counters: null, pickup: "x" }));
    assert.equal(itemState.activeItem, null);
    for (const bad of [{ puck: null }, { p1: { x: "a", y: 1 } }, { phase: "hack" }, { matchId: {} }]) {
        receive(hostData(bad));
    }
    receive(hostData({ puck: { x: 1e9, y: -1e9, vx: "x", vy: 1e9 }, score1: 999 }));
    online.guestStep();
    assert.ok(Number.isFinite(puck.x) && Number.isFinite(puck.y));
    assert.equal(game.score2, 7);

    await startAsHost();
    receive({ createdAt: 1, guestOnline: true, p2: { x: "a" } });
    online.hostStep();
    assert.ok(Number.isFinite(player2.x) && Number.isFinite(player2.y));
});
