// Keeps the game speed identical on every screen.
// Depending on the device, screens draw 60, 90 or 120 frames per second.
// The game logic always runs at exactly 60 steps per second.

import { STEPS_PER_SECOND } from "./config.js";

const STEP_MS = 1000 / STEPS_PER_SECOND;
const MAX_FRAME_MS = 100; // do not catch up on everything after an interruption

// step() computes one game step. draw(progress) draws one frame; progress (0 to 1)
// tells how far we are between the last step and the next one.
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
