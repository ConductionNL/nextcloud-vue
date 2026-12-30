<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnCodeFrame on a record its reader may only read (?codeframe=<fixture>): the resolver
  points at /code-frame/<fixture>.html, which the e2e spec serves with a
  strict policy and the built frame runtime inlined (sandboxed-code-frame
  task 7). The spec signs a user in (head data-user) before the modules run,
  since CnCodeFrame creates a frame only for a signed-in user. Checked requests and the record's saves are listed for the spec.
-->
<template>
	<div class="code-frame-harness" data-testid="code-frame-harness">
		<CnCodeFrame
			pageId="plan"
			appId="harness"
			title="Code probe"
			:inputs="['object']"
			:inputValues="inputValues"
			:object="object"
			:schema="schema"
			:codeFrameUrl="resolve"
			:saveObject="save"
			@request="(r) => requests.push(r.type)"
			@stopped="stopped = true" />
		<p data-testid="code-frame-requests">
			{{ requests.join(',') }}
		</p>
		<p data-testid="code-frame-saves">
			{{ saves.map((r) => Object.keys(r).filter((k) => r[k] !== object[k]).join('+')).join(',') }}
		</p>
		<p data-testid="code-frame-title">
			{{ object.title }}
		</p>
		<p v-if="stopped" data-testid="code-frame-stopped">
			stopped
		</p>
	</div>
</template>

<script>
import CnCodeFrame from '../../src/components/CnCodeFrame/CnCodeFrame.vue'

export default {
	name: 'CodeFrameHarness',
	components: { CnCodeFrame },
	data() {
		const match = typeof window !== 'undefined' ? window.location.search.match(/[?&]codeframe=([a-z-]+)/) : null
		return {
			fixture: match ? match[1] : 'fetch',
			object: { id: 'o1', title: 'Floor plan', status: 'open' },
			schema: { properties: { title: { type: 'string' }, status: { type: 'string', readOnly: true } } },
			requests: [],
			saves: [],
			stopped: false,
		}
	},

	computed: {
		// A stable object: an inline `{ object }` is a new value on every render and re-posts the inputs.
		inputValues() {
			return { object: this.object }
		},
	},

	methods: {
		resolve() {
			return '/code-frame/' + this.fixture + '.html'
		},

		// The reader has read-only access: OpenRegister refuses every write.
		save(record) {
			this.saves.push(record)
			return Promise.reject(new Error('403'))
		},
	},
}
</script>
