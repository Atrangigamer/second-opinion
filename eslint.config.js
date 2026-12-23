import js from "@eslint/js";
import globals from "globals";
import sonarjs from "eslint-plugin-sonarjs";

export default [
  { ignores: ["coverage/", "node_modules/", "output/", "runs/", "state/"] },
  js.configs.recommended,
  sonarjs.configs.recommended, // the JavaScript rules behind SonarQube's default checks
  { languageOptions: { globals: globals.node } }
];
