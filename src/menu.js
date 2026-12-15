// AUFGABE: Alles rund ums Spielfeld: Menü, Pause, Endstand, Punkte und Beschriftungen.
//          Was beim Klicken passieren soll, übergibt main.js über bindMenu().

import { STEPS_PER_SECOND } from "./logic/config.js";
import { game, player1, player2, modeSettings, playerName, getActiveItemPool } from "./logic/state.js";
import { sound } from "./view/sound.js";

const byId = (id) => document.getElementById(id);

const overlay = byId("menuOverlay");
const startBtn = byId("startBtn");
const backBtn = byId("menuBackBtn");
const pauseBtn = byId("pauseBtn");
const soundBtn = byId("soundBtn");

let resumeOnStart = false; // Ist der Hauptknopf gerade "WEITER"?

function showOverlay({ title, sub, start, back, options, resume }) {
    byId("overlayTitle").textContent = title;
    byId("overlaySub").textContent = sub;
    byId("menuOptions").classList.toggle("hidden", !options);
    startBtn.textContent = start || "";
    startBtn.style.display = start ? "" : "none";
    backBtn.textContent = back || "";
    backBtn.style.display = back ? "" : "none";
    resumeOnStart = Boolean(resume);
    pauseBtn.style.display = "none";
    overlay.classList.remove("hidden");
}

export function hideOverlay() {
    overlay.classList.add("hidden");
    pauseBtn.style.display = "";
}

export function showMainMenu() {
    showOverlay({
        title: "PULSE HOCKEY",
        sub: "Wähle Gegner und Item-Modus. Erste 7 Tore gewinnen.",
        start: "SPIEL STARTEN",
        options: true
    });
}

export function showPause() {
    const online = modeSettings.opponent === "online";
    showOverlay({
        title: online ? "MATCH VERLASSEN?" : "PAUSE",
        sub: online
            ? "Online läuft das Match im Hintergrund weiter."
            : "Spielstand: " + game.score1 + " : " + game.score2,
        start: "WEITER",
        back: "Match beenden",
        resume: true
    });
}

export function showConnectionLost() {
    showOverlay({
        title: "GEGNER GETRENNT",
        sub: "Warte, ob er zurückkommt. Das Match geht dann von selbst weiter.",
        back: "Match beenden"
    });
}

export function showGameOver(canRestart) {
    const online = modeSettings.opponent === "online";
    showOverlay({
        title: online
            ? (game.winner === 1 ? "DU GEWINNST!" : "GEGNER GEWINNT")
            : playerName(game.winner).toUpperCase() + " GEWINNT",
        sub: "Endstand: " + game.score1 + " : " + game.score2
            + (canRestart ? "" : " · Warte auf Revanche vom Host..."),
        start: canRestart ? "NOCHMAL SPIELEN" : null,
        back: "Zur Auswahl"
    });
}

export function setOnlineStatus(message) {
    byId("onlineStatusText").textContent = message || "";
}

export function setRoomCode(code) {
    byId("roomCodeInput").value = code;
}

export function updateScore() {
    byId("score1Text").textContent = game.score1;
    byId("score2Text").textContent = game.score2;
}

export function updateEffectBadges() {
    const seconds = (steps) => Math.ceil(steps / STEPS_PER_SECOND) + "s";
    for (const [player, el] of [[player1, byId("effect1Badge")], [player2, byId("effect2Badge")]]) {
        const tags = [];
        if (player.bigTimer > 0) tags.push("GROSS " + seconds(player.bigTimer));
        if (player.miniTimer > 0) tags.push("MINI " + seconds(player.miniTimer));
        if (player.shieldTimer > 0) tags.push("SCHILD " + seconds(player.shieldTimer));
        const text = tags.join(" · ");
        if (el.textContent !== text) el.textContent = text;
        el.style.display = text ? "inline-block" : "none";
    }
}

// Markiert in einer Knopfgruppe den ausgewählten Knopf
function markActive(buttons, selected) {
    for (const [value, id] of Object.entries(buttons)) {
        byId(id).classList.toggle("active", value === selected);
    }
}

const OPPONENT_BUTTONS = { "2p": "opponent2pBtn", bot: "opponentBotBtn", online: "opponentOnlineBtn" };
const DIFFICULTY_BUTTONS = { easy: "diffEasyBtn", medium: "diffMedBtn", hard: "diffHardBtn" };
const ITEM_MODE_BUTTONS = { classic: "modeClassicBtn", all: "modeAllBtn", custom: "modeCustomBtn" };

export function updateMenu() {
    markActive(OPPONENT_BUTTONS, modeSettings.opponent);
    markActive(DIFFICULTY_BUTTONS, modeSettings.botDifficulty);
    markActive(ITEM_MODE_BUTTONS, modeSettings.mode);
    byId("botDiffRow").classList.toggle("visible", modeSettings.opponent === "bot");
    byId("onlineBox").classList.toggle("visible", modeSettings.opponent === "online");
    byId("itemPicker").classList.toggle("visible", modeSettings.mode === "custom");
    byId("bottomPlayerLabel").textContent = playerName(1);
    byId("topPlayerLabel").textContent = playerName(2);

    for (const chip of document.querySelectorAll(".item-chip")) {
        const isOn = modeSettings.enabledItems[chip.dataset.item];
        chip.classList.toggle("selected", isOn);
        byId("check-" + chip.dataset.item).textContent = isOn ? "AN" : "AUS";
    }

    soundBtn.textContent = sound.enabled ? "TON AN" : "TON AUS";
    soundBtn.classList.toggle("muted", !sound.enabled);
}

// Bei "Eigene Items" muss mindestens ein Item an sein
export function ensureItemSelected() {
    if (modeSettings.mode === "custom" && getActiveItemPool().length === 0) {
        modeSettings.enabledItems.BIG = true;
        updateMenu();
    }
}

export function bindMenu(actions) {
    for (const [value, id] of Object.entries(OPPONENT_BUTTONS)) {
        byId(id).addEventListener("click", () => actions.onOpponent(value));
    }
    for (const [value, id] of Object.entries(DIFFICULTY_BUTTONS)) {
        byId(id).addEventListener("click", () => {
            modeSettings.botDifficulty = value;
            updateMenu();
        });
    }
    for (const [value, id] of Object.entries(ITEM_MODE_BUTTONS)) {
        byId(id).addEventListener("click", () => {
            modeSettings.mode = value;
            updateMenu();
        });
    }
    for (const chip of document.querySelectorAll(".item-chip")) {
        chip.addEventListener("click", () => {
            const items = modeSettings.enabledItems;
            items[chip.dataset.item] = !items[chip.dataset.item];
            updateMenu();
        });
    }

    startBtn.addEventListener("click", () => (resumeOnStart ? actions.onResume() : actions.onStart()));
    backBtn.addEventListener("click", actions.onBack);
    pauseBtn.addEventListener("click", actions.onPause);
    byId("createRoomBtn").addEventListener("click", actions.onCreateRoom);
    byId("joinRoomBtn").addEventListener("click", () => actions.onJoinRoom(byId("roomCodeInput").value));

    soundBtn.addEventListener("click", () => {
        sound.enabled = !sound.enabled;
        updateMenu();
        sound.playTone(440, 580, 0.07, "sine", 0.06);
    });
}
