// Einstellungen für Vite (lokaler Server und Build).
import { defineConfig } from "vite";

export default defineConfig({
    // Relative Pfade: So läuft derselbe Build lokal, unter
    // github.io/pulse-hockey/ und später in einer App.
    base: "./"
});
