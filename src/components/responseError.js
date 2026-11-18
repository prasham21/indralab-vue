// Keep infrastructure errors useful without displaying server internals.
module.exports = function responseError(response) {
  if (response.status === 504) return 'The search timed out. Please try again';
  if (response.status === 502 || response.status === 503) {
    return 'The search service is temporarily unavailable. Please try again';
  }
  return `(${response.status}) ${response.statusText}`;
};
