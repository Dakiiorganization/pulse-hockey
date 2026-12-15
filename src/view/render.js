// AUFGABE: Zeichnet das Spielfeld mit allem, was darauf liegt, auf das Canvas.
//          Diese Datei liest den Spielzustand nur, sie verändert ihn nie.

import { FIELD_WIDTH, FIELD_HEIGHT, GOAL_LEFT, GOAL_WIDTH } from "../logic/config.js";
import { game, puck, player1, player2, itemState, modeSettings } from "../logic/state.js";
import { drawParticles } from "./particles.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Auf scharfen Displays mit mehr Pixeln zeichnen. Alle Koordinaten bleiben in
// Spiel-Einheiten (360 x 640), das Canvas rechnet sie selbst um.
const pixelScale = Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1)));
canvas.width = FIELD_WIDTH * pixelScale;
canvas.height = FIELD_HEIGHT * pixelScale;
ctx.scale(pixelScale, pixelScale);

// Position zwischen zwei Spielschritten (für flüssige Bewegung)
function between(body, progress) {
    return {
        x: body.lastX + (body.x - body.lastX) * progress,
        y: body.lastY + (body.y - body.lastY) * progress
    };
}

function drawField() {

    ctx.save();

    ctx.strokeStyle = "rgba(148, 175, 255, 0.045)";
    ctx.lineWidth = 1;
    const gridSize = 36;
    for (let gx = gridSize; gx < FIELD_WIDTH; gx += gridSize) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, FIELD_HEIGHT);
        ctx.stroke();
    }
    for (let gy = gridSize; gy < FIELD_HEIGHT; gy += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(FIELD_WIDTH, gy);
        ctx.stroke();
    }

    const centerGlow = ctx.createRadialGradient(
        FIELD_WIDTH / 2,
        FIELD_HEIGHT / 2,
        8,
        FIELD_WIDTH / 2,
        FIELD_HEIGHT / 2,
        130
    );
    centerGlow.addColorStop(0, "rgba(0, 229, 255, 0.08)");
    centerGlow.addColorStop(1, "rgba(0, 229, 255, 0)");
    ctx.fillStyle = centerGlow;
    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 130, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 176, 32, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, 0, 74, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = "rgba(0, 229, 255, 0.16)";
    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT, 74, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 175, 255, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, FIELD_HEIGHT / 2);
    ctx.lineTo(FIELD_WIDTH - 16, FIELD_HEIGHT / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 175, 255, 0.08)";
    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(244, 247, 255, 0.35)";
    ctx.fill();

    const topAlpha = (0.22 * (0.85 + Math.sin(game.animPhase) * 0.15)).toFixed(3);
    ctx.fillStyle = "#ffb020";
    ctx.fillRect(GOAL_LEFT, 0, GOAL_WIDTH, 7);
    ctx.fillStyle = "rgba(255, 176, 32, " + topAlpha + ")";
    ctx.fillRect(GOAL_LEFT, 7, GOAL_WIDTH, 6);

    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(GOAL_LEFT, FIELD_HEIGHT - 7, GOAL_WIDTH, 7);
    ctx.fillStyle = "rgba(0, 229, 255, " + topAlpha + ")";
    ctx.fillRect(GOAL_LEFT, FIELD_HEIGHT - 13, GOAL_WIDTH, 6);

    if (player2.shieldTimer > 0) {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(GOAL_LEFT - 10, 16, GOAL_WIDTH + 20, 6);
    }
    if (player1.shieldTimer > 0) {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(GOAL_LEFT - 10, FIELD_HEIGHT - 22, GOAL_WIDTH + 20, 6);
    }

    ctx.restore();
}

function drawItem() {
    const item = itemState.activeItem;
    if (!item || modeSettings.mode === "classic") return;

    const pulseRadius = item.radius + Math.sin(game.animPhase * 2.7) * 2.2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(item.x, item.y, pulseRadius + 4, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(item.x, item.y, pulseRadius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 20, 38, 0.94)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = item.type.color;
    ctx.stroke();

    ctx.fillStyle = item.type.color;
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.type.symbol, item.x, item.y + 0.5);
    ctx.restore();
}

function drawPaddle(paddle, pos) {
    ctx.save();
    const grad = ctx.createRadialGradient(
        pos.x - paddle.radius * 0.25,
        pos.y - paddle.radius * 0.25,
        paddle.radius * 0.1,
        pos.x,
        pos.y,
        paddle.radius
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, paddle.color);
    grad.addColorStop(1, paddle.color);

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, paddle.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, paddle.radius * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = "#0b0f1d";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, paddle.radius * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fill();
    ctx.restore();
}

function drawPuck(pos) {
    if (game.phase === "menu" || game.phase === "over" || game.goalBannerTimer > 0) return;

    for (let i = 0; i < puck.trail.length; i++) {
        const t = puck.trail[i];
        const ratio = (i + 1) / puck.trail.length;
        ctx.save();
        ctx.globalAlpha = ratio * 0.24;
        ctx.beginPath();
        ctx.arc(t.x, t.y, puck.radius * (0.55 + ratio * 0.35), 0, Math.PI * 2);
        ctx.fillStyle = puck.color;
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    const grad = ctx.createRadialGradient(
        pos.x - 4,
        pos.y - 4,
        2,
        pos.x,
        pos.y,
        puck.radius
    );
    grad.addColorStop(0, "#ffe4f0");
    grad.addColorStop(0.45, puck.color);
    grad.addColorStop(1, "#b80d57");

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, puck.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, puck.radius - 3.5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
}

function drawOverlays() {
    if (itemState.toastTimer > 0 && itemState.toastText && game.phase !== "over") {
        ctx.save();
        ctx.fillStyle = "rgba(244, 247, 255, 0.92)";
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(itemState.toastText, FIELD_WIDTH / 2, FIELD_HEIGHT / 2 - 72);
        ctx.restore();
    }

    if (game.goalBannerTimer > 0 && game.goalBannerText) {
        ctx.save();
        ctx.fillStyle = "rgba(9, 12, 24, 0.75)";
        ctx.fillRect(0, FIELD_HEIGHT / 2 - 34, FIELD_WIDTH, 68);

        ctx.fillStyle = "#ffffff";
        ctx.font = "800 22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(game.goalBannerText, FIELD_WIDTH / 2, FIELD_HEIGHT / 2);
        ctx.restore();
    }
}

export function render(progress) {
    ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    drawField();
    drawItem();
    // Selbst gesteuerte Schläger folgen dem Finger ohne Verzögerung
    const topIsLocal = modeSettings.opponent === "2p";
    drawPaddle(player1, player1);
    drawPaddle(player2, topIsLocal ? player2 : between(player2, progress));
    drawPuck(between(puck, progress));
    drawParticles(ctx);
    drawOverlays();
}
