// AUFGABE: Bot-Steuerung für den oberen Schläger, Schwierigkeitsgrade
//          sowie Ausweich- und Befreiungslogik (z. B. bei Ecken).
import { FIELD_WIDTH, FIELD_HEIGHT } from "./config.js";
import { game, puck, player2 as paddle, modeSettings } from "./state.js";
import { movePaddle } from "./physics.js";

const botState = {
    targetX: 180,
    targetY: 95,
    decisionTimer: 0,
    unstuckTimer: 0
};

export function resetBotState() {
    botState.targetX = FIELD_WIDTH / 2;
    botState.targetY = 95;
    botState.decisionTimer = 0;
    botState.unstuckTimer = 0;
}

export function updateBot() {
    if (modeSettings.opponent !== 'bot' || !game.started || game.winner || game.goalBannerTimer > 0) {
        botState.unstuckTimer = 0;
        return;
    }

    let maxSpeed = 4.2;
    let reactionFrames = 10;
    let jitter = 22;

    if (modeSettings.botDifficulty === 'easy') {
        maxSpeed = 2.7;
        reactionFrames = 18;
        jitter = 38;
    } else if (modeSettings.botDifficulty === 'hard') {
        maxSpeed = 6.0;
        reactionFrames = 5;
        jitter = 9;
    }

    const puckInTopCorner = puck.y < 70 && (puck.x < 60 || puck.x > FIELD_WIDTH - 60);
    if (puckInTopCorner && botState.unstuckTimer <= 0) {
        botState.unstuckTimer = 18;
    }

    if (botState.unstuckTimer > 0) {
        botState.unstuckTimer--;
        botState.targetX = FIELD_WIDTH / 2 + (puck.x < FIELD_WIDTH / 2 ? 45 : -45);
        botState.targetY = 125;
    } else {
        botState.decisionTimer--;
        if (botState.decisionTimer <= 0) {
            botState.decisionTimer = reactionFrames;

            if (puck.y < FIELD_HEIGHT * 0.56) {
                const aimOffset = (Math.random() - 0.5) * jitter;
                botState.targetX = puck.x + aimOffset;

                if (puck.y > paddle.y + 8) {
                    botState.targetY = puck.y + 12;
                } else {
                    botState.targetY = puck.y - 10;
                }
            } else {
                const laneShift = Math.sin(game.animPhase * 1.4) * 32;
                botState.targetX = FIELD_WIDTH / 2 + laneShift + (Math.random() - 0.5) * jitter * 0.5;
                botState.targetY = 78;
            }
        }
    }

    const safeMinX = paddle.radius + 14;
    const safeMaxX = FIELD_WIDTH - paddle.radius - 14;
    const safeMinY = paddle.radius + 28;
    const safeMaxY = FIELD_HEIGHT / 2 - paddle.radius - 10;

    botState.targetX = Math.max(safeMinX, Math.min(safeMaxX, botState.targetX));
    botState.targetY = Math.max(safeMinY, Math.min(safeMaxY, botState.targetY));

    const dx = botState.targetX - paddle.x;
    const dy = botState.targetY - paddle.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.5) {
        const step = Math.min(maxSpeed, dist);
        const nextX = paddle.x + (dx / dist) * step;
        const nextY = paddle.y + (dy / dist) * step;
        movePaddle(paddle, nextX, nextY, false);
    }
}