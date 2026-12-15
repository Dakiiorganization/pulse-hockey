// Vite settings (local server and build).
import { defineConfig } from "vite";

export default defineConfig({
    // Relative paths, so the same build works locally, under
    // github.io/pulse-hockey/ and later inside an app.
    base: "./"
});
