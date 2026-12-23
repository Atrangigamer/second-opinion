import { appendFileSync } from "node:fs";

export function recordShift(file, state, event) {
    if (!file) return;

    const now = new Date().toISOString();
    const end = new Date(state.end).toISOString();
    const item = `- ${now} ${event} ${state.id} ${state.round} completed reports · scheduled end ${end}\n`;

    appendFileSync(file, item);
}
