// Entry point. Connects menu, input, game logic, online mode and rendering
// and keeps the game running.

import { WINNING_SCORE, GOAL_BANNER_STEPS } from "./logic/config.js";
import {
    modeSettings, game, puck, player1, player2, itemState,
    clearAllEffects, resetMatch, centerPuck, servePuck, playerName
} from "./logic/state.js";
import { movePuck, rememberPositions, updatePaddleVelocity } from "./logic/physics.js";
import { updateEffects, updateItemSpawn } from "./logic/items.js";
import { updateBot, resetBotState } from "./logic/bot.js";
import { createLoop } from "./logic/loop.js";
import { on, emit } from "./logic/events.js";
import { render } from "./view/render.js";
import { spawnParticles, updateParticles, clearParticles } from "./view/particles.js";
import { sound } from "./view/sound.js";
import { releaseInput } from "./input.js";
import * as menu from "./menu.js";
import * as online from "./online/online.js";

// ---------- Match flow ----------

// Clears the field and hides the menu
function enterMatch() {
    releaseInput();
    clearParticles();
    resetMatch();
    resetBotState();
    game.phase = "playing";
    menu.updateMenu();
    menu.updateScore();
    menu.updateEffectBadges();
    menu.hideOverlay();
}

function startMatch() {
    sound.ensureContext();
    if (modeSettings.opponent === "online" && !online.canStart()) {
        // The main menu shows the reason
        if (game.phase !== "menu") {
            backToMenu();
            online.canStart();
        }
        return;
    }
    menu.ensureItemSelected();
    enterMatch();
    servePuck(Math.random() < 0.5 ? 1 : -1);
    online.matchStarted();
}

function endMatch() {
    game.phase = "over";
    releaseInput();
    menu.showGameOver(!online.isGuest());
}

function backToMenu() {
    game.phase = "menu";
    releaseInput();
    clearParticles();
    resetMatch();
    menu.updateScore();
    menu.updateEffectBadges();
    menu.updateMenu();
    menu.showMainMenu();
    online.sendState(true);
}

// Called by the physics: scorer 1 = bottom, 2 = top
function registerGoal(scorer) {
    emit("goal", { scorer: scorer, x: puck.x, y: puck.y });

    if (scorer === 1) game.score1++;
    else game.score2++;
    game.serveDirY = scorer === 1 ? -1 : 1; // The player who conceded gets the puck
    menu.updateScore();
    clearAllEffects();
    menu.updateEffectBadges();
    centerPuck();

    if (game.score1 >= WINNING_SCORE || game.score2 >= WINNING_SCORE) {
        game.winner = scorer;
        endMatch();
    } else {
        game.goalBannerTimer = GOAL_BANNER_STEPS;
    }
    online.sendState(true);
}

// ---------- Sounds, particles and texts for events ----------

on("hit", (e) => {
    sound.hitPaddle(e.speed / 10);
    spawnParticles(e.x, e.y, e.player === 1 ? player1.color : player2.color, 9);
});
on("wall", (e) => {
    sound.hitWall();
    spawnParticles(e.x, e.y, "#94afff", 5);
});
on("shield", (e) => {
    sound.hitPaddle(1.1);
    spawnParticles(e.x, e.y, "#facc15", 10);
});
on("item", (e) => {
    sound.pickupItem();
    spawnParticles(e.x, e.y, e.type.color, 16);
    itemState.toastText = playerName(e.owner) + ": " + e.type.label;
});
on("goal", (e) => {
    sound.goal();
    spawnParticles(e.x, e.y, e.scorer === 1 ? player1.color : player2.color, 22);
    if (modeSettings.opponent === "online") {
        game.goalBannerText = e.scorer === 1 ? "DEIN TOR!" : "GEGENTOR";
    } else if (modeSettings.opponent === "bot" && e.scorer === 2) {
        game.goalBannerText = "TOR FÜR BOT";
    } else {
        game.goalBannerText = e.scorer === 1 ? "TOR FÜR UNTEN" : "TOR FÜR OBEN";
    }
});

// ---------- Menu ----------

menu.bindMenu({
    onStart: startMatch,
    onResume() {
        if (game.phase === "paused") game.phase = "playing";
        menu.hideOverlay();
    },
    onPause: pauseMatch,
    onBack() {
        online.leaveMatch();
        backToMenu();
    },
    onOpponent(opponent) {
        if (opponent !== "online") online.leave();
        else if (modeSettings.opponent !== "online") {
            menu.setOnlineStatus("Raum erstellen oder 4-stelligen Code eingeben.");
        }
        modeSettings.opponent = opponent;
        menu.updateMenu();
    },
    onCreateRoom: online.createRoom,
    onJoinRoom: online.joinRoom
});

function pauseMatch() {
    if (game.phase !== "playing") return;
    // There is no real pause online, the opponent keeps playing
    if (modeSettings.opponent !== "online") game.phase = "paused";
    releaseInput();
    menu.showPause();
}

online.bindOnline({
    onStatus: menu.setOnlineStatus,
    onRoomCode: menu.setRoomCode,
    onScore: menu.updateScore,
    onMatchStart: enterMatch,
    onMatchEnd: endMatch,
    onReturnToMenu: backToMenu,
    onConnectionLost() {
        game.phase = "paused";
        releaseInput();
        menu.showConnectionLost();
    },
    onConnectionBack() {
        game.phase = "playing";
        menu.hideOverlay();
    }
});

// App in the background: forget all fingers and pause local games
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    releaseInput();
    if (modeSettings.opponent !== "online") pauseMatch();
});

// ---------- Game step and game loop ----------

function step() {
    rememberPositions();
    updateParticles();
    game.animPhase += 0.03;
    if (game.phase !== "playing") return;

    // The guest does not simulate, it only shows the state sent by the host
    if (online.isGuest()) {
        online.guestStep();
        menu.updateEffectBadges();
        return;
    }

    online.hostStep();
    if (modeSettings.opponent === "bot" && game.goalBannerTimer === 0) updateBot();
    updatePaddleVelocity();

    if (game.goalBannerTimer > 0) {
        game.goalBannerTimer--;
        if (game.goalBannerTimer === 0) servePuck(game.serveDirY);
    } else {
        updateEffects();
        menu.updateEffectBadges();
        updateItemSpawn();
        movePuck(registerGoal);
    }
    online.sendState(false);
}

const frame = createLoop(step, render);

function tick(now) {
    // Request the next frame first, so a single error cannot stop the game for good
    requestAnimationFrame(tick);
    frame(now);
}

backToMenu();
requestAnimationFrame(tick);
