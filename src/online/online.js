// AUFGABE: Online-Modus: verbindet die Räume in Firebase mit dem Spielzustand.

import { FIELD_WIDTH, FIELD_HEIGHT } from "../logic/config.js";
import { modeSettings, game, puck, player1, player2 } from "../logic/state.js";
import { movePaddle } from "../logic/physics.js";
import { setOnlineStatus, setRoomCode, updateMenu, updateScore } from "../menu.js";
import {
    mpState, leaveRoom, createOnlineRoom, joinOnlineRoom, syncHostState, syncGuestPaddle
} from "./firebase.js";

let actions = {};
export const bindOnline = (newActions) => { actions = newActions; };
export const isGuest = () => mpState.role === "guest";
export const isHost = () => mpState.role === "host";

function hostState() {
    return {
        p1: { x: player1.x, y: player1.y },
        puck: { x: puck.x, y: puck.y, vx: puck.vx, vy: puck.vy },
        score1: game.score1,
        score2: game.score2,
        started: game.phase === "playing",
        winner: game.winner || null
    };
}

function onSnapshot(data) {
    if (isHost()) {
        if (data.guestJoined && game.phase === "menu") setOnlineStatus("Raum " + mpState.roomCode + " · Gegner bereit!");
        if (data.p2) movePaddle(player2, data.p2.x, data.p2.y, false);
        return;
    }
    if (data.started && game.phase !== "playing") actions.onMatchStart();
    player2.x = FIELD_WIDTH - data.p1.x;
    player2.y = FIELD_HEIGHT - data.p1.y;
    puck.x = FIELD_WIDTH - data.puck.x;
    puck.y = FIELD_HEIGHT - data.puck.y;
    game.score1 = data.score2;
    game.score2 = data.score1;
    updateScore();
    if (data.winner && game.phase === "playing") {
        game.winner = 3 - data.winner;
        actions.onMatchEnd();
    }
}

export async function createRoom() {
    setOnlineStatus("Erstelle Raum...");
    try {
        const code = await createOnlineRoom(hostState(), onSnapshot);
        setRoomCode(code);
        setOnlineStatus("Raum-Code: " + code + " · Warte auf Gegner...");
    } catch (err) {
        setOnlineStatus("Fehler beim Erstellen des Raums.");
    }
}

export async function joinRoom(code) {
    setOnlineStatus("Verbinde mit Raum...");
    try {
        await joinOnlineRoom(code, onSnapshot);
        setOnlineStatus("Verbunden mit Raum " + mpState.roomCode + " · Warte auf Host-Start...");
        updateMenu();
    } catch (err) {
        setOnlineStatus(err.message || "Beitritt fehlgeschlagen.");
    }
}

export function canStart() {
    if (isGuest()) setOnlineStatus("Nur der Host startet das Match.");
    return !isGuest();
}

export function leave() {
    leaveRoom();
    setOnlineStatus("");
}
export const leaveMatch = leave;
export const matchStarted = () => sendState(true);
export const hostStep = () => {};

export function guestStep() {
    syncGuestPaddle({ x: FIELD_WIDTH - player1.x, y: FIELD_HEIGHT - player1.y });
}

export function sendState() {
    if (isHost()) syncHostState(hostState());
}
