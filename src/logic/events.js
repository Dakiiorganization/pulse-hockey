// Small event bus between the game logic and the rest of the app.
// The logic only reports WHAT happened (e.g. "goal"). Sounds, particles and later
// statistics or achievements can listen without the logic knowing about them.

const listeners = {};

export function on(name, callback) {
    (listeners[name] ??= []).push(callback);
}

export function emit(name, data) {
    for (const callback of listeners[name] ?? []) callback(data);
}
