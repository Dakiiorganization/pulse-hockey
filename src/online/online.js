// Online mode. The host simulates the game and sends its state. The guest displays it
// and only sends back the position of its own paddle.
//
// Both players see themselves at the bottom. The room always stores the host's view,
// so the guest rotates all positions by 180 degrees and swaps players 1 and 2.

import { FIELD_WIDTH, FIELD_HEIGHT, ITEM_RADIUS, GOAL_BANNER_STEPS, TOAST_STEPS } from "../logic/config.js";
import { modeSettings, game, puck, player1, player2, itemState } from "../logic/state.js";
import { movePaddle } from "../logic/physics.js";
import { updateEffects } from "../logic/items.js";
import { on, emit } from "../logic/events.js";
import { parsePoint, parseHostState } from "./validate.js";

const SEND_EVERY_STEPS = 2; // 60 steps per second, so 30 messages per second

let actions = {};
let backend = null; // firebase.js, only loaded when needed
let loadBackend = () => import("./firebase.js");

let role = null; // 'host' | 'guest'
let roomCode = "";
let opponentOnline = false;
let matchId = 0;
let attempt = 0; // detects whether connecting was cancelled in the meantime
let connecting = false;
let stepsSinceSend = 0;

let remotePaddle = null; // last received position of the opponent
let remotePuck = null;
let sentPaddle = null;

// Counters instead of single events: nothing gets lost
// even if a message is skipped.
const counters = { hit: 0, wall: 0, shield: 0, item: 0 };
let seenCounters = null;
let lastPickup = null;

const mirror = (pos) => ({ x: FIELD_WIDTH - pos.x, y: FIELD_HEIGHT - pos.y });

export const isGuest = () => role === "guest";
export const isHost = () => role === "host";

// Connects the online mode to main.js. Tests can pass in their own database.
export function bindOnline(newActions, newLoadBackend) {
    actions = newActions;
    if (newLoadBackend) loadBackend = newLoadBackend;
}

// ---------- Rooms ----------

function showRoomStatus() {
    if (isGuest()) actions.onStatus("Raum " + roomCode + " · Warte auf Start durch den Host...");
    else if (opponentOnline) actions.onStatus("Raum " + roomCode + " · Gegner ist da, los geht's!");
    else actions.onStatus("Raum-Code: " + roomCode + " · Warte auf Gegner...");
}

async function connect(message, openRoom) {
    if (connecting) {
        actions.onStatus("Einen Moment, die letzte Anfrage läuft noch...");
        return;
    }
    leave();
    const thisAttempt = attempt;
    connecting = true;
    actions.onStatus(message);
    try {
        backend = await loadBackend();
        await openRoom();
        if (thisAttempt !== attempt) backend.leaveRoom(); // cancelled in the meantime
    } catch (err) {
        if (thisAttempt === attempt) {
            role = null;
            actions.onStatus(err.name === "RoomError" ? err.message : "Online-Dienst nicht erreichbar.");
        }
    } finally {
        connecting = false;
    }
}

export function createRoom() {
    return connect("Erstelle Raum...", async () => {
        const thisAttempt = attempt;
        const code = await backend.createRoom(hostState(), (data) => {
            if (thisAttempt === attempt) receive("host", data);
        });
        if (thisAttempt !== attempt) return;
        role = "host";
        roomCode = code;
        actions.onRoomCode(code);
        showRoomStatus();
    });
}

export function joinRoom(input) {
    const code = String(input || "").trim();
    if (!/^\d{4}$/.test(code)) {
        if (!role) actions.onStatus("Bitte einen 4-stelligen Code eingeben.");
        return Promise.resolve();
    }
    return connect("Verbinde mit Raum...", async () => {
        const thisAttempt = attempt;
        roomCode = code;
        await backend.joinRoom(code, (data) => {
            if (thisAttempt === attempt) receive("guest", data);
        });
        if (thisAttempt !== attempt) return;
        role = "guest";
        if (game.phase === "menu") showRoomStatus();
    });
}

export function leave(roomExists = true) {
    attempt++;
    if (role) backend.leaveRoom(roomExists);
    role = null;
    opponentOnline = false;
    matchId = 0;
    remotePaddle = remotePuck = sentPaddle = null;
    actions.onStatus("");
}

// Ending a match: the host keeps the room, the guest leaves it.
export function leaveMatch() {
    if (isGuest()) leave();
}

export function canStart() {
    if (!role) actions.onStatus("Erst einen Raum erstellen oder beitreten.");
    else if (isGuest()) actions.onStatus("Nur der Host startet das Match.");
    else if (!opponentOnline) showRoomStatus();
    else return true;
    return false;
}

// ---------- Receiving ----------

function receive(newRole, data) {
    role = newRole;
    if (!data) {
        leave(false);
        if (game.phase !== "menu") actions.onReturnToMenu();
        actions.onStatus("Der Raum wurde geschlossen.");
        return;
    }

    const isOnline = Boolean(isHost() ? data.guestOnline : data.hostOnline);
    if (isOnline !== opponentOnline) {
        opponentOnline = isOnline;
        if (game.phase === "playing" && !isOnline) actions.onConnectionLost();
        else if (game.phase === "paused" && isOnline) actions.onConnectionBack();
    }

    if (isHost()) {
        remotePaddle = parsePoint(data.p2) ?? remotePaddle;
        if (game.phase === "menu" && roomCode) showRoomStatus();
    } else {
        const state = parseHostState(data);
        if (state) applyHostState(state);
    }
}

function applyHostState(data) {
    if (data.phase === "playing" && data.matchId !== matchId) {
        matchId = data.matchId;
        seenCounters = { ...data.counters };
        actions.onMatchStart();
        game.score1 = data.score2;
        game.score2 = data.score1;
        actions.onScore();
        remotePuck = null;
        sentPaddle = null;
        if (!opponentOnline) actions.onConnectionLost();
    } else if (data.phase === "menu" && game.phase !== "menu") {
        actions.onReturnToMenu();
        showRoomStatus();
    }
    if (game.phase !== "playing") return;

    remotePaddle = mirror(data.p1);
    const isFirst = remotePuck === null;
    remotePuck = { ...mirror(data.puck), vx: -data.puck.vx, vy: -data.puck.vy };
    if (isFirst) Object.assign(puck, remotePuck, { lastX: remotePuck.x, lastY: remotePuck.y });

    player2.bigTimer = data.effects[0];
    player2.miniTimer = data.effects[1];
    player2.shieldTimer = data.effects[2];
    player1.bigTimer = data.effects[3];
    player1.miniTimer = data.effects[4];
    player1.shieldTimer = data.effects[5];

    const item = data.item;
    itemState.activeItem = item
        ? { ...mirror(item), radius: ITEM_RADIUS, type: item.type }
        : null;

    replayEvents(data);

    if (data.phase === "over") {
        game.winner = 3 - data.winner;
        actions.onMatchEnd();
    }
}

// Triggers the same sounds and effects for the guest as for the host
function replayEvents(data) {
    const isNew = (name) => data.counters[name] !== seenCounters[name];
    const at = { x: remotePuck.x, y: remotePuck.y };

    if (isNew("hit")) {
        const player = at.y > FIELD_HEIGHT / 2 ? 1 : 2;
        emit("hit", { ...at, player: player, speed: Math.hypot(remotePuck.vx, remotePuck.vy) });
    }
    if (isNew("wall")) emit("wall", at);
    if (isNew("shield")) emit("shield", at);
    if (isNew("item") && data.pickup) {
        itemState.toastTimer = TOAST_STEPS;
        emit("item", {
            ...at,
            owner: 3 - data.pickup.owner,
            type: data.pickup.type
        });
    }
    seenCounters = { ...data.counters };

    const scorer = data.score2 > game.score1 ? 1 : data.score1 > game.score2 ? 2 : 0;
    game.score1 = data.score2;
    game.score2 = data.score1;
    if (scorer) {
        actions.onScore();
        emit("goal", { scorer: scorer, x: FIELD_WIDTH / 2, y: scorer === 1 ? 0 : FIELD_HEIGHT });
    }
    game.goalBannerTimer = data.banner ? GOAL_BANNER_STEPS : 0;
}

// ---------- Sending ----------

for (const name of Object.keys(counters)) {
    on(name, (e) => {
        if (!isHost()) return;
        counters[name]++;
        if (name === "item") lastPickup = { owner: e.owner, id: e.type.id };
    });
}

function hostState() {
    const item = itemState.activeItem;
    return {
        matchId: matchId,
        // For the guest, an interruption still counts as a running match
        phase: game.phase === "paused" ? "playing" : game.phase,
        winner: game.winner,
        score1: game.score1,
        score2: game.score2,
        banner: game.goalBannerTimer > 0,
        p1: { x: player1.x, y: player1.y },
        puck: { x: puck.x, y: puck.y, vx: puck.vx, vy: puck.vy },
        effects: [
            player1.bigTimer, player1.miniTimer, player1.shieldTimer,
            player2.bigTimer, player2.miniTimer, player2.shieldTimer
        ],
        item: item ? { id: item.type.id, x: item.x, y: item.y } : null,
        counters: { ...counters },
        pickup: lastPickup
    };
}

// force = true sends immediately. Needed for start, goal and match end, because
// there may be no further message afterwards.
export function sendState(force) {
    if (!isHost()) return;
    stepsSinceSend++;
    if (!force && stepsSinceSend < SEND_EVERY_STEPS) return;
    stepsSinceSend = 0;
    backend.send(hostState());
}

export function matchStarted() {
    if (!isHost() || modeSettings.opponent !== "online") return;
    matchId = Date.now();
    remotePaddle = null;
    backend.send({ ...hostState(), p2: { x: player2.x, y: player2.y } });
}

// ---------- Per game step ----------

// The opponent arrives in jumps, so we glide half of the remaining distance per step.
function followRemotePaddle() {
    if (!remotePaddle) return;
    movePaddle(
        player2,
        player2.x + (remotePaddle.x - player2.x) * 0.5,
        player2.y + (remotePaddle.y - player2.y) * 0.5,
        false
    );
}

export function hostStep() {
    if (isHost()) followRemotePaddle();
}

export function guestStep() {
    updateEffects();
    followRemotePaddle();

    if (remotePuck) {
        // Let the puck roll on by itself between two messages
        const r = puck.radius;
        remotePuck.x = Math.max(r, Math.min(FIELD_WIDTH - r, remotePuck.x + remotePuck.vx));
        remotePuck.y = Math.max(r, Math.min(FIELD_HEIGHT - r, remotePuck.y + remotePuck.vy));

        const dx = remotePuck.x - puck.x;
        const dy = remotePuck.y - puck.y;
        if (Math.hypot(dx, dy) > 150) { // e.g. after a goal: jump directly
            puck.x = puck.lastX = remotePuck.x;
            puck.y = puck.lastY = remotePuck.y;
            puck.trail = [];
        } else {
            puck.x += dx * 0.5;
            puck.y += dy * 0.5;
            puck.trail.push({ x: puck.x, y: puck.y });
            if (puck.trail.length > 7) puck.trail.shift();
        }
    }

    stepsSinceSend++;
    const moved = !sentPaddle || sentPaddle.x !== player1.x || sentPaddle.y !== player1.y;
    if (moved && stepsSinceSend >= SEND_EVERY_STEPS) {
        stepsSinceSend = 0;
        sentPaddle = { x: player1.x, y: player1.y };
        backend.send({ p2: mirror(player1) });
    }
}
