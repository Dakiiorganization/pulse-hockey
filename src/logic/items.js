// AUFGABE: Items erscheinen lassen, einsammeln und ihre Wirkung starten und beenden.

import {
    FIELD_WIDTH,
    FIELD_HEIGHT,
    BASE_PADDLE_RADIUS,
    BIG_PADDLE_RADIUS,
    MINI_PADDLE_RADIUS,
    EFFECT_STEPS,
    NEXT_ITEM_STEPS,
    TOAST_STEPS
} from "./config.js";
import { game, puck, player1, player2, itemState, modeSettings, getActiveItemPool } from "./state.js";
import { movePaddle } from "./physics.js";
import { emit } from "./events.js";

export function spawnItem() {
    const pool = getActiveItemPool();
    if (pool.length === 0) return;

    const type = pool[Math.floor(Math.random() * pool.length)];
    const marginX = 55;
    const x = marginX + Math.random() * (FIELD_WIDTH - marginX * 2);
    const y = FIELD_HEIGHT / 2 + (Math.random() * 140 - 70);

    itemState.activeItem = {
        x: x,
        y: y,
        radius: 18,
        type: type
    };
}

export function applyItem(type) {
    const owner = game.lastHitter === 1 ? player1 : player2;
    const opponent = game.lastHitter === 1 ? player2 : player1;

    if (type.id === "BIG") {
        owner.bigTimer = EFFECT_STEPS;
        owner.miniTimer = 0;
    } else if (type.id === "MINI") {
        opponent.miniTimer = EFFECT_STEPS;
        opponent.bigTimer = 0;
    } else if (type.id === "SHIELD") {
        owner.shieldTimer = EFFECT_STEPS;
    } else if (type.id === "SPEED") {
        // 55 % schneller, aber mindestens Tempo 9 und höchstens das Tempolimit
        const speed = Math.hypot(puck.vx, puck.vy) || 1;
        const target = Math.min(puck.maxSpeed, Math.max(9, speed * 1.55));
        puck.vx = (puck.vx / speed) * target;
        puck.vy = (puck.vy / speed) * target;
    }

    itemState.toastTimer = TOAST_STEPS;
    emit("item", { type: type, owner: game.lastHitter, x: puck.x, y: puck.y });
}

// Zählt laufende Effekte herunter und passt die Schlägergrößen an.
export function updateEffects() {
    for (const player of [player1, player2]) {
        if (player.bigTimer > 0) player.bigTimer--;
        if (player.miniTimer > 0) player.miniTimer--;
        if (player.shieldTimer > 0) player.shieldTimer--;

        if (player.bigTimer > 0) player.radius = BIG_PADDLE_RADIUS;
        else if (player.miniTimer > 0) player.radius = MINI_PADDLE_RADIUS;
        else player.radius = BASE_PADDLE_RADIUS;

        // Ein gewachsener Schläger darf nicht über den Rand ragen
        movePaddle(player, player.x, player.y, player === player1);
    }

    if (itemState.toastTimer > 0) itemState.toastTimer--;
}

export function updateItemSpawn() {
    if (modeSettings.mode === "classic" || itemState.activeItem) return;
    itemState.spawnTimer--;
    if (itemState.spawnTimer <= 0) {
        spawnItem();
        itemState.spawnTimer = NEXT_ITEM_STEPS;
    }
}

export function checkItemPickup() {
    const item = itemState.activeItem;
    if (!item) return;
    if (Math.hypot(puck.x - item.x, puck.y - item.y) < puck.radius + item.radius) {
        applyItem(item.type);
        itemState.activeItem = null;
    }
}
