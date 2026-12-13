// DATEI: js/bot.js
// AUFGABE: Bot-Steuerung für den oberen Schläger, Schwierigkeitsgrade
//          sowie Ausweich- und Befreiungslogik (z. B. bei Ecken).
const botState = {
    targetX: 180,
    targetY: 95,
    decisionTimer: 0,
    unstuckTimer: 0
};

function resetBotState(centerX) {
    botState.targetX = centerX;
    botState.targetY = 95;
    botState.decisionTimer = 0;
    botState.unstuckTimer = 0;
}

function updateBot(context) {
    const modeSettings = context.modeSettings;
    const game = context.game;
    const puck = context.puck;
    const paddle = context.paddle;
    const canvas = context.canvas;
    const movePaddle = context.movePaddle;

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

    const puckInTopCorner = puck.y < 70 && (puck.x < 60 || puck.x > canvas.width - 60);
    if (puckInTopCorner && botState.unstuckTimer <= 0) {
        botState.unstuckTimer = 18;
    }

    if (botState.unstuckTimer > 0) {
        botState.unstuckTimer--;
        botState.targetX = canvas.width / 2 + (puck.x < canvas.width / 2 ? 45 : -45);
        botState.targetY = 125;
    } else {
        botState.decisionTimer--;
        if (botState.decisionTimer <= 0) {
            botState.decisionTimer = reactionFrames;

            if (puck.y < canvas.height * 0.56) {
                const aimOffset = (Math.random() - 0.5) * jitter;
                botState.targetX = puck.x + aimOffset;

                if (puck.y > paddle.y + 8) {
                    botState.targetY = puck.y + 12;
                } else {
                    botState.targetY = puck.y - 10;
                }
            } else {
                const laneShift = Math.sin(game.animPhase * 1.4) * 32;
                botState.targetX = canvas.width / 2 + laneShift + (Math.random() - 0.5) * jitter * 0.5;
                botState.targetY = 78;
            }
        }
    }

    const safeMinX = paddle.radius + 14;
    const safeMaxX = canvas.width - paddle.radius - 14;
    const safeMinY = paddle.radius + 28;
    const safeMaxY = canvas.height / 2 - paddle.radius - 10;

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