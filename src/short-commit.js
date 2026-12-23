export function shortCommit(commit) {
  if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/i.test(commit)) {
    throw new RangeError('commit must be 40 hexadecimal characters');
  }
  return commit.slice(0, 7).toLowerCase();
}
