// AUFGABE: Verbindet alles: Menü, Eingaben, Online-Abgleich und Game-Loop.

import { FIELD_WIDTH, FIELD_HEIGHT, WINNING_SCORE, GOAL_BANNER_STEPS } from "./logic/config.js";
import {
    modeSettings, game, puck, player1, player2, itemState,
    getActiveItemPool, clearAllEffects, resetPaddles, resetPuck
} from "./logic/state.js";
import { movePaddle, movePuck } from "./logic/physics.js";
import { updateEffects, updateItemSpawn } from "./logic/items.js";
import { updateBot, resetBotState } from "./logic/bot.js";
import { on } from "./logic/events.js";
import { render } from "./view/render.js";
import { spawnParticles, updateParticles, clearParticles } from "./view/particles.js";
import { sound } from "./view/sound.js";
import {
    mpState, leaveRoom, createOnlineRoom, joinOnlineRoom, syncHostState, syncGuestPaddle
} from "./online/firebase.js";

const canvas = document.getElementById("gameCanvas");
const score1El = document.getElementById("score1Text");
const score2El = document.getElementById("score2Text");
const topPlayerLabelEl = document.getElementById("topPlayerLabel");
const effect1El = document.getElementById("effect1Badge");
const effect2El = document.getElementById("effect2Badge");
const overlayEl = document.getElementById("menuOverlay");
const overlayTitleEl = document.getElementById("overlayTitle");
const overlaySubEl = document.getElementById("overlaySub");
const startBtn = document.getElementById("startBtn");
const menuBackBtn = document.getElementById("menuBackBtn");
const soundBtn = document.getElementById("soundBtn");

const opponent2pBtn = document.getElementById("opponent2pBtn");
const opponentBotBtn = document.getElementById("opponentBotBtn");
const opponentOnlineBtn = document.getElementById("opponentOnlineBtn");

const onlineBox = document.getElementById("onlineBox");
const createRoomBtn = document.getElementById("createRoomBtn");
const roomCodeInput = document.getElementById("roomCodeInput");
const joinRoomBtn = document.getElementById("joinRoomBtn");
const onlineStatusText = document.getElementById("onlineStatusText");

const botDiffRow = document.getElementById("botDiffRow");
const diffEasyBtn = document.getElementById("diffEasyBtn");
const diffMedBtn = document.getElementById("diffMedBtn");
const diffHardBtn = document.getElementById("diffHardBtn");

const modeClassicBtn = document.getElementById("modeClassicBtn");
const modeAllBtn = document.getElementById("modeAllBtn");
const modeCustomBtn = document.getElementById("modeCustomBtn");
const itemPickerEl = document.getElementById("itemPicker");
const itemChips = document.querySelectorAll(".item-chip");

function updateSoundButtonUI() {
    soundBtn.textContent = sound.enabled ? "TON AN" : "TON AUS";
    soundBtn.classList.toggle("muted", !sound.enabled);
}

soundBtn.addEventListener("click", function(e) {
    e.preventDefault();
    e.stopPropagation();
    sound.enabled = !sound.enabled;
    updateSoundButtonUI();
    if (sound.enabled) {
        sound.ensureContext();
        sound.playTone(440, 580, 0.07, "sine", 0.06);
    }
});

function setOnlineStatus(msg) {
    if (onlineStatusText) {
        onlineStatusText.textContent = msg || "";
    }
}

function updateOpponentUI() {
    const isBot = modeSettings.opponent === "bot";
    const isOnline = modeSettings.opponent === "online";
    const is2p = modeSettings.opponent === "2p";

    opponent2pBtn.classList.toggle("active", is2p);
    opponentBotBtn.classList.toggle("active", isBot);
    opponentOnlineBtn.classList.toggle("active", isOnline);

    botDiffRow.classList.toggle("visible", isBot);
    if (onlineBox) {
        onlineBox.style.display = isOnline ? "block" : "none";
    }

    if (isOnline) {
        topPlayerLabelEl.textContent = mpState.role === "guest" ? "Spieler 1" : "Gegner";
    } else if (isBot) {
        topPlayerLabelEl.textContent = "Bot";
    } else {
        topPlayerLabelEl.textContent = "Spieler 2";
    }
}

function setBotDifficulty(diff) {
    modeSettings.botDifficulty = diff;
    diffEasyBtn.classList.toggle("active", diff === "easy");
    diffMedBtn.classList.toggle("active", diff === "medium");
    diffHardBtn.classList.toggle("active", diff === "hard");
}

opponent2pBtn.addEventListener("click", function() {
    leaveRoom();
    setOnlineStatus("");
    modeSettings.opponent = "2p";
    updateOpponentUI();
});

opponentBotBtn.addEventListener("click", function() {
    leaveRoom();
    setOnlineStatus("");
    modeSettings.opponent = "bot";
    updateOpponentUI();
});

opponentOnlineBtn.addEventListener("click", function() {
    modeSettings.opponent = "online";
    updateOpponentUI();
    setOnlineStatus("Raum erstellen oder 4-stelligen Code eingeben.");
});

function handleRemoteSnapshot(data) {
    if (!data || !mpState.enabled) return;

    if (mpState.role === "host") {
        if (data.guestJoined && !game.started && !game.winner) {
            setOnlineStatus("Raum " + mpState.roomCode + " · Gegner bereit!");
        }
        if (data.p2) {
            player2.x = Math.max(player2.radius, Math.min(FIELD_WIDTH - player2.radius, data.p2.x));
            player2.y = Math.max(player2.radius, Math.min(FIELD_HEIGHT / 2 - player2.radius, data.p2.y));
        }
    } else if (mpState.role === "guest") {
        // Gast sieht das Spielfeld gespiegelt, damit sein eigener Schläger unten liegt
        if (data.p1) {
            player2.x = FIELD_WIDTH - data.p1.x;
            player2.y = FIELD_HEIGHT - data.p1.y;
        }
        if (data.puck) {
            puck.x = FIELD_WIDTH - data.puck.x;
            puck.y = FIELD_HEIGHT - data.puck.y;
            puck.vx = -data.puck.vx;
            puck.vy = -data.puck.vy;
        }
        // Aus Sicht des Gasts (unten) ist sein eigener Score score2, der Gegner-Score score1
        game.score1 = typeof data.score2 === "number" ? data.score2 : 0;
        game.score2 = typeof data.score1 === "number" ? data.score1 : 0;
        updateScoreDisplay();

        if (data.started && !game.started) {
            game.started = true;
            game.winner = null;
            overlayEl.classList.add("hidden");
            setOnlineStatus("Raum " + mpState.roomCode + " · Verbunden");
        }

        if (data.winner && !game.winner) {
            const guestWon = data.winner.indexOf("SPIELER 2") !== -1;
            const label = guestWon ? "DU GEWINNST!" : "GEGNER GEWINNT";
            game.winner = label;
            overlayTitleEl.textContent = label;
            overlaySubEl.textContent = "Endstand: " + game.score1 + " : " + game.score2;
            startBtn.textContent = "NOCHMAL SPIELEN";
            menuBackBtn.style.display = "inline-block";
            overlayEl.classList.remove("hidden");
        }
    }
}

if (createRoomBtn) {
    createRoomBtn.addEventListener("click", async function() {
        modeSettings.opponent = "online";
        updateOpponentUI();
        setOnlineStatus("Erstelle Raum...");
        try {
            const code = await createOnlineRoom({
                p1: { x: player1.x, y: player1.y },
                p2: { x: player2.x, y: player2.y },
                puck: { x: puck.x, y: puck.y, vx: puck.vx, vy: puck.vy }
            }, handleRemoteSnapshot);
            if (roomCodeInput) roomCodeInput.value = code;
            setOnlineStatus("Raum-Code: " + code + " · Warte auf Gegner...");
        } catch (err) {
            setOnlineStatus("Fehler beim Erstellen des Raums.");
        }
    });
}

if (joinRoomBtn) {
    joinRoomBtn.addEventListener("click", async function() {
        modeSettings.opponent = "online";
        updateOpponentUI();
        const code = roomCodeInput ? roomCodeInput.value : "";
        setOnlineStatus("Verbinde mit Raum...");
        try {
            await joinOnlineRoom(code, handleRemoteSnapshot);
            setOnlineStatus("Verbunden mit Raum " + mpState.roomCode + " · Warte auf Host-Start...");
        } catch (err) {
            setOnlineStatus(err.message || "Beitritt fehlgeschlagen.");
        }
    });
}

diffEasyBtn.addEventListener("click", function() { setBotDifficulty("easy"); });
diffMedBtn.addEventListener("click", function() { setBotDifficulty("medium"); });
diffHardBtn.addEventListener("click", function() { setBotDifficulty("hard"); });

function setMode(newMode) {
    modeSettings.mode = newMode;
    modeClassicBtn.classList.toggle("active", newMode === "classic");
    modeAllBtn.classList.toggle("active", newMode === "all");
    modeCustomBtn.classList.toggle("active", newMode === "custom");
    itemPickerEl.classList.toggle("visible", newMode === "custom");
}

modeClassicBtn.addEventListener("click", function() { setMode("classic"); });
modeAllBtn.addEventListener("click", function() { setMode("all"); });
modeCustomBtn.addEventListener("click", function() { setMode("custom"); });

for (let i = 0; i < itemChips.length; i++) {
    itemChips[i].addEventListener("click", function() {
        const chip = this;
        const key = chip.getAttribute("data-item");
        modeSettings.enabledItems[key] = !modeSettings.enabledItems[key];
        const isOn = modeSettings.enabledItems[key];
        chip.classList.toggle("selected", isOn);
        const badge = document.getElementById("check-" + key);
        if (badge) badge.textContent = isOn ? "AN" : "AUS";
    });
}

function updateEffectBadges() {
    const updateSingle = function(player, el) {
        const tags = [];
        if (player.bigTimer > 0) tags.push("GROSS " + Math.ceil(player.bigTimer / 60) + "s");
        if (player.miniTimer > 0) tags.push("MINI " + Math.ceil(player.miniTimer / 60) + "s");
        if (player.shieldTimer > 0) tags.push("SCHILD " + Math.ceil(player.shieldTimer / 60) + "s");

        if (tags.length > 0) {
            el.style.display = "inline-block";
            el.textContent = tags.join(" · ");
        } else {
            el.style.display = "none";
        }
    };

    updateSingle(player1, effect1El);
    updateSingle(player2, effect2El);
}

function updateScoreDisplay() {
    score1El.textContent = game.score1;
    score2El.textContent = game.score2;
}


on("hit", function(e) {
    sound.hitPaddle(e.speed / 10);
    spawnParticles(e.x, e.y, e.player === 1 ? player1.color : player2.color, 9);
});
on("wall", function(e) {
    sound.hitWall();
    spawnParticles(e.x, e.y, "#94afff", 5);
});
on("shield", function(e) {
    sound.hitPaddle(1.1);
    spawnParticles(e.x, e.y, "#facc15", 10);
});
on("item", function(e) {
    const ownerName = e.owner === 1
        ? "Spieler 1"
        : (modeSettings.opponent === "bot" ? "Bot" : "Spieler 2");
    itemState.toastText = ownerName + ": " + e.type.label;
    sound.pickupItem();
    spawnParticles(e.x, e.y, e.type.color, 16);
});

function startNewMatch() {
    if (modeSettings.opponent === "online" && mpState.enabled && mpState.role === "guest") {
        setOnlineStatus("Nur der Host startet das Match.");
        return;
    }

    if (modeSettings.mode === "custom" && getActiveItemPool().length === 0) {
        modeSettings.enabledItems.BIG = true;
        const firstChip = document.querySelector(".item-chip[data-item='BIG']");
        const firstCheck = document.getElementById("check-BIG");
        if (firstChip) firstChip.classList.add("selected");
        if (firstCheck) firstCheck.textContent = "AN";
    }

    updateOpponentUI();
    sound.ensureContext();
    game.started = true;
    game.score1 = 0;
    game.score2 = 0;
    game.winner = null;
    game.goalBannerText = "";
    game.goalBannerTimer = 0;
    clearParticles();
    clearAllEffects();
    updateScoreDisplay();
    resetPaddles();
    resetBotState();
    resetPuck(Math.random() < 0.5 ? 1 : -1);
    overlayEl.classList.add("hidden");
    menuBackBtn.style.display = "none";

    if (modeSettings.opponent === "online" && mpState.enabled && mpState.role === "host") {
        syncHostState({
            p1: { x: player1.x, y: player1.y },
            puck: { x: puck.x, y: puck.y, vx: puck.vx, vy: puck.vy },
            score1: game.score1,
            score2: game.score2,
            started: true,
            winner: null
        });
    }
}

startBtn.addEventListener("click", function(e) {
    e.preventDefault();
    startNewMatch();
});

menuBackBtn.addEventListener("click", function(e) {
    e.preventDefault();
    game.winner = null;
    overlayTitleEl.textContent = "PULSE HOCKEY";
    overlaySubEl.textContent = "Wähle Gegner und Item-Modus. Erste 7 Tore gewinnen.";
    startBtn.textContent = "SPIEL STARTEN";
    menuBackBtn.style.display = "none";
});

function registerGoal(scoringPlayer) {
    sound.goal();
    spawnParticles(puck.x, puck.y, scoringPlayer === 1 ? "#00e5ff" : "#ffb020", 22);

    if (scoringPlayer === 1) {
        game.score1++;
        game.goalBannerText = "TOR FÜR UNTEN";
        game.serveDirY = -1;
    } else {
        game.score2++;
        game.goalBannerText = modeSettings.opponent === "bot" ? "TOR FÜR BOT" : "TOR FÜR OBEN";
        game.serveDirY = 1;
    }

    updateScoreDisplay();
    clearAllEffects();

    puck.x = FIELD_WIDTH / 2;
    puck.y = FIELD_HEIGHT / 2;
    puck.vx = 0;
    puck.vy = 0;
    puck.trail = [];

    if (game.score1 >= WINNING_SCORE || game.score2 >= WINNING_SCORE) {
        const isP1Win = game.score1 >= WINNING_SCORE;
        const winnerLabel = isP1Win
            ? "SPIELER 1 GEWINNT"
            : (modeSettings.opponent === "bot" ? "BOT GEWINNT" : "SPIELER 2 GEWINNT");
        game.winner = winnerLabel;
        game.goalBannerText = "";
        overlayTitleEl.textContent = winnerLabel;
        overlaySubEl.textContent = "Endstand: " + game.score1 + " : " + game.score2;
        startBtn.textContent = "NOCHMAL SPIELEN";
        menuBackBtn.style.display = "inline-block";
        overlayEl.classList.remove("hidden");
    } else {
        game.goalBannerTimer = GOAL_BANNER_STEPS;
    }
}

function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD_WIDTH / rect.width;
    const scaleY = FIELD_HEIGHT / rect.height;
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

function handleLocalBottomInput(pos) {
    if (modeSettings.opponent === "online" && mpState.role === "guest") {
        // Gast steuert unten seinen Schläger und schickt gespiegelte p2-Koordinaten an den Host
        movePaddle(player1, pos.x, pos.y, true);
        syncGuestPaddle({
            x: FIELD_WIDTH - player1.x,
            y: FIELD_HEIGHT - player1.y
        });
    } else {
        movePaddle(player1, pos.x, pos.y, true);
    }
}

canvas.addEventListener("touchstart", function(e) {
    e.preventDefault();
    if (!game.started || game.winner) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const pos = getCanvasPos(touch.clientX, touch.clientY);

        if (pos.y >= FIELD_HEIGHT / 2 && player1.touchId === null) {
            player1.touchId = touch.identifier;
            handleLocalBottomInput(pos);
        } else if (pos.y < FIELD_HEIGHT / 2 && modeSettings.opponent === "2p" && player2.touchId === null) {
            player2.touchId = touch.identifier;
            movePaddle(player2, pos.x, pos.y, false);
        }
    }
}, { passive: false });

canvas.addEventListener("touchmove", function(e) {
    e.preventDefault();
    if (!game.started || game.winner) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const pos = getCanvasPos(touch.clientX, touch.clientY);

        if (touch.identifier === player1.touchId) {
            handleLocalBottomInput(pos);
        } else if (touch.identifier === player2.touchId && modeSettings.opponent === "2p") {
            movePaddle(player2, pos.x, pos.y, false);
        }
    }
}, { passive: false });

canvas.addEventListener("touchend", function(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === player1.touchId) player1.touchId = null;
        if (touch.identifier === player2.touchId) player2.touchId = null;
    }
});

let isMouseDown = false;
canvas.addEventListener("mousedown", function(e) {
    if (!game.started || game.winner) return;
    isMouseDown = true;
    const pos = getCanvasPos(e.clientX, e.clientY);
    if (pos.y >= FIELD_HEIGHT / 2) {
        handleLocalBottomInput(pos);
    } else if (modeSettings.opponent === "2p") {
        movePaddle(player2, pos.x, pos.y, false);
    }
});

canvas.addEventListener("mousemove", function(e) {
    if (!isMouseDown || !game.started || game.winner) return;
    const pos = getCanvasPos(e.clientX, e.clientY);
    if (pos.y >= FIELD_HEIGHT / 2) {
        handleLocalBottomInput(pos);
    } else if (modeSettings.opponent === "2p") {
        movePaddle(player2, pos.x, pos.y, false);
    }
});

window.addEventListener("mouseup", function() {
    isMouseDown = false;
});

function update() {
    updateParticles();
    game.animPhase += 0.03;

    const isOnlineGuest = modeSettings.opponent === "online" && mpState.enabled && mpState.role === "guest";
    const isOnlineHost = modeSettings.opponent === "online" && mpState.enabled && mpState.role === "host";

    if (!isOnlineGuest) {
        updateBot();
    }

    player1.vx = player1.x - player1.prevX;
    player1.vy = player1.y - player1.prevY;
    player1.prevX = player1.x;
    player1.prevY = player1.y;

    player2.vx = player2.x - player2.prevX;
    player2.vy = player2.y - player2.prevY;
    player2.prevX = player2.x;
    player2.prevY = player2.y;

    if (!game.started || game.winner) return;

    // Gast erhält Puck und Punkte vom Host – keine lokale Physik-Simulation beim Gast
    if (isOnlineGuest) {
        puck.trail.push({ x: puck.x, y: puck.y });
        if (puck.trail.length > 7) puck.trail.shift();
        return;
    }

    if (game.goalBannerTimer > 0) {
        game.goalBannerTimer--;
        if (game.goalBannerTimer === 0) {
            game.goalBannerText = "";
            resetPuck(game.serveDirY);
        }
        return;
    }

    updateEffects();
    updateEffectBadges();
    updateItemSpawn();
    movePuck(registerGoal);

    if (isOnlineHost) {
        syncHostState({
            p1: { x: player1.x, y: player1.y },
            puck: { x: puck.x, y: puck.y, vx: puck.vx, vy: puck.vy },
            score1: game.score1,
            score2: game.score2,
            started: game.started,
            winner: game.winner
        });
    }
}

function gameLoop() {
    update();
    render();
    requestAnimationFrame(gameLoop);
}

updateOpponentUI();
updateSoundButtonUI();
updateScoreDisplay();
gameLoop();
