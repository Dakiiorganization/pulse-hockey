// AUFGABE: Gleiches Spieltempo auf jedem Bildschirm.
// Bildschirme zeichnen je nach Gerät 60, 90 oder 120 Bilder pro Sekunde. Die Spiellogik
// läuft trotzdem immer mit genau 60 Schritten pro Sekunde.

import { STEPS_PER_SECOND } from "./config.js";

const STEP_MS = 1000 / STEPS_PER_SECOND;
const MAX_FRAME_MS = 100; // nach einer Unterbrechung nicht alles auf einmal nachholen

// step() rechnet einen Spielschritt. draw(progress) zeichnet ein Bild; progress (0 bis 1)
// sagt, wie weit wir zwischen dem letzten und dem nächsten Schritt sind.
export function createLoop(step, draw) {
    let last = null;
    let pending = 0;

    return function frame(now) {
        if (last !== null) pending += Math.min(now - last, MAX_FRAME_MS);
        last = now;
        while (pending >= STEP_MS) {
            step();
            pending -= STEP_MS;
        }
        draw(pending / STEP_MS);
    };
}
