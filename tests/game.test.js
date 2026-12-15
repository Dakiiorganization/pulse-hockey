// Tests für Physik, Items, Bot und Spieltempo. Start mit: npm test
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { FIELD_WIDTH, FIELD_HEIGHT, BIG_PADDLE_RADIUS, MINI_PADDLE_RADIUS, ITEM_TYPES } from "../src/logic/config.js";
import { game, puck, player1, player2, modeSettings, resetMatch, servePuck } from "../src/logic/state.js";
import { movePaddle, movePuck, updatePaddleVelocity } from "../src/logic/physics.js";
import { applyItem, updateEffects } from "../src/logic/items.js";
import { updateBot, resetBotState } from "../src/logic/bot.js";
import { createLoop } from "../src/logic/loop.js";

const noGoal = () => assert.fail("Hier darf kein Tor fallen");
const item = (id) => ITEM_TYPES.find((type) => type.id === id);

function placePuck(x, y, vx, vy) {
    Object.assign(puck, { x, y, vx, vy });
}

beforeEach(() => {
    resetMatch();
    modeSettings.mode = "classic";
});

for (const hz of [60, 90, 120]) {
    test(`Spieltempo ist bei ${hz} Hz gleich`, () => {
        let steps = 0;
        const frame = createLoop(() => steps++, () => {});
        for (let i = 0; i <= hz * 2; i++) frame((i * 1000) / hz);
        assert.ok(Math.abs(steps - 120) <= 1, `${steps} Schritte statt 120`);
    });
}

test("Tore zählen oben für Spieler 1 und unten für Spieler 2", () => {
    const goals = [];
    placePuck(180, 18, 0, -10);
    movePuck((scorer) => goals.push(scorer));
    placePuck(180, FIELD_HEIGHT - 18, 0, 10);
    movePuck((scorer) => goals.push(scorer));
    assert.deepEqual(goals, [1, 2]);
});

test("Neben dem Tor prallt der Puck ab", () => {
    placePuck(40, 18, 0, -10);
    movePuck(noGoal);
    assert.ok(puck.vy > 0);
});

test("Das Tor-Schild hält den Puck auf", () => {
    player1.shieldTimer = 100;
    placePuck(180, FIELD_HEIGHT - 45, 0, 18);
    for (let i = 0; i < 5; i++) movePuck(noGoal);
    assert.ok(puck.vy < 0);
});

test("Ein schneller Wischer trifft den Puck, statt ihn zu überspringen", () => {
    placePuck(180, 480, 0, 0);
    movePaddle(player1, 60, 480, true);
    updatePaddleVelocity();
    movePaddle(player1, 300, 480, true); // in einem Schritt quer über den Puck
    updatePaddleVelocity();
    movePuck(noGoal);
    assert.ok(Math.hypot(puck.vx, puck.vy) > 5);
    assert.equal(game.lastHitter, 1);
});

test("Schläger bleiben in ihrer Hälfte", () => {
    movePaddle(player1, -50, 0, true);
    assert.equal(player1.x, player1.radius);
    assert.equal(player1.y, FIELD_HEIGHT / 2 + player1.radius);
});

test("Items wirken auf den richtigen Spieler", () => {
    game.lastHitter = 2;
    applyItem(item("BIG"));
    applyItem(item("MINI"));
    updateEffects();
    assert.equal(player2.radius, BIG_PADDLE_RADIUS);
    assert.equal(player1.radius, MINI_PADDLE_RADIUS);
});

test("Turbo überschreitet das Tempolimit nicht", () => {
    placePuck(180, 320, 0, 17);
    applyItem(item("SPEED"));
    assert.equal(puck.vy, puck.maxSpeed);
});

for (const difficulty of ["easy", "medium", "hard"]) {
    test(`Langes Bot-Spiel bleibt stabil (${difficulty})`, () => {
        modeSettings.opponent = "bot";
        modeSettings.botDifficulty = difficulty;
        resetBotState();
        servePuck(1);
        for (let i = 0; i < 20000; i++) {
            updateBot();
            movePaddle(player1, 180 + Math.sin(i / 9) * 150, 500 + Math.cos(i / 13) * 110, true);
            updatePaddleVelocity();
            updateEffects();
            movePuck((scorer) => servePuck(scorer === 1 ? -1 : 1));
            assert.ok(Number.isFinite(puck.x) && Number.isFinite(puck.y));
            assert.ok(puck.x > -40 && puck.x < FIELD_WIDTH + 40);
            assert.ok(puck.y > -40 && puck.y < FIELD_HEIGHT + 40);
            assert.ok(player2.y <= FIELD_HEIGHT / 2);
        }
    });
}
