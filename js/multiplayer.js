// DATEI: js/multiplayer.js
// AUFGABE: Echtzeit-Multiplayer über Firebase Realtime Database (Räume erstellen,
//          beitreten sowie Puck-, Schläger- und Spielstandsdaten synchronisieren).

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getDatabase,
    ref,
    set,
    update,
    onValue,
    off
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyCWuNZz1eH1DmGT9OqPEf8lieBTrUvvRMA",
    authDomain: "airhockey-spiel-kay.firebaseapp.com",
    databaseURL: "https://airhockey-spiel-kay-default-rtdb.firebaseio.com",
    projectId: "airhockey-spiel-kay",
    storageBucket: "airhockey-spiel-kay.firebasestorage.app",
    messagingSenderId: "509121582811",
    appId: "1:509121582811:web:e5da55113f50cc31ccdefe",
    measurementId: "G-X9MVLT47B8"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

export const mpState = {
    enabled: false,
    role: null, // 'host' | 'guest'
    roomCode: "",
    connected: false,
    roomRef: null,
    remoteP1: { x: 180, y: 550 },
    remoteP2: { x: 180, y: 90 },
    onRoomSnapshot: null
};

let lastSendTime = 0;

function generateRoomCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
}

export function leaveRoom() {
    if (mpState.roomRef) {
        off(mpState.roomRef);
    }
    mpState.enabled = false;
    mpState.role = null;
    mpState.roomCode = "";
    mpState.connected = false;
    mpState.roomRef = null;
}

export async function createOnlineRoom(initialPayload, onSnapshotCallback) {
    leaveRoom();
    const code = generateRoomCode();
    const roomRef = ref(db, "rooms/" + code);

    mpState.enabled = true;
    mpState.role = "host";
    mpState.roomCode = code;
    mpState.connected = true;
    mpState.roomRef = roomRef;
    mpState.onRoomSnapshot = onSnapshotCallback;

    await set(roomRef, {
        createdAt: Date.now(),
        guestJoined: false,
        p1: initialPayload.p1,
        p2: initialPayload.p2,
        puck: initialPayload.puck,
        score1: 0,
        score2: 0,
        started: false,
        winner: null
    });

    onValue(roomRef, (snap) => {
        const data = snap.val();
        if (!data) return;
        if (data.p2) {
            mpState.remoteP2.x = data.p2.x;
            mpState.remoteP2.y = data.p2.y;
        }
        if (mpState.onRoomSnapshot) {
            mpState.onRoomSnapshot(data);
        }
    });

    return code;
}

export async function joinOnlineRoom(code, onSnapshotCallback) {
    const cleanCode = String(code || "").trim();
    if (!/^\d{4}$/.test(cleanCode)) {
        throw new Error("Bitte einen 4-stelligen Raum-Code eingeben.");
    }

    leaveRoom();
    const roomRef = ref(db, "rooms/" + cleanCode);

    mpState.enabled = true;
    mpState.role = "guest";
    mpState.roomCode = cleanCode;
    mpState.connected = true;
    mpState.roomRef = roomRef;
    mpState.onRoomSnapshot = onSnapshotCallback;

    await update(roomRef, {
        guestJoined: true
    });

    onValue(roomRef, (snap) => {
        const data = snap.val();
        if (!data) return;
        if (data.p1) {
            mpState.remoteP1.x = data.p1.x;
            mpState.remoteP1.y = data.p1.y;
        }
        if (mpState.onRoomSnapshot) {
            mpState.onRoomSnapshot(data);
        }
    });

    return cleanCode;
}

export function syncHostState(payload) {
    if (!mpState.enabled || mpState.role !== "host" || !mpState.roomRef) return;
    const now = performance.now();
    if (now - lastSendTime < 35) return; // ca. 28 Updates/Sek.
    lastSendTime = now;

    update(mpState.roomRef, {
        p1: payload.p1,
        puck: payload.puck,
        score1: payload.score1,
        score2: payload.score2,
        started: payload.started,
        winner: payload.winner
    }).catch(() => {});
}

export function syncGuestPaddle(paddlePos) {
    if (!mpState.enabled || mpState.role !== "guest" || !mpState.roomRef) return;
    const now = performance.now();
    if (now - lastSendTime < 35) return; // ca. 28 Updates/Sek.
    lastSendTime = now;

    update(mpState.roomRef, {
        p2: paddlePos
    }).catch(() => {});
}