<template>
  <span class="relation">
    <div class="row header"
         :style="`cursor: ${(searching) ? 'progress': 'pointer'};`"
         @click="toggleStmts">
      <div class='col text-left'>
        <h5>
          <span v-html="english"></span>
          <correctness-indicator v-if="llm_correctness != null"
                                 :correctness="llm_correctness"/>
          <small v-if='cur_count'
                 class='badge badge-success badge-pill'>
            &#9998; {{ cur_count }}
          </small>
        </h5>
      </div>
      <div class="col-auto text-right">
        <source-display :source_counts="source_counts"></source-display>
      </div>
    </div>
    <div class="error-message" v-show="search_failed">
      <i style="color: red">Failed to find statements: {{search_failed}}</i>
    </div>
    <div class="row stmt_list" v-show="show_stmts">
      <div class="col">
        <div class="container right-bar">
          <statement v-for="[hash, stmt] of list_shown"
                     :key="hash"
                     :english="stmt.english"
                     :hash="hash"
                     :loadable="true"
                     :sources="stmt_source_counts[hash]"
                     :num_curations="cur_counts[hash]"
                     :llm_correctness="stmt.llm_correctness"
                     :evidence="stmt.evidence"
                     :evidence_page="evidence_pages ? evidence_pages[hash] : null"
                     :total_evidence="evidence_counts[hash]"
                     :context_queries="context_queries"
                     :init_expanded="Object.keys(stmts).length === 1"></statement>
        </div>
        <div class='text-center clickable'
             :style="`cursor: ${(searching) ? 'progress' : 'pointer'}`"
             v-show='show_buttons'
             @click='loadMore'>
          Load {{ next_batch }} more...
        </div>
        <div class='text-center clickable'
             :style="`cursor: ${(searching) ? 'progress' : 'pointer'}`"
             v-show='show_buttons'
             @click='loadAll'>
          Load all {{(base_list ? base_list.length : 0) - end_n }} remaining...
        </div>
      </div>
    </div>
  </span>
</template>

<script>
  import responseError from '../responseError'
  import CorrectnessIndicator from '../CorrectnessIndicator'
  import piecemeal_mixin from "../piecemeal_mixin";

  export default {
    name: "Relation",
    components: {CorrectnessIndicator},
    props: {
      english: String,
      source_counts: Object,
      agents: Object,
      type: String,
      cur_count: {
        type: Number,
        default: 0
      },
      context_queries: Array,
      hashes: Array,
      llm_correctness: {
        type: Object,
        default: null
      },
    },
    data: function() {
      return {
        show_stmts: false,
        stmts: null,
        stmt_source_counts: null,
        searching: false,
        cur_counts: null,
        evidence_counts: null,
        evidence_pages: null,
        search_failed: null,
      }
    },
    methods: {
      toggleStmts: function() {
        if (this.stmts == null)
          this.getStmts();
        this.show_stmts = !this.show_stmts;
      },

      getStmts: async function() {
        if (this.searching)
          return false;

        window.console.log("Getting statements.");
        this.searching = true;

        let query_data = {
          agent_json: this.agents,
          hashes: this.hashes,
          stmt_type: this.type
        };

        let query_strs = [];
        query_strs.push("ev_limit=10");
        query_strs.push("format=json-js");
        query_strs.push("with_english=true");
        query_strs.push("with_cur_counts=true");
        query_strs.push("filter_ev=true");
        // Opt-in server-side evidence ranking; set by the host page only
        // when the backend has it enabled.
        if (this.$evidence_sort)
          query_strs.push("evidence_sort=" + encodeURIComponent(this.$evidence_sort));

        let query_str = [...query_strs, ...this.context_queries].join('&');
        window.console.log(this.$stmt_url);
        window.console.log(query_str);
        window.console.log(query_data);
        const resp = await fetch(
          this.$stmt_url + '?' + query_str,
          {
            method: 'POST',
            body: JSON.stringify(query_data),
            headers: {'Content-Type': 'application/json'}
          });
        let success = true;
        if (resp.status === 200) {
          const resp_json = await resp.json();
          window.console.log(resp_json);

          this.stmts = resp_json.statements;
          this.stmt_source_counts = resp_json.source_counts;
          this.cur_counts = resp_json.num_curations;
          this.evidence_counts = resp_json.evidence_counts;
          this.evidence_pages = resp_json.evidence_pages || null;
          this.search_failed = null;
        } else {
          this.search_failed = responseError(resp)
          success = false;
        }
        this.searching = false;
        return success;
      }
    },
    computed: {
      base_list: function() {
        if (!this.stmts)
          return null;
        return Object.entries(this.stmts);
      }
    },
    mixins: [piecemeal_mixin]
  }
</script>

<style scoped>
  .header {
    cursor: pointer;
  }
  .header:hover {
    background-color: #e0e0e9;
  }
  .right-bar {
    border-right: #0d5aa7 solid 1px;
  }
</style>
