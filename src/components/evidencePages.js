// Server-ordered evidence pages (backend `evidence_sort=classification`).
// Pure helpers so the append/dedupe rules can be tested without a browser.
// Records are identified by the server's raw evidence record id, never by
// source hash (one source hash can occur in several records/publications).

function pageState(page, evidence) {
  // A legacy server sends no page metadata: stay in legacy mode.
  if (!page || typeof page !== 'object' || !('has_more' in page)) return null;
  const ids = Array.isArray(page.record_ids) ? page.record_ids.map(String) : [];
  return {
    cursor: page.has_more ? page.next_cursor : null,
    has_more: Boolean(page.has_more && page.next_cursor),
    seen: new Set(ids.length === (evidence || []).length ? ids : []),
  };
}

function appendPage(state, evidence, page, newEvidence) {
  // Returns {state, evidence}; appends in server order, skipping records
  // already shown. Never re-sorts on the client.
  const ids = (page && Array.isArray(page.record_ids))
    ? page.record_ids.map(String) : [];
  const out = (evidence || []).slice();
  const seen = new Set(state.seen);
  (newEvidence || []).forEach((ev, i) => {
    const id = ids.length === newEvidence.length ? ids[i] : null;
    if (id !== null && seen.has(id)) return;
    if (id !== null) seen.add(id);
    out.push(ev);
  });
  const hasMore = Boolean(page && page.has_more && page.next_cursor);
  return {
    evidence: out,
    state: {cursor: hasMore ? page.next_cursor : null, has_more: hasMore, seen},
  };
}

module.exports = {pageState, appendPage};
