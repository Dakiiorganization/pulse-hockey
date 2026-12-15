// Rooms in the Firebase Realtime Database: create, join, leave and send data.
// This file only knows rooms, not the game itself.
//
// Structure of a room under rooms/<code>:
//   createdAt, hostOnline, guestOnline   room management (this file)
//   p2                                   the guest's paddle
//   everything else                      the host's game state (see online.js)

import { initializeApp } from "firebase/app";
import {
    getDatabase, connectDatabaseEmulator, serverTimestamp, ref, child, get, update, remove,
    onValue, onDisconnect, runTransaction
} from "firebase/database";

// These values are not secret and may be public.
// Access is controlled by the database rules (database.rules.json).
const firebaseConfig = {
    apiKey: "AIzaSyCWuNZz1eH1DmGT9OqPEf8lieBTrUvvRMA",
    authDomain: "airhockey-spiel-kay.firebaseapp.com",
    databaseURL: "https://airhockey-spiel-kay-default-rtdb.firebaseio.com",
    projectId: "airhockey-spiel-kay",
    storageBucket: "airhockey-spiel-kay.firebasestorage.app",
    messagingSenderId: "509121582811",
    appId: "1:509121582811:web:e5da55113f50cc31ccdefe"
};

const db = getDatabase(initializeApp(firebaseConfig));

// For developers only: "npm run dev:emulator" uses a local test database
if (import.meta.env.MODE === "emulator") connectDatabaseEmulator(db, "127.0.0.1", 9000);

const HOUR = 60 * 60 * 1000;
const TIMEOUT_MS = 10000;

let session = null; // { roomRef, role, stops }

// Errors whose text may be shown directly in the menu
function roomError(message) {
    const error = new Error(message);
    error.name = "RoomError";
    return error;
}

// Firebase waits forever without internet, so we give up ourselves
function withTimeout(promise) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(roomError("Keine Verbindung. Bist du online?")), TIMEOUT_MS);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Old, abandoned rooms may be overwritten
function isFree(room) {
    if (!room || !room.createdAt) return true;
    const age = Date.now() - room.createdAt;
    return age > 24 * HOUR || (!room.hostOnline && age > HOUR);
}

function openSession(roomRef, role, onData) {
    const onlineKey = role + "Online";
    session = { roomRef: roomRef, role: role, stops: [] };

    // Firebase marks us as offline when the connection drops.
    // After a short interruption we report back here automatically.
    session.stops.push(onValue(ref(db, ".info/connected"), (snap) => {
        if (!snap.val()) return;
        onDisconnect(roomRef).update({ [onlineKey]: false }).catch(() => {});
        update(roomRef, { [onlineKey]: true }).catch(() => {});
    }));

    session.stops.push(onValue(roomRef, (snap) => {
        const data = snap.val();
        onData(data && data.createdAt ? data : null);
    }));
}

// Creates a room and returns the 4-digit code.
export async function createRoom(firstState, onData) {
    for (let attempt = 0; attempt < 10; attempt++) {
        const code = String(Math.floor(1000 + Math.random() * 9000));
        const roomRef = ref(db, "rooms/" + code);
        const result = await withTimeout(runTransaction(roomRef, (room) => {
            if (!isFree(room)) return undefined; // code is taken, try the next one
            return { ...firstState, createdAt: serverTimestamp(), hostOnline: true, guestOnline: false };
        }, { applyLocally: false }));

        if (result.committed) {
            openSession(roomRef, "host", onData);
            return code;
        }
    }
    throw roomError("Kein freier Raum gefunden. Bitte nochmal versuchen.");
}

export async function joinRoom(code, onData) {
    const roomRef = ref(db, "rooms/" + code);
    const room = (await withTimeout(get(roomRef))).val();
    if (isFree(room)) throw roomError("Raum " + code + " gibt es nicht.");

    // As a transaction, so two guests can never join at the same time
    const result = await withTimeout(runTransaction(child(roomRef, "guestOnline"), (taken) => {
        return taken ? undefined : true;
    }, { applyLocally: false }));
    if (!result.committed) throw roomError("Raum " + code + " ist schon voll.");

    openSession(roomRef, "guest", onData);
}

// roomExists = false if the room has already been deleted
export function leaveRoom(roomExists = true) {
    if (!session) return;
    const { roomRef, role, stops } = session;
    session = null;
    stops.forEach((stop) => stop());
    onDisconnect(roomRef).cancel().catch(() => {});
    if (!roomExists) return;
    if (role === "host") remove(roomRef).catch(() => {});
    else update(roomRef, { guestOnline: false }).catch(() => {});
}

export function send(values) {
    if (session) update(session.roomRef, values).catch(() => {});
}
