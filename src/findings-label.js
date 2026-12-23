export function findingsLabel(count) {
    if (!Number.isInteger(count) || count < 0) {
        throw new RangeError('count must be a whole number, 0 or more');
    }
    if (count === 0) {
        return 'No new findings';
    }
    if (count === 1) {
        return '1 new finding';
    }
    return `${count} new findings`;
}
