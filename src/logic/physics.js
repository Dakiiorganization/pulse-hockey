// Paddle and puck movement, walls, shields, goals and collisions.

import { FIELD_WIDTH, FIELD_HEIGHT, GOAL_LEFT, GOAL_RIGHT } from "./config.js";
import { game, puck, player1, player2 } from "./state.js";
import { checkItemPickup } from "./items.js";
import { emit } from "./events.js";

export function movePaddle(paddle, targetX, targetY, isBottomPlayer) {
    const minX = paddle.radius;
    const maxX = FIELD_WIDTH - paddle.radius;
    const minY = isBottomPlayer ? FIELD_HEIGHT / 2 + paddle.radius : paddle.radius;
    const maxY = isBottomPlayer ? FIELD_HEIGHT - paddle.radius : FIELD_HEIGHT / 2 - paddle.radius;

    paddle.x = Math.max(minX, Math.min(maxX, targetX));
    paddle.y = Math.max(minY, Math.min(maxY, targetY));
}

// Remembers all positions before a step. The renderer uses them to draw
// smooth in-between frames.
export function rememberPositions() {
    for (const body of [puck, player1, player2]) {
        body.lastX = body.x;
        body.lastY = body.y;
    }
}

// Paddle velocity = distance moved since the last step
export function updatePaddleVelocity() {
    for (const paddle of [player1, player2]) {
        paddle.vx = paddle.x - paddle.prevX;
        paddle.vy = paddle.y - paddle.prevY;
        paddle.prevX = paddle.x;
        paddle.prevY = paddle.y;
    }
}

function limitPuckSpeed() {
    const speed = Math.hypot(puck.vx, puck.vy);
    if (speed > puck.maxSpeed) {
        puck.vx = (puck.vx / speed) * puck.maxSpeed;
        puck.vy = (puck.vy / speed) * puck.maxSpeed;
    }
}

// px/py is the paddle position in the current sub-step. firstContact is only true for
// the first contact per step, so momentum is not transferred more than once.
function checkPaddleCollision(paddle, playerNumber, px, py, firstContact) {
    const dx = puck.x - px;
    const dy = puck.y - py;
    const distance = Math.hypot(dx, dy);
    const minDist = puck.radius + paddle.radius;
    if (distance >= minDist || distance === 0) return false;

    game.lastHitter = playerNumber;

    // Push the puck out of the paddle
    const nx = dx / distance;
    const ny = dy / distance;
    puck.x = px + nx * minDist;
    puck.y = py + ny * minDist;

    // Bounce if both are moving towards each other
    const approach = (puck.vx - paddle.vx) * nx + (puck.vy - paddle.vy) * ny;
    if (approach < 0) {
        const bounce = 1.6;
        puck.vx -= bounce * approach * nx;
        puck.vy -= bounce * approach * ny;
    }

    if (firstContact) {
        puck.vx += paddle.vx * 0.4;
        puck.vy += paddle.vy * 0.4;
    }
    limitPuckSpeed();

    if (firstContact && approach < -0.3) {
        emit("hit", {
            player: playerNumber,
            speed: Math.hypot(puck.vx, puck.vy),
            x: puck.x - nx * puck.radius,
            y: puck.y - ny * puck.radius
        });
    }
    return true;
}

function checkSideWalls() {
    if (puck.x - puck.radius < 0) {
        puck.x = puck.radius;
        puck.vx = Math.abs(puck.vx) * 0.9;
        emit("wall", { x: 0, y: puck.y });
    } else if (puck.x + puck.radius > FIELD_WIDTH) {
        puck.x = FIELD_WIDTH - puck.radius;
        puck.vx = -Math.abs(puck.vx) * 0.9;
        emit("wall", { x: FIELD_WIDTH, y: puck.y });
    }
}

function checkShields() {
    if (puck.x <= GOAL_LEFT - 10 || puck.x >= GOAL_RIGHT + 10) return;

    if (player2.shieldTimer > 0 && puck.vy < 0 && puck.y - puck.radius <= 22 && puck.y > 16) {
        puck.y = 22 + puck.radius;
        puck.vy = Math.abs(puck.vy) * 1.05;
        emit("shield", { x: puck.x, y: 19 });
    }
    if (player1.shieldTimer > 0 && puck.vy > 0 && puck.y + puck.radius >= FIELD_HEIGHT - 22 && puck.y < FIELD_HEIGHT - 16) {
        puck.y = FIELD_HEIGHT - 22 - puck.radius;
        puck.vy = -Math.abs(puck.vy) * 1.05;
        emit("shield", { x: puck.x, y: FIELD_HEIGHT - 19 });
    }
}

// Goal lines: returns 1 or 2 if that player has scored, otherwise 0.
function checkGoalLines() {
    const atTop = puck.y - puck.radius < 0;
    const atBottom = puck.y + puck.radius > FIELD_HEIGHT;
    if (!atTop && !atBottom) return 0;

    if (puck.x > GOAL_LEFT && puck.x < GOAL_RIGHT) return atTop ? 1 : 2;

    puck.y = atTop ? puck.radius : FIELD_HEIGHT - puck.radius;
    puck.vy = (atTop ? 1 : -1) * Math.abs(puck.vy) * 0.9;
    emit("wall", { x: puck.x, y: atTop ? 0 : FIELD_HEIGHT });
    return 0;
}

// Moves the puck by one step. Calls onGoal(1 or 2) when a goal is scored.
// Fast movements are split into small sub-steps. Otherwise a fast swipe could
// jump over the puck without touching it.
export function movePuck(onGoal) {
    puck.trail.push({ x: puck.x, y: puck.y });
    if (puck.trail.length > 7) puck.trail.shift();

    const paddles = [player1, player2];
    const fastest = Math.max(
        puck.maxSpeed,
        Math.hypot(player1.vx, player1.vy),
        Math.hypot(player2.vx, player2.vy)
    );
    const parts = Math.min(80, Math.ceil(fastest / 8));
    const touched = [false, false];

    for (let part = 1; part <= parts; part++) {
        puck.x += puck.vx / parts;
        puck.y += puck.vy / parts;

        checkItemPickup();
        checkSideWalls();
        checkShields();
        const scorer = checkGoalLines();
        if (scorer) {
            onGoal(scorer);
            return;
        }

        const rest = 1 - part / parts;
        paddles.forEach(function(paddle, i) {
            const px = paddle.x - paddle.vx * rest;
            const py = paddle.y - paddle.vy * rest;
            if (checkPaddleCollision(paddle, i + 1, px, py, !touched[i])) touched[i] = true;
        });
    }

    puck.vx *= puck.friction;
    puck.vy *= puck.friction;
}
