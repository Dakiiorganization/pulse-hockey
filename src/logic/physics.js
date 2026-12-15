// AUFGABE: Bewegung von Schlägern und Puck, Banden, Schilde, Tore und Kollisionen.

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

export function checkPaddleCollision(paddle, playerNumber) {
    const dx = puck.x - paddle.x;
    const dy = puck.y - paddle.y;
    const distance = Math.hypot(dx, dy);
    const minDist = puck.radius + paddle.radius;

    if (distance < minDist && distance > 0) {
        game.lastHitter = playerNumber;

        const nx = dx / distance;
        const ny = dy / distance;

        const overlap = minDist - distance;
        puck.x += nx * overlap;
        puck.y += ny * overlap;

        const relativeVx = puck.vx - paddle.vx;
        const relativeVy = puck.vy - paddle.vy;
        const speedAlongNormal = relativeVx * nx + relativeVy * ny;

        if (speedAlongNormal < 0) {
            const bounce = 1.6;
            puck.vx -= bounce * speedAlongNormal * nx;
            puck.vy -= bounce * speedAlongNormal * ny;
        }

        puck.vx += paddle.vx * 0.4;
        puck.vy += paddle.vy * 0.4;

        const currentSpeed = Math.hypot(puck.vx, puck.vy);
        if (currentSpeed > puck.maxSpeed) {
            puck.vx = (puck.vx / currentSpeed) * puck.maxSpeed;
            puck.vy = (puck.vy / currentSpeed) * puck.maxSpeed;
        }

        emit("hit", { player: playerNumber, speed: Math.hypot(puck.vx, puck.vy), x: puck.x - nx * puck.radius, y: puck.y - ny * puck.radius });
    }
}

// Bewegt den Puck einen Schritt weiter. Fällt ein Tor, wird onGoal(1 oder 2) aufgerufen.
export function movePuck(onGoal) {
    puck.trail.push({ x: puck.x, y: puck.y });
    if (puck.trail.length > 7) puck.trail.shift();

    puck.x += puck.vx;
    puck.y += puck.vy;
    puck.vx *= puck.friction;
    puck.vy *= puck.friction;

    checkItemPickup();

    if (puck.x - puck.radius < 0) {
        puck.x = puck.radius;
        puck.vx = -puck.vx * 0.9;
        emit("wall", { x: 0, y: puck.y });
    } else if (puck.x + puck.radius > FIELD_WIDTH) {
        puck.x = FIELD_WIDTH - puck.radius;
        puck.vx = -puck.vx * 0.9;
        emit("wall", { x: FIELD_WIDTH, y: puck.y });
    }

    if (player2.shieldTimer > 0 && puck.vy < 0 && puck.y - puck.radius <= 22 && puck.y > 16) {
        if (puck.x > GOAL_LEFT - 10 && puck.x < GOAL_RIGHT + 10) {
            puck.y = 22 + puck.radius;
            puck.vy = Math.abs(puck.vy) * 1.05;
            emit("shield", { x: puck.x, y: 19 });
        }
    }

    if (player1.shieldTimer > 0 && puck.vy > 0 && puck.y + puck.radius >= FIELD_HEIGHT - 22 && puck.y < FIELD_HEIGHT - 16) {
        if (puck.x > GOAL_LEFT - 10 && puck.x < GOAL_RIGHT + 10) {
            puck.y = FIELD_HEIGHT - 22 - puck.radius;
            puck.vy = -Math.abs(puck.vy) * 1.05;
            emit("shield", { x: puck.x, y: FIELD_HEIGHT - 19 });
        }
    }

    if (puck.y - puck.radius < 0) {
        const inGoalX = puck.x > GOAL_LEFT && puck.x < GOAL_RIGHT;
        if (inGoalX) {
            onGoal(1);
        } else {
            puck.y = puck.radius;
            puck.vy = -puck.vy * 0.9;
            emit("wall", { x: puck.x, y: puck.y });
        }
    } else if (puck.y + puck.radius > FIELD_HEIGHT) {
        const inGoalX = puck.x > GOAL_LEFT && puck.x < GOAL_RIGHT;
        if (inGoalX) {
            onGoal(2);
        } else {
            puck.y = FIELD_HEIGHT - puck.radius;
            puck.vy = -puck.vy * 0.9;
            emit("wall", { x: puck.x, y: puck.y });
        }
    }

    checkPaddleCollision(player1, 1);
    checkPaddleCollision(player2, 2);
}
