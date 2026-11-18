const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Vue = require('vue');
const compiler = require('vue-template-compiler');
const renderer = require('vue-server-renderer').createRenderer();
const babel = require('@babel/core');

// Compile the actual library SFCs, including Evidence's import of provenance.
const cache = new Map();
function loadSfc(filename) {
  filename = path.resolve(filename);
  if (cache.has(filename)) return cache.get(filename);
  const sfc = compiler.parseComponent(fs.readFileSync(filename, 'utf8'));
  const compiled = compiler.compile(sfc.template.content);
  assert.deepEqual(compiled.errors, []);
  const code = babel.transformSync(sfc.script.content, {
    configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(
    name => loadSfc(path.resolve(path.dirname(filename), name)), mod, mod.exports);
  const component = mod.exports.default;
  component.render = new Function(compiled.render);
  component.staticRenderFns = compiled.staticRenderFns.map(code => new Function(code));
  cache.set(filename, component);
  return component;
}

const Provenance = loadSfc('src/components/ProvenanceClassification.vue');
const Evidence = loadSfc('src/components/Evidence/Evidence.vue');
const annotation = {
  level_1: 'primary_data', level_2: 'experimental',
  level_3_dim_a: 'drug_treatment', level_3_dim_b: 'other',
  level_3_dim_b_other: 'Patch clamp measurement of ion channel activity',
  level_1_confidence: 'high', reasoning: 'The authors report a treatment experiment.',
  run_id: 'saved-run', taxonomy_version: 'v7'
};
function render(component, props) {
  return renderer.renderToString(new Vue({ render: h => h(component, { props }) }));
}

test('only classifications and saved explanation are rendered', async () => {
  const html = await render(Provenance, { classification: annotation });
  for (const text of ['Primary data', 'Experimental', 'Drug treatment', 'Patch clamp',
    annotation.reasoning]) {
    assert.ok(html.includes(text), text);
  }
  for (const text of ['saved-run', 'Taxonomy:', 'confidence', 'model-label', 'Reported as original', 'does not assess']) {
    assert.ok(!html.includes(text), text);
  }
  assert.ok(!html.includes('Omics subtype'));
  assert.ok(html.includes('<details'));
  assert.ok(html.includes('<summary'));
});

test('citation has no invented experimental fields and absent annotations render nothing', async () => {
  const html = await render(Provenance, { classification: { level_1: 'citation' } });
  assert.ok(html.includes('Citation'));
  assert.ok(!html.includes('Perturbation'));
  assert.ok(!html.includes('Measurement'));
  assert.ok(!html.includes('No explanation was saved'));
  assert.ok(!html.includes('class="reasoning"'));
  const blank = await render(Provenance, { classification: { level_1: 'citation', reasoning: '   ' } });
  assert.ok(!blank.includes('class="reasoning"'));
  for (const classification of [undefined, null, {}]) {
    assert.ok(!(await render(Provenance, { classification })).includes('<details'));
  }
});

test('saved explanations are escaped instead of interpreted as HTML', async () => {
  const html = await render(Provenance, { classification: {
    ...annotation, reasoning: '<img src=x onerror=alert(1)>', run_id: '<script>alert(1)</script>'
  } });
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<script'));
  assert.ok(html.includes('&lt;img'));
});

test('Evidence consumes the API field alongside Haohang correctness and leaves missing labels absent', async () => {
  const props = {
    text: 'Evidence sentence.', source_api: 'reach', source_hash: '9007199254740993',
    stmt_hash: '-33085848450104379', text_refs: { PMID: '123' }, num_curations: 0,
    llm_verification: { verdict: 'incorrect', error_category: 'wrong_relation', explanation: 'Different relation.' }
  };
  const html = await render(Evidence, { ...props, provenance_classification: annotation });
  assert.ok(html.includes('Evidence sentence.'));
  assert.ok(html.includes('LLM verified incorrect'));
  assert.ok(html.includes('Different relation.'));
  assert.ok(html.includes('Evidence provenance'));
  const without = await render(Evidence, props);
  assert.ok(without.includes('LLM verified incorrect'));
  assert.ok(!without.includes('Evidence provenance'));
});
