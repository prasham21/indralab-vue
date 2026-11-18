# Evidence provenance and ranked evidence pages

The existing search components retain Haohang's correctness badges and scores.
`Evidence.vue` renders the optional `provenance_classification` response field
using `ProvenanceClassification.vue`: provenance and study-type labels, with
additional classifications and the saved explanation in an expandable panel.
Evidence without a classification keeps its existing appearance.

## Ranked pagination

When the host page sets `Vue.prototype.$evidence_sort = "classification"`,
`Relation.vue` requests server-ranked evidence and passes the per-statement
`evidence_pages` metadata to `Statement.vue`. The backend search template sets
this property when `INDRA_DB_API_EVIDENCE_RANKING=1`.

"Load more" requests ten records at a time using the statement's signed cursor.
Records are appended in server order and deduplicated by raw record ID rather
than source hash. Changing the page metadata discards an obsolete cursor and
any pending response. The browser does not calculate evidence priorities.
Without the opt-in property or page metadata, the existing loading path is used.

Search components also show retry messages for gateway errors and timeouts.
The page layout, curation controls and correctness components are retained.

## Build and test

```sh
npm ci --legacy-peer-deps
npm run test:provenance
npm run build
```

The peer-dependency flag accommodates the inherited Vue CLI 4 dependency tree.
The matching Vue server renderer is a test-only dependency. Three role-button
PNGs, missing from the upstream source, are included unchanged from the deployed
library so the existing imports build successfully.

Deploy the complete `dist/` library, including its image assets, to the selected
development asset location. Configure the backend's `INDRA_DB_API_VUE_ROOT` to
use that location; pushing this repository does not publish those assets.
The backend must separately have its annotation files and ranking data prepared.
