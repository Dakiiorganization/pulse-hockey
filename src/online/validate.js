// Checks everything received from the database before the game uses it.
// Anyone who knows a room code can write to that room, so incoming data is untrusted.

import { FIELD_WIDTH, FIELD_HEIGHT, EFFECT_STEPS, WINNING_SCORE, ITEM_TYPES } from "../logic/config.js";

const PHASES = ["menu", "playing", "over"];
const MAX_PUCK_SPEED = 40;

// Returns the value limited to min..max, or the fallback if it is not a usable number
function toNumber(value, min, max, fallback = 0) {
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

// Returns { x, y } inside the field, or null if the data is unusable
export function parsePoint(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    return { x: toNumber(point.x, 0, FIELD_WIDTH), y: toNumber(point.y, 0, FIELD_HEIGHT) };
}

const findItemType = (id) => ITEM_TYPES.find((type) => type.id === id);

// Returns a complete, safe copy of the host's game state, or null if it is unusable
export function parseHostState(data) {
    const p1 = parsePoint(data?.p1);
    const puck = parsePoint(data?.puck);
    if (!p1 || !puck || !PHASES.includes(data.phase) || !Number.isFinite(data.matchId)) return null;

    const itemType = findItemType(data.item?.id);
    const itemPos = parsePoint(data.item);
    const pickupType = findItemType(data.pickup?.id);

    return {
        matchId: data.matchId,
        phase: data.phase,
        winner: data.winner === 2 ? 2 : 1,
        score1: toNumber(data.score1, 0, WINNING_SCORE),
        score2: toNumber(data.score2, 0, WINNING_SCORE),
        banner: data.banner === true,
        p1: p1,
        puck: {
            ...puck,
            vx: toNumber(data.puck.vx, -MAX_PUCK_SPEED, MAX_PUCK_SPEED),
            vy: toNumber(data.puck.vy, -MAX_PUCK_SPEED, MAX_PUCK_SPEED)
        },
        effects: Array.from({ length: 6 }, (_, i) => toNumber(data.effects?.[i], 0, EFFECT_STEPS)),
        item: itemType && itemPos ? { ...itemPos, type: itemType } : null,
        counters: {
            hit: toNumber(data.counters?.hit, 0, Infinity),
            wall: toNumber(data.counters?.wall, 0, Infinity),
            shield: toNumber(data.counters?.shield, 0, Infinity),
            item: toNumber(data.counters?.item, 0, Infinity)
        },
        pickup: pickupType ? { type: pickupType, owner: data.pickup.owner === 2 ? 2 : 1 } : null
    };
}
