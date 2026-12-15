// AUFGABE: Räume in der Firebase Realtime Database: erstellen, beitreten, verlassen und
//          Daten senden. Diese Datei kennt nur Räume, nicht das Spiel selbst.
//
// Aufbau eines Raums unter rooms/<Code>:
//   createdAt, hostOnline, guestOnline   Verwaltung (diese Datei)
//   p2                                   Schläger des Gasts
//   alles andere                         Spielstand des Hosts (siehe online.js)

import { initializeApp } from "firebase/app";
import {
    getDatabase, connectDatabaseEmulator, ref, child, get, update, remove,
    onValue, onDisconnect, runTransaction
} from "firebase/database";

// Diese Werte sind kein Geheimnis und dürfen öffentlich sein.
// Den Zugriff regeln die Datenbankregeln (database.rules.json).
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

// Nur für Entwickler: "npm run dev:emulator" nutzt eine lokale Test-Datenbank
if (import.meta.env.MODE === "emulator") connectDatabaseEmulator(db, "127.0.0.1", 9000);

const HOUR = 60 * 60 * 1000;
const TIMEOUT_MS = 10000;

let session = null; // { roomRef, role, stops }

// Fehler, deren Text direkt im Menü angezeigt werden darf
function roomError(message) {
    const error = new Error(message);
    error.name = "RoomError";
    return error;
}

// Ohne Internet wartet Firebase endlos, deshalb brechen wir selbst ab
function withTimeout(promise) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(roomError("Keine Verbindung. Bist du online?")), TIMEOUT_MS);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Alte, verlassene Räume dürfen überschrieben werden
function isFree(room) {
    if (!room || !room.createdAt) return true;
    const age = Date.now() - room.createdAt;
    return age > 24 * HOUR || (!room.hostOnline && age > HOUR);
}

function openSession(roomRef, role, onData) {
    const onlineKey = role + "Online";
    session = { roomRef: roomRef, role: role, stops: [] };

    // Firebase setzt uns beim Verbindungsabbruch auf offline. Nach einer kurzen
    // Unterbrechung melden wir uns hier von selbst zurück.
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

// Legt einen Raum an und liefert den 4-stelligen Code.
export async function createRoom(firstState, onData) {
    for (let attempt = 0; attempt < 10; attempt++) {
        const code = String(Math.floor(1000 + Math.random() * 9000));
        const roomRef = ref(db, "rooms/" + code);
        const result = await withTimeout(runTransaction(roomRef, (room) => {
            if (!isFree(room)) return undefined; // Code vergeben, nächsten versuchen
            return { ...firstState, createdAt: Date.now(), hostOnline: true, guestOnline: false };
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

    // Als Transaktion, damit nie zwei Gäste gleichzeitig hineinkommen
    const result = await withTimeout(runTransaction(child(roomRef, "guestOnline"), (taken) => {
        return taken ? undefined : true;
    }, { applyLocally: false }));
    if (!result.committed) throw roomError("Raum " + code + " ist schon voll.");

    openSession(roomRef, "guest", onData);
}

// roomExists = false, wenn der Raum bereits gelöscht wurde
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
