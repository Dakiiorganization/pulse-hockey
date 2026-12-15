// AUFGABE: Kleiner "Briefkasten" zwischen Spiellogik und Rest der App.
// Die Logik meldet nur, WAS passiert ist (z. B. "goal"). Töne, Partikel und später
// z. B. Statistiken oder Achievements hören zu, ohne dass die Logik sie kennen muss.

const listeners = {};

export function on(name, callback) {
    (listeners[name] ??= []).push(callback);
}

export function emit(name, data) {
    for (const callback of listeners[name] ?? []) callback(data);
}
