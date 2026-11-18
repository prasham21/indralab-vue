<template>
  <details v-if="classification && classification.level_1" class="provenance">
    <summary>
      <span class="provenance-caption">Evidence provenance</span>
      <span class="provenance-tag" :class="provenanceClass">{{ label(classification.level_1) }}</span>
      <span v-if="classification.level_2" class="provenance-tag data-type">{{ label(classification.level_2) }}</span>
    </summary>
    <div class="provenance-body">
      <dl v-if="fields.length" class="classification-fields">
        <template v-for="field in fields">
          <dt :key="field.key + '-title'">{{ field.title }}</dt>
          <dd :key="field.key">{{ field.value }}</dd>
        </template>
      </dl>
      <div v-if="hasReasoning" class="reasoning">
        <strong>Explanation</strong>
        <p>{{ classification.reasoning }}</p>
      </div>

    </div>
  </details>
</template>

<script>
const provenanceCategories = ['primary_data', 'citation', 'background', 'other'];

export default {
  name: 'ProvenanceClassification',
  props: { classification: Object },
  methods: {
    label(value) {
      if (typeof value !== 'string') return '';
      const text = value.replace(/_/g, ' ');
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
  },
  computed: {
    provenanceClass() {
      return provenanceCategories.includes(this.classification.level_1)
        ? this.classification.level_1 : 'other';
    },
    hasReasoning() {
      return typeof this.classification.reasoning === 'string' && this.classification.reasoning.trim().length > 0;
    },
    fields() {
      return [
        ['level_1', 'Provenance'], ['level_2', 'Study type'],
        ['level_3_dim_a', 'Perturbation'], ['level_3_dim_b', 'Measurement'],
        ['omics_subtype', 'Omics subtype']
      ].filter(([key]) => this.classification[key]).map(([key, title]) => {
        const value = this.classification[key];
        const detail = value === 'other' && this.classification[key + '_other'];
        return { key, title, value: this.label(value) + (detail ? ': ' + detail : '') };
      });
    }
  }
};
</script>

<style scoped>
.provenance { margin-top: .7rem; font-size: .875rem; line-height: 1.5; color: #253549; }
summary { cursor: pointer; padding: .35rem 0; border-radius: .25rem; }
summary:focus-visible { outline: 2px solid #22678c; outline-offset: 3px; }
.provenance-caption { font-weight: 600; margin-right: .4rem; }
.provenance-tag { display: inline-block; border-radius: .3rem; padding: .1rem .5rem; margin: .15rem .25rem .15rem 0; background: #edf0f4; color: #374357; font-weight: 600; }
.primary_data { background: #e1f1f1; color: #185b61; }
.citation { background: #eaf0fc; color: #304f88; }
.background { background: #f1ebf8; color: #614482; }
.data-type { background: #f2f4f6; color: #445164; font-weight: 400; }
.provenance-body { border-left: 3px solid #b4ccd3; padding: .8rem 1rem; margin: .35rem 0 .6rem; background: #f7f9fb; border-radius: 0 .35rem .35rem 0; overflow-wrap: anywhere; }
.classification-fields { display: grid; grid-template-columns: minmax(100px, 135px) 1fr; gap: .25rem .75rem; margin-bottom: .8rem; }
dt { font-weight: 600; } dd { margin: 0; }
.reasoning p { margin: .25rem 0 .75rem; white-space: pre-line; }
@media (max-width: 575px) {
  .provenance-body { padding: .65rem; }
  .classification-fields { grid-template-columns: 1fr; gap: .1rem; }
  dd { margin-bottom: .4rem; }
}
</style>
