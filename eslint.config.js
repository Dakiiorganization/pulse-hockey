// Code quality rules, run with: npm run lint
import js from "@eslint/js";
import globals from "globals";

export default [
    { ignores: ["dist/", "coverage/"] },
    js.configs.recommended,
    {
        rules: {
            eqeqeq: "error",
            "no-var": "error",
            "prefer-const": "error"
        }
    },
    { files: ["src/**/*.js"], languageOptions: { globals: globals.browser } },
    { files: ["tests/**/*.js", "*.config.js"], languageOptions: { globals: globals.node } }
];
