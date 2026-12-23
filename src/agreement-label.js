export function agreementLabel(agree, total) {
  if (!Number.isInteger(agree) || !Number.isInteger(total)) {
    throw new RangeError('agree and total must be integers');
  }
  if (agree < 0 || total < 1 || agree > total) {
    throw new RangeError('agree must be between 0 and total');
  }
  if (agree === total) {
    return `all ${total} agree`;
  }
  if (agree === 0) {
    return `none of ${total} agree`;
  }
  return `${agree} of ${total} agree`;
}
