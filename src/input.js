// AUFGABE: Touch- und Maussteuerung der Schläger.

import { FIELD_WIDTH, FIELD_HEIGHT } from "./logic/config.js";
import { game, player1, player2, modeSettings } from "./logic/state.js";
import { movePaddle } from "./logic/physics.js";

const canvas = document.getElementById("gameCanvas");
let isMouseDown = false;

// Bildschirm-Position in Spielfeld-Koordinaten umrechnen
function getFieldPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: ((event.clientX - rect.left) / rect.width) * FIELD_WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * FIELD_HEIGHT
    };
}

const topIsHuman = () => modeSettings.opponent === "2p";

// Vergisst alle Finger, z. B. bei Matchstart oder wenn die App in den Hintergrund geht.
export function releaseInput() {
    player1.touchId = null;
    player2.touchId = null;
    isMouseDown = false;
}

canvas.addEventListener("touchstart", function(e) {
    e.preventDefault();
    if (game.phase !== "playing") return;
    for (const touch of e.changedTouches) {
        const pos = getFieldPos(touch);
        const isBottom = pos.y >= FIELD_HEIGHT / 2;
        const player = isBottom ? player1 : player2;
        if (!isBottom && !topIsHuman()) continue;
        if (player.touchId !== null) continue;
        player.touchId = touch.identifier;
        movePaddle(player, pos.x, pos.y, isBottom);
    }
}, { passive: false });

canvas.addEventListener("touchmove", function(e) {
    e.preventDefault();
    if (game.phase !== "playing") return;
    for (const touch of e.changedTouches) {
        const pos = getFieldPos(touch);
        if (touch.identifier === player1.touchId) movePaddle(player1, pos.x, pos.y, true);
        else if (touch.identifier === player2.touchId) movePaddle(player2, pos.x, pos.y, false);
    }
}, { passive: false });

// touchcancel kommt statt touchend, wenn das System unterbricht (z. B. durch einen Anruf)
for (const name of ["touchend", "touchcancel"]) {
    canvas.addEventListener(name, function(e) {
        for (const touch of e.changedTouches) {
            if (touch.identifier === player1.touchId) player1.touchId = null;
            if (touch.identifier === player2.touchId) player2.touchId = null;
        }
    });
}

function moveWithMouse(e) {
    if (!isMouseDown || game.phase !== "playing") return;
    const pos = getFieldPos(e);
    const isBottom = pos.y >= FIELD_HEIGHT / 2;
    if (isBottom) movePaddle(player1, pos.x, pos.y, true);
    else if (topIsHuman()) movePaddle(player2, pos.x, pos.y, false);
}

canvas.addEventListener("mousedown", function(e) {
    isMouseDown = true;
    moveWithMouse(e);
});
canvas.addEventListener("mousemove", moveWithMouse);
window.addEventListener("mouseup", function() { isMouseDown = false; });
