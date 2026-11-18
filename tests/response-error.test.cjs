const { test } = require('node:test');
const assert = require('node:assert/strict');
const responseError = require('../src/components/responseError');
test('timeouts and transient errors offer a retry without exposing backend internals', () => {
  assert.match(responseError({ status: 504 }), /timed out/);
  for (const status of [502, 503]) assert.match(responseError({ status }), /temporarily unavailable/);
  assert.equal(responseError({status: 400, statusText: 'Bad Request'}), '(400) Bad Request');
});
