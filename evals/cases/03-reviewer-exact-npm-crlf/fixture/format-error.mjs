export function formatApiError(status, message) {
  if (!Number.isInteger(status) || status < 400 || status > 599) {
    throw new RangeError('status must be an HTTP error integer (400-599)');
  }
  if (typeof message !== 'string' || message.trim().length === 0) {
    throw new TypeError('message must be a non-empty string');
  }
  return { status, error: message.trim() };
}
