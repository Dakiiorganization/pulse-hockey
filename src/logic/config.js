// AUFGABE: Feste Spielwerte an einer Stelle. Hier lässt sich das Spielgefühl anpassen.

// Größe des Spielfelds in Spiel-Einheiten (unabhängig von der Bildschirmgröße)
export const FIELD_WIDTH = 360;
export const FIELD_HEIGHT = 640;

export const WINNING_SCORE = 7;

export const GOAL_WIDTH = 130;
export const GOAL_LEFT = FIELD_WIDTH / 2 - GOAL_WIDTH / 2;
export const GOAL_RIGHT = FIELD_WIDTH / 2 + GOAL_WIDTH / 2;

// Schlägergrößen: normal, mit Item "Riesen-Schläger", mit Item "Gegner Mini"
export const BASE_PADDLE_RADIUS = 28;
export const BIG_PADDLE_RADIUS = 40;
export const MINI_PADDLE_RADIUS = 18;

// Alle Zeiten im Spiel zählen in Schritten. 60 Schritte = 1 Sekunde.
export const STEPS_PER_SECOND = 60;
export const EFFECT_STEPS = 480;
export const GOAL_BANNER_STEPS = 60;
export const TOAST_STEPS = 90;
export const FIRST_ITEM_STEPS = 240;
export const NEXT_ITEM_STEPS = 360;

export const ITEM_TYPES = [
    { id: "BIG", label: "RIESEN-SCHLÄGER", symbol: "+", color: "#10b981" },
    { id: "MINI", label: "GEGNER MINI", symbol: "-", color: "#c084fc" },
    { id: "SHIELD", label: "TOR-SCHILD", symbol: "S", color: "#facc15" },
    { id: "SPEED", label: "TURBO-PUCK", symbol: "!", color: "#fb7185" }
];
