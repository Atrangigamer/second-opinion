export function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) {
        throw new RangeError('ms must be 0 or more');
    }
    if (ms < 60000) {
        return `${Math.floor(ms / 1000)} s`;
    } else if (ms < 3600000) {
        return `${Math.floor(ms / 60000)} min`;
    } else {
        const hours = Math.floor(ms / 3600000);
        const minutes = Math.floor((ms % 3600000) / 60000);
        return `${hours} h ${minutes} min`;
    }
}
