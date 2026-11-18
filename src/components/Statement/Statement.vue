<template>
  <div class="statement">
    <div class="row clickable" @click="toggleList">
      <div class="col text-left">
        <h5>
          <span v-html='english'></span>
          <correctness-indicator v-if="llm_correctness != null"
                                 :correctness="llm_correctness"/>

          <i class="fas fa-chevron-down fa-xs stmt-chevron"
             :class="{ 'fa-rotate-270': !show_list }"
             style="margin-left: 6px;"></i>

          <small v-for='badge in displayed_badges'
                :class="`badge badge-pill float-${badge.loc}`"
                :style="`background-color: ${badge.color}; color: white;`"
                :title="badge.title"
                :key='badge.label'>
              <a v-if='badge.href'
                :style="`background-color: ${badge.color}; color: white;`"
                :href='badge.href' target="_blank">
                    {{ badge.symbol }}{{ badge.num }}</a>
              <span v-else>{{ badge.symbol }}{{ badge.num }}</span>
          </small>
        </h5>
      </div>
      <div class="col-auto text-right" v-if="sources">
        <source-display :source_counts="sources"></source-display>
      </div>
    </div>
    <div class="row">
      <div class="col">
        <div class="container">
          <div class='ev-list' v-show='show_list'>
            <evidence v-for='(ev, index) in list_shown'
                      :key='`${hash}:${ev.source_hash}:${index}`'
                      v-bind='ev'
                      :stmt_hash='hash'/>
            <div class="text-center load-error" v-if="load_failure">
              <i style="color: red">Failed to load more evidence: {{ load_failure }}</i>
            </div>
            <div class='text-center clickable'
                 :style="`cursor: ${(searching) ? 'progress' : 'pointer'}`"
                 v-show='show_load_more'
                 @click='loadMore'>
              Load {{ loaded ? next_batch : '' }} more...
            </div>
            <div class='text-center clickable'
                 :style="`cursor: ${(searching) ? 'progress' : 'pointer'}`"
                 v-show='show_buttons'
                 @click='loadAll'>
              Load all {{ base_list.length - end_n }} remaining...
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
  import responseError from '../responseError'
  import CorrectnessIndicator from '../CorrectnessIndicator'
  import piecemeal_mixin from '../piecemeal_mixin'
  import evidencePages from '../evidencePages'

  export default {
    name: "Statement",
    components: {CorrectnessIndicator},
    props: {
      evidence: Array,
      english: String,
      hash: String,
      sources: Object,
      total_evidence: Number,
      llm_correctness: {
        type: Object,
        default: null
      },
      context_queries: {
        type: Array,
        default: null
      },
      num_curations: {
        type: Number,
        default: null
      },
      loadable: {
        type: Boolean,
        default: false,
      },
      init_expanded: {
        type: Boolean,
        default: false
      },
      show_total_ev_only: {
        type: Boolean,
        default: false
      },
      url: {
        type: String,
        default: null
      },
      // Per-statement page metadata from a ranked (evidence_sort) response.
      evidence_page: {
        type: Object,
        default: null
      },
      badges: Array
    },
    data: function() {
      // Cursor mode only when the host opted in AND the server answered with
      // page metadata; otherwise the legacy load-more path is unchanged.
      const page_state = this.$evidence_sort
        ? evidencePages.pageState(this.evidence_page, this.evidence) : null;
      return {
        show_list: false,
        searching: false,
        loaded: false,
        // In cursor mode keep one local array and append to it in place, so
        // the piecemeal watcher does not trigger extra page requests.
        loaded_evidence: page_state ? (this.evidence || []).slice() : null,
        page_state: page_state,
        page_request_version: 0,
        load_failure: null,
      }
    },
    created: function () {
      this.show_list = this.init_expanded;
    },
    watch: {
      evidence_page: function(page) {
        // A fresh response for the same statement may have different filters
        // or a different generation. Discard the old cursor and pending reply.
        this.page_request_version = (this.page_request_version || 0) + 1;
        this.page_state = this.$evidence_sort
          ? evidencePages.pageState(page, this.evidence) : null;
        this.loaded_evidence = this.page_state ? (this.evidence || []).slice() : null;
        this.loaded = false;
        this.searching = false;
        this.load_failure = null;
        this.end_n = Math.min(10, (this.evidence || []).length);
      }
    },
    methods: {
      getMore: async function() {
        /**
         * Get more evidence for this statement (e.g. hash)
         */
        if (this.page_state)
          return this.getNextPage();
        if (this.searching || this.loaded)
          return false;

        this.searching = true;

        let params = [
          'format=json-js',
          'with_english=true',
          'with_cur_counts=true',
          'filter_ev=true'
        ];
        if (this.context_queries != null)
          params = [...params, ...this.context_queries]

        const resp = await fetch(this.evidence_url + this.hash
                + '?' + params.join('&'));
        let success = true;
        window.console.log(resp.status);
        if (resp.status === 200) {
          const resp_json = await resp.json();
          window.console.log(resp_json);

          this.loaded_evidence = resp_json.statements[this.hash].evidence;
          this.loaded = true;
          this.load_failure = null;
        } else {
          this.load_failure = responseError(resp);
          success = false;
        }

        this.searching = false;
        return success;
      },
      getNextPage: async function() {
        /**
         * Fetch the next server-ranked page (bounded) and append it in
         * server order. One request at a time; no client-side re-ranking.
         */
        if (this.searching || !this.page_state.has_more)
          return false;
        const requestVersion = this.page_request_version || 0;
        this.searching = true;
        let params = [
          'format=json-js',
          'with_english=true',
          'with_cur_counts=true',
          'filter_ev=true',
          'ev_limit=10',
          'evidence_sort=' + encodeURIComponent(this.$evidence_sort),
          'evidence_cursor=' + encodeURIComponent(this.page_state.cursor)
        ];
        if (this.context_queries != null)
          params = [...params, ...this.context_queries]
        try {
          const resp = await fetch(this.evidence_url + this.hash
                  + '?' + params.join('&'));
          if (requestVersion !== (this.page_request_version || 0)) return false;
          let success = true;
          if (resp.status === 200) {
            const resp_json = await resp.json();
            if (requestVersion !== (this.page_request_version || 0)) return false;
            const stmt = resp_json.statements[this.hash];
            const page = resp_json.evidence_pages
              ? resp_json.evidence_pages[this.hash] : null;
            const res = evidencePages.appendPage(
              this.page_state, this.loaded_evidence, page,
              stmt ? stmt.evidence : []);
            this.loaded_evidence.push(
              ...res.evidence.slice(this.loaded_evidence.length));
            this.page_state = res.state;
            this.loaded = !res.state.has_more;
            this.load_failure = null;
          } else {
            this.load_failure = responseError(resp);
            success = false;
          }
          return success;
        } catch (error) {
          if (requestVersion === (this.page_request_version || 0))
            this.load_failure = 'Could not load more evidence. Please try again';
          return false;
        } finally {
          if (requestVersion === (this.page_request_version || 0))
            this.searching = false;
        }
      },
      toggleList: function() {
        if (this.evidence == null || this.evidence.length === 0 )
           if (this.loadable)
             this.getMore();

        this.show_list = !this.show_list;
      },
    },
    computed: {
      show_load_more: function() {
        if (this.page_state)
          return this.show_buttons || (this.page_state.has_more
                                       && Boolean(this.list_shown)
                                       && this.list_shown.length > 0);
        return this.show_buttons || (
          this.loadable
          && !this.loaded
          && this.total_evidence > this.list_shown.length
          && this.list_shown.length
        )
      },
      base_list: function() {
        if (this.loaded_evidence)
          return this.loaded_evidence;
        else
          return this.evidence;
      },
      total_curations: function() {
        if (this.num_curations != null)
          return this.num_curations;
        let total_curations = 0;
        for (let ev_id in this.evidence.slice(0, this.end_n)) {
          total_curations += this.evidence[ev_id].num_curations > 0;
        }
        return total_curations;
      },
      num_evidence: function() {
        let ret = '';
        if ( !this.show_total_ev_only ) {
          let n = 0;
          if (this.loaded_evidence != null)
            n += this.loaded_evidence.length;
          else if (this.evidence != null)
            n += this.evidence.length;
          ret += n;
        } else {
          ret += 0;
        }

        if (this.total_evidence)
          if ( !this.show_total_ev_only )
            ret += `/${this.total_evidence}`;
          else
            ret += this.total_evidence;
        return ret;
      },
      evidence_url: function() {
        if (this.url != null)
          return this.url;
        return this.$stmt_hash_url
      },
      displayed_badges: function() {
        if (this.badges) {
          let badges = []
          for (let badge of this.badges) {
            if (badge.label === 'evidence') {
              badge['num'] = this.num_evidence;
            }
            if (badge.num) {
              badges.push(badge)
            }
          }
          return badges;
        } else {
          if (!this.sources) {
            return [
              {label: 'evidence', num: this.num_evidence, color: 'grey'},
              {label: 'curations', num: this.total_curations, symbol: '\u270E',
               color: '#28a745'}
              ];
          } else if (this.total_curations) {
            return [
              {label: 'curations', num: this.total_curations, color: '#28a745'}
              ];
          } else {
            return [];
          }
        }
      }

    },
    mixins: [piecemeal_mixin]
  }
</script>

<style scoped>
  .clickable {
    cursor: pointer;
  }
  .clickable:hover {
    background-color: #e0e0e9;
  }
  .ev-list {
    margin-bottom: 1em;
  }
</style>
