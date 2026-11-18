const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageState, appendPage } = require('../src/components/evidencePages');

test('legacy responses without page metadata stay in legacy mode', () => {
  assert.equal(pageState(undefined, []), null);
  assert.equal(pageState(null, []), null);
  assert.equal(pageState({}, []), null);
});

test('appends pages in server order and dedupes by record id, not source hash', () => {
  const first = [{source_hash: '7', text: 'a'}, {source_hash: '7', text: 'b'}];
  let state = pageState({has_more: true, next_cursor: 'c1', record_ids: ['1', '2']}, first);
  assert.deepEqual([...state.seen], ['1', '2']);
  assert.equal(state.cursor, 'c1');
  const next = [{source_hash: '7', text: 'b'}, {source_hash: '9', text: 'c'},
                {source_hash: '7', text: 'd'}];
  const res = appendPage(state, first,
    {has_more: false, next_cursor: null, record_ids: ['2', '3', '4']}, next);
  assert.deepEqual(res.evidence.map(e => e.text), ['a', 'b', 'c', 'd']);
  assert.equal(res.state.has_more, false);
  assert.equal(res.state.cursor, null);
});

test('missing cursor never claims more pages', () => {
  const state = pageState({has_more: true, next_cursor: null, record_ids: []}, []);
  assert.equal(state.has_more, false);
});
