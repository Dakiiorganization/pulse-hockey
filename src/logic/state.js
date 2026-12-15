// AUFGABE: Der komplette Spielzustand (Punkte, Puck, Schläger, Items, Einstellungen)
//          und die Funktionen, die ihn zurücksetzen.

import {
    FIELD_WIDTH,
    FIELD_HEIGHT,
    BASE_PADDLE_RADIUS,
    FIRST_ITEM_STEPS,
    ITEM_TYPES
} from "./config.js";

export const modeSettings = {
    opponent: "2p", // '2p' | 'bot' | 'online'
    botDifficulty: "medium",
    mode: "all",
    enabledItems: {
        BIG: true,
        MINI: true,
        SHIELD: true,
        SPEED: true
    }
};

export function getActiveItemPool() {
    if (modeSettings.mode === "classic") return [];
    if (modeSettings.mode === "all") return ITEM_TYPES.slice();
    return ITEM_TYPES.filter(function(it) {
        return Boolean(modeSettings.enabledItems[it.id]);
    });
}

export const game = {
    phase: "menu", // 'menu' | 'playing' | 'paused' | 'over'
    score1: 0,
    score2: 0,
    winner: 0, // 0 = noch offen, sonst 1 (unten) oder 2 (oben)
    goalBannerText: "",
    goalBannerTimer: 0,
    serveDirY: 1,
    lastHitter: 1,
    animPhase: 0
};

export const puck = {
    x: FIELD_WIDTH / 2,
    y: FIELD_HEIGHT / 2,
    radius: 15,
    vx: 0,
    vy: 0,
    maxSpeed: 18,
    friction: 0.992,
    color: "#ff2a85",
    trail: []
};

export const player1 = {
    x: FIELD_WIDTH / 2,
    y: FIELD_HEIGHT - 90,
    prevX: FIELD_WIDTH / 2,
    prevY: FIELD_HEIGHT - 90,
    vx: 0,
    vy: 0,
    radius: BASE_PADDLE_RADIUS,
    color: "#00e5ff",
    touchId: null,
    bigTimer: 0,
    miniTimer: 0,
    shieldTimer: 0
};

export const player2 = {
    x: FIELD_WIDTH / 2,
    y: 90,
    prevX: FIELD_WIDTH / 2,
    prevY: 90,
    vx: 0,
    vy: 0,
    radius: BASE_PADDLE_RADIUS,
    color: "#ffb020",
    touchId: null,
    bigTimer: 0,
    miniTimer: 0,
    shieldTimer: 0
};

export const itemState = {
    activeItem: null,
    spawnTimer: FIRST_ITEM_STEPS,
    toastText: "",
    toastTimer: 0
};

export function clearAllEffects() {
    const list = [player1, player2];
    for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.bigTimer = 0;
        p.miniTimer = 0;
        p.shieldTimer = 0;
        p.radius = BASE_PADDLE_RADIUS;
    }
    itemState.activeItem = null;
    itemState.spawnTimer = FIRST_ITEM_STEPS;
    itemState.toastTimer = 0;
}

export function resetPaddles() {
    player1.x = FIELD_WIDTH / 2;
    player1.y = FIELD_HEIGHT - 90;
    player1.prevX = player1.x;
    player1.prevY = player1.y;
    player1.vx = 0;
    player1.vy = 0;

    player2.x = FIELD_WIDTH / 2;
    player2.y = 90;
    player2.prevX = player2.x;
    player2.prevY = player2.y;
    player2.vx = 0;
    player2.vy = 0;

    for (const p of [player1, player2]) {
        p.lastX = p.x;
        p.lastY = p.y;
    }
}

// Puck ruhend in die Mitte legen
export function centerPuck() {
    puck.x = puck.lastX = FIELD_WIDTH / 2;
    puck.y = puck.lastY = FIELD_HEIGHT / 2;
    puck.vx = 0;
    puck.vy = 0;
    puck.trail = [];
}

// Anstoß: Puck aus der Mitte nach oben (-1) oder unten (1) spielen
export function servePuck(serveDirY) {
    centerPuck();
    puck.vx = Math.random() * 4 - 2;
    puck.vy = serveDirY * 4.5;
    game.lastHitter = serveDirY > 0 ? 2 : 1;
}

// Alles auf Anfang, für ein neues Match oder die Rückkehr ins Menü
export function resetMatch() {
    game.score1 = 0;
    game.score2 = 0;
    game.winner = 0;
    game.goalBannerText = "";
    game.goalBannerTimer = 0;
    clearAllEffects();
    resetPaddles();
    centerPuck();
}

// Anzeigename: 1 = unten, 2 = oben
export function playerName(number) {
    if (modeSettings.opponent === "online") return number === 1 ? "Du" : "Gegner";
    if (modeSettings.opponent === "bot" && number === 2) return "Bot";
    return "Spieler " + number;
}
