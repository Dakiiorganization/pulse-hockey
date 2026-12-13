// DATEI: js/game.js
// AUFGABE: Hauptlogik des Spiels: Spielstand/Tore, Puck-Physik, Kollisionen,
//          Items/Effekte, 2-Spieler-/Bot-/Online-Steuerung und Game-Loop.

import {
    mpState,
    leaveRoom,
    createOnlineRoom,
    joinOnlineRoom,
    syncHostState,
    syncGuestPaddle
} from "./multiplayer.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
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

canvas.width = 360;
canvas.height = 640;

const WINNING_SCORE = 7;
const GOAL_WIDTH = 130;
const GOAL_LEFT = canvas.width / 2 - GOAL_WIDTH / 2;
const GOAL_RIGHT = canvas.width / 2 + GOAL_WIDTH / 2;
const BASE_PADDLE_RADIUS = 28;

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

const modeSettings = {
    opponent: "2p", // '2p' | 'bot' | 'online'
    botDifficulty: "medium",
    mode: "all",
    enabledItems: {
        BIG: true,
        MINI: true,
        SHIELD: true,
        SPEED: true
    }
};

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
            player2.x = Math.max(player2.radius, Math.min(canvas.width - player2.radius, data.p2.x));
            player2.y = Math.max(player2.radius, Math.min(canvas.height / 2 - player2.radius, data.p2.y));
        }
    } else if (mpState.role === "guest") {
        // Gast sieht das Spielfeld gespiegelt, damit sein eigener Schläger unten liegt
        if (data.p1) {
            player2.x = canvas.width - data.p1.x;
            player2.y = canvas.height - data.p1.y;
        }
        if (data.puck) {
            puck.x = canvas.width - data.puck.x;
            puck.y = canvas.height - data.puck.y;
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

const ITEM_TYPES = [
    { id: "BIG", label: "GROSS", symbol: "+", color: "#10b981" },
    { id: "MINI", label: "MINI", symbol: "-", color: "#c084fc" },
    { id: "SHIELD", label: "SCHILD", symbol: "S", color: "#facc15" },
    { id: "SPEED", label: "TURBO", symbol: "!", color: "#fb7185" }
];

function getActiveItemPool() {
    if (modeSettings.mode === "classic") return [];
    if (modeSettings.mode === "all") return ITEM_TYPES.slice();
    return ITEM_TYPES.filter(function(it) {
        return Boolean(modeSettings.enabledItems[it.id]);
    });
}

const game = {
    started: false,
    score1: 0,
    score2: 0,
    winner: null,
    goalBannerText: "",
    goalBannerTimer: 0,
    serveDirY: 1,
    lastHitter: 1,
    animPhase: 0
};

const puck = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    radius: 15,
    vx: 0,
    vy: 0,
    maxSpeed: 18,
    friction: 0.992,
    color: "#ff2a85",
    trail: []
};

const player1 = {
    x: canvas.width / 2,
    y: canvas.height - 90,
    prevX: canvas.width / 2,
    prevY: canvas.height - 90,
    vx: 0,
    vy: 0,
    radius: BASE_PADDLE_RADIUS,
    color: "#00e5ff",
    touchId: null,
    bigTimer: 0,
    miniTimer: 0,
    shieldTimer: 0
};

const player2 = {
    x: canvas.width / 2,
    y: 90,
    prevX: canvas.width / 2,
    prevY: 90,
    vx: 0,
    vy: 0,
    radius: BASE_PADDLE_RADIUS,
    color: "#ffb020",
    touchId: null,
    bigTimer: 0,
    miniTimer: 0,
    shieldTimer: 0
};

const particles = [];

function spawnParticles(x, y, color, count) {
    const total = count || 10;
    for (let i = 0; i < total; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4.2;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 2 + Math.random() * 2.5,
            color: color,
            alpha: 1,
            decay: 0.03 + Math.random() * 0.025
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vx *= 0.95;
        pt.vy *= 0.95;
        pt.alpha -= pt.decay;
        if (pt.alpha <= 0) {
            particles.splice(i, 1);
        }
    }
}

function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.fill();
        ctx.restore();
    }
}

const itemState = {
    activeItem: null,
    spawnTimer: 240,
    toastText: "",
    toastTimer: 0
};

function clearAllEffects() {
    const list = [player1, player2];
    for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.bigTimer = 0;
        p.miniTimer = 0;
        p.shieldTimer = 0;
        p.radius = BASE_PADDLE_RADIUS;
    }
    itemState.activeItem = null;
    itemState.spawnTimer = 240;
    itemState.toastTimer = 0;
    updateEffectBadges();
}

function spawnItem() {
    const pool = getActiveItemPool();
    if (pool.length === 0) return;

    const type = pool[Math.floor(Math.random() * pool.length)];
    const marginX = 55;
    const x = marginX + Math.random() * (canvas.width - marginX * 2);
    const y = canvas.height / 2 + (Math.random() * 140 - 70);

    itemState.activeItem = {
        x: x,
        y: y,
        radius: 18,
        type: type,
        pulse: 0
    };
}

function applyItem(type) {
    const owner = game.lastHitter === 1 ? player1 : player2;
    const opponent = game.lastHitter === 1 ? player2 : player1;
    const ownerName = game.lastHitter === 1
        ? "Spieler 1"
        : (modeSettings.opponent === "bot" ? "Bot" : "Spieler 2");
    const EFFECT_FRAMES = 480;

    sound.pickupItem();
    if (itemState.activeItem) {
        spawnParticles(itemState.activeItem.x, itemState.activeItem.y, type.color, 16);
    }

    if (type.id === "BIG") {
        owner.bigTimer = EFFECT_FRAMES;
        owner.miniTimer = 0;
        itemState.toastText = ownerName + ": RIESEN-SCHLÄGER";
    } else if (type.id === "MINI") {
        opponent.miniTimer = EFFECT_FRAMES;
        opponent.bigTimer = 0;
        itemState.toastText = ownerName + ": GEGNER MINI";
    } else if (type.id === "SHIELD") {
        owner.shieldTimer = EFFECT_FRAMES;
        itemState.toastText = ownerName + ": TOR-SCHILD";
    } else if (type.id === "SPEED") {
        puck.vx *= 1.55;
        puck.vy *= 1.55;
        const spd = Math.hypot(puck.vx, puck.vy);
        if (spd < 9) {
            const factor = 9 / (spd || 1);
            puck.vx *= factor;
            puck.vy *= factor;
        }
        if (spd > puck.maxSpeed) {
            puck.vx = (puck.vx / spd) * puck.maxSpeed;
            puck.vy = (puck.vy / spd) * puck.maxSpeed;
        }
        itemState.toastText = "TURBO-PUCK!";
    }

    itemState.toastTimer = 90;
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

function resetPaddles() {
    player1.x = canvas.width / 2;
    player1.y = canvas.height - 90;
    player1.prevX = player1.x;
    player1.prevY = player1.y;
    player1.vx = 0;
    player1.vy = 0;

    player2.x = canvas.width / 2;
    player2.y = 90;
    player2.prevX = player2.x;
    player2.prevY = player2.y;
    player2.vx = 0;
    player2.vy = 0;

    resetBotState(canvas.width / 2);
}

function resetPuck(serveDirY) {
    puck.x = canvas.width / 2;
    puck.y = canvas.height / 2;
    puck.vx = (Math.random() * 4 - 2);
    puck.vy = serveDirY * 4.5;
    puck.trail = [];
    game.lastHitter = serveDirY > 0 ? 2 : 1;
}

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
    particles.length = 0;
    clearAllEffects();
    updateScoreDisplay();
    resetPaddles();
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

    puck.x = canvas.width / 2;
    puck.y = canvas.height / 2;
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
        game.goalBannerTimer = 60;
    }
}

function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

function movePaddle(paddle, targetX, targetY, isBottomPlayer) {
    const minX = paddle.radius;
    const maxX = canvas.width - paddle.radius;
    const minY = isBottomPlayer ? canvas.height / 2 + paddle.radius : paddle.radius;
    const maxY = isBottomPlayer ? canvas.height - paddle.radius : canvas.height / 2 - paddle.radius;

    paddle.x = Math.max(minX, Math.min(maxX, targetX));
    paddle.y = Math.max(minY, Math.min(maxY, targetY));
}

function handleLocalBottomInput(pos) {
    if (modeSettings.opponent === "online" && mpState.role === "guest") {
        // Gast steuert unten seinen Schläger und schickt gespiegelte p2-Koordinaten an den Host
        movePaddle(player1, pos.x, pos.y, true);
        syncGuestPaddle({
            x: canvas.width - player1.x,
            y: canvas.height - player1.y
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

        if (pos.y >= canvas.height / 2 && player1.touchId === null) {
            player1.touchId = touch.identifier;
            handleLocalBottomInput(pos);
        } else if (pos.y < canvas.height / 2 && modeSettings.opponent === "2p" && player2.touchId === null) {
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
    if (pos.y >= canvas.height / 2) {
        handleLocalBottomInput(pos);
    } else if (modeSettings.opponent === "2p") {
        movePaddle(player2, pos.x, pos.y, false);
    }
});

canvas.addEventListener("mousemove", function(e) {
    if (!isMouseDown || !game.started || game.winner) return;
    const pos = getCanvasPos(e.clientX, e.clientY);
    if (pos.y >= canvas.height / 2) {
        handleLocalBottomInput(pos);
    } else if (modeSettings.opponent === "2p") {
        movePaddle(player2, pos.x, pos.y, false);
    }
});

window.addEventListener("mouseup", function() {
    isMouseDown = false;
});

function checkPaddleCollision(paddle, playerNumber) {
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

        const impact = Math.min(1.6, Math.max(0.7, Math.hypot(puck.vx, puck.vy) / 10));
        sound.hitPaddle(impact);
        spawnParticles(puck.x - nx * puck.radius, puck.y - ny * puck.radius, paddle.color, 9);
    }
}

function drawField() {
    game.animPhase += 0.03;

    ctx.save();

    ctx.strokeStyle = "rgba(148, 175, 255, 0.045)";
    ctx.lineWidth = 1;
    const gridSize = 36;
    for (let gx = gridSize; gx < canvas.width; gx += gridSize) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, canvas.height);
        ctx.stroke();
    }
    for (let gy = gridSize; gy < canvas.height; gy += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(canvas.width, gy);
        ctx.stroke();
    }

    const centerGlow = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        8,
        canvas.width / 2,
        canvas.height / 2,
        130
    );
    centerGlow.addColorStop(0, "rgba(0, 229, 255, 0.08)");
    centerGlow.addColorStop(1, "rgba(0, 229, 255, 0)");
    ctx.fillStyle = centerGlow;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 130, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 176, 32, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 0, 74, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = "rgba(0, 229, 255, 0.16)";
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height, 74, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 175, 255, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, canvas.height / 2);
    ctx.lineTo(canvas.width - 16, canvas.height / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 175, 255, 0.08)";
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(244, 247, 255, 0.35)";
    ctx.fill();

    const topAlpha = (0.22 * (0.85 + Math.sin(game.animPhase) * 0.15)).toFixed(3);
    ctx.fillStyle = "#ffb020";
    ctx.fillRect(GOAL_LEFT, 0, GOAL_WIDTH, 7);
    ctx.fillStyle = "rgba(255, 176, 32, " + topAlpha + ")";
    ctx.fillRect(GOAL_LEFT, 7, GOAL_WIDTH, 6);

    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(GOAL_LEFT, canvas.height - 7, GOAL_WIDTH, 7);
    ctx.fillStyle = "rgba(0, 229, 255, " + topAlpha + ")";
    ctx.fillRect(GOAL_LEFT, canvas.height - 13, GOAL_WIDTH, 6);

    if (player2.shieldTimer > 0) {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(GOAL_LEFT - 10, 16, GOAL_WIDTH + 20, 6);
    }
    if (player1.shieldTimer > 0) {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(GOAL_LEFT - 10, canvas.height - 22, GOAL_WIDTH + 20, 6);
    }

    ctx.restore();
}

function drawItem() {
    const item = itemState.activeItem;
    if (!item || modeSettings.mode === "classic") return;

    item.pulse += 0.08;
    const pulseRadius = item.radius + Math.sin(item.pulse) * 2.2;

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

function drawPaddle(paddle) {
    ctx.save();
    const grad = ctx.createRadialGradient(
        paddle.x - paddle.radius * 0.25,
        paddle.y - paddle.radius * 0.25,
        paddle.radius * 0.1,
        paddle.x,
        paddle.y,
        paddle.radius
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, paddle.color);
    grad.addColorStop(1, paddle.color);

    ctx.beginPath();
    ctx.arc(paddle.x, paddle.y, paddle.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(paddle.x, paddle.y, paddle.radius * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = "#0b0f1d";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(paddle.x, paddle.y, paddle.radius * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fill();
    ctx.restore();
}

function drawPuck() {
    if (!game.started || game.goalBannerTimer > 0 || game.winner) return;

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
        puck.x - 4,
        puck.y - 4,
        2,
        puck.x,
        puck.y,
        puck.radius
    );
    grad.addColorStop(0, "#ffe4f0");
    grad.addColorStop(0.45, puck.color);
    grad.addColorStop(1, "#b80d57");

    ctx.beginPath();
    ctx.arc(puck.x, puck.y, puck.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(puck.x, puck.y, puck.radius - 3.5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
}

function drawOverlays() {
    if (itemState.toastTimer > 0 && itemState.toastText && !game.winner) {
        ctx.save();
        ctx.fillStyle = "rgba(244, 247, 255, 0.92)";
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(itemState.toastText, canvas.width / 2, canvas.height / 2 - 72);
        ctx.restore();
    }

    if (game.goalBannerTimer > 0 && game.goalBannerText) {
        ctx.save();
        ctx.fillStyle = "rgba(9, 12, 24, 0.75)";
        ctx.fillRect(0, canvas.height / 2 - 34, canvas.width, 68);

        ctx.fillStyle = "#ffffff";
        ctx.font = "800 22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(game.goalBannerText, canvas.width / 2, canvas.height / 2);
        ctx.restore();
    }
}

function update() {
    updateParticles();

    const isOnlineGuest = modeSettings.opponent === "online" && mpState.enabled && mpState.role === "guest";
    const isOnlineHost = modeSettings.opponent === "online" && mpState.enabled && mpState.role === "host";

    if (!isOnlineGuest) {
        updateBot({
            modeSettings: modeSettings,
            game: game,
            puck: puck,
            paddle: player2,
            canvas: canvas,
            movePaddle: movePaddle
        });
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

    const players = [player1, player2];
    for (let idx = 0; idx < players.length; idx++) {
        const p = players[idx];
        if (p.bigTimer > 0) p.bigTimer--;
        if (p.miniTimer > 0) p.miniTimer--;
        if (p.shieldTimer > 0) p.shieldTimer--;

        if (p.bigTimer > 0) p.radius = 40;
        else if (p.miniTimer > 0) p.radius = 18;
        else p.radius = BASE_PADDLE_RADIUS;

        movePaddle(p, p.x, p.y, idx === 0);
    }
    updateEffectBadges();

    if (itemState.toastTimer > 0) itemState.toastTimer--;

    if (modeSettings.mode !== "classic" && !itemState.activeItem) {
        itemState.spawnTimer--;
        if (itemState.spawnTimer <= 0) {
            spawnItem();
            itemState.spawnTimer = 360;
        }
    }

    puck.trail.push({ x: puck.x, y: puck.y });
    if (puck.trail.length > 7) puck.trail.shift();

    puck.x += puck.vx;
    puck.y += puck.vy;
    puck.vx *= puck.friction;
    puck.vy *= puck.friction;

    if (modeSettings.mode !== "classic" && itemState.activeItem) {
        const item = itemState.activeItem;
        const dist = Math.hypot(puck.x - item.x, puck.y - item.y);
        if (dist < puck.radius + item.radius) {
            applyItem(item.type);
            itemState.activeItem = null;
        }
    }

    if (puck.x - puck.radius < 0) {
        puck.x = puck.radius;
        puck.vx = -puck.vx * 0.9;
        sound.hitWall();
        spawnParticles(puck.x - puck.radius, puck.y, "#94afff", 5);
    } else if (puck.x + puck.radius > canvas.width) {
        puck.x = canvas.width - puck.radius;
        puck.vx = -puck.vx * 0.9;
        sound.hitWall();
        spawnParticles(puck.x + puck.radius, puck.y, "#94afff", 5);
    }

    if (player2.shieldTimer > 0 && puck.vy < 0 && puck.y - puck.radius <= 22 && puck.y > 16) {
        if (puck.x > GOAL_LEFT - 10 && puck.x < GOAL_RIGHT + 10) {
            puck.y = 22 + puck.radius;
            puck.vy = Math.abs(puck.vy) * 1.05;
            sound.hitPaddle(1.1);
            spawnParticles(puck.x, 19, "#facc15", 10);
        }
    }

    if (player1.shieldTimer > 0 && puck.vy > 0 && puck.y + puck.radius >= canvas.height - 22 && puck.y < canvas.height - 16) {
        if (puck.x > GOAL_LEFT - 10 && puck.x < GOAL_RIGHT + 10) {
            puck.y = canvas.height - 22 - puck.radius;
            puck.vy = -Math.abs(puck.vy) * 1.05;
            sound.hitPaddle(1.1);
            spawnParticles(puck.x, canvas.height - 19, "#facc15", 10);
        }
    }

    if (puck.y - puck.radius < 0) {
        const inGoalX = puck.x > GOAL_LEFT && puck.x < GOAL_RIGHT;
        if (inGoalX) {
            registerGoal(1);
        } else {
            puck.y = puck.radius;
            puck.vy = -puck.vy * 0.9;
            sound.hitWall();
        }
    } else if (puck.y + puck.radius > canvas.height) {
        const inGoalX = puck.x > GOAL_LEFT && puck.x < GOAL_RIGHT;
        if (inGoalX) {
            registerGoal(2);
        } else {
            puck.y = canvas.height - puck.radius;
            puck.vy = -puck.vy * 0.9;
            sound.hitWall();
        }
    }

    checkPaddleCollision(player1, 1);
    checkPaddleCollision(player2, 2);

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
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawField();
    drawItem();
    update();
    drawPaddle(player1);
    drawPaddle(player2);
    drawPuck();
    drawParticles();
    drawOverlays();
    requestAnimationFrame(gameLoop);
}

updateOpponentUI();
updateSoundButtonUI();
updateScoreDisplay();
gameLoop();