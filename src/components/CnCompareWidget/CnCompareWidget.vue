<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-compare-widget" data-testid="cn-compare-widget">
		<p v-if="error || choicesError"
			class="cn-compare-widget__error"
			role="alert"
			data-testid="cn-compare-error">
			{{ error || choicesError }}
		</p>
		<div v-if="flowSource" class="cn-compare-widget__flow">
			<label>
				{{ t('nextcloud-vue', 'Flow') }}
				<select class="cn-compare-widget__pick"
					data-testid="cn-compare-flow-pick"
					:value="flow"
					@change="chooseFlow($event.target.value)">
					<option value="">
						{{ t('nextcloud-vue', 'Choose a flow') }}
					</option>
					<option v-for="option in flows" :key="option.id" :value="option.id">
						{{ option.label }}
					</option>
				</select>
			</label>
		</div>
		<table v-if="!error && !choicesError" class="cn-compare-widget__table">
			<thead>
				<tr>
					<th scope="col">
						{{ t('nextcloud-vue', 'Field') }}
					</th>
					<th v-for="side in sides"
						:key="side"
						scope="col"
						:data-testid="'cn-compare-head-' + side">
						<select v-if="pick"
							class="cn-compare-widget__pick"
							:aria-label="side === 'left' ? t('nextcloud-vue', 'Left record') : t('nextcloud-vue', 'Right record')"
							:data-testid="'cn-compare-pick-' + side"
							:value="ids[side]"
							@change="pickRecord(side, $event.target.value)">
							<option v-for="option in options" :key="option.id" :value="option.id">
								{{ option.label }}
							</option>
						</select>
						<span v-else>{{ side === 'left' ? t('nextcloud-vue', 'Left') : t('nextcloud-vue', 'Right') }}</span>
					</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="row in flatRows"
					:key="row.id"
					:class="{ 'cn-compare-widget__row--differs': row.differs, 'cn-compare-widget__child': row.child }"
					:data-testid="'cn-compare-row-' + row.id"
					:data-differs="row.differs ? 'true' : 'false'">
					<th scope="row">
						{{ row.label }}
					</th>
					<td>{{ display(row.diff.left, row.diff.kind) }}</td>
					<td>{{ display(row.diff.right, row.diff.kind) }}</td>
				</tr>
			</tbody>
		</table>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { cnFetchJson } from '../../utils/cnFetch.js'
import { compareValues } from '../../utils/compareValues.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { readPath } from '../../utils/readPath.js'
import { resolveFilterValue } from '../../utils/resolveFilterTokens.js'

/**
 * CnCompareWidget — two records or two endpoint answers side by side, with what
 * differs marked. Registered as the `compare` widget type.
 *
 * `content`: `{ fields: Array<string | { key, label }>, left, right, pick?, options? }`.
 * A side is `{ record }` (an object already in hand), `{ endpoint }` (an app path
 * whose JSON answer is compared) or `{ register, schema, id | idParam }`, where
 * `idParam` names a route parameter and `id` may be `@objectId` or `@object.<field>`
 * off the detail page's record (a list field gives its first entry). An `endpoint` may
 * carry `{name}` placeholders filled from the route's params, then its query
 * (`/apps/x/api/runs/{left}`, `?left=` on the page address). Lists and objects are compared per item.
 * With `pick: true` each side offers `options` (`[{ id, label }]`) to load another
 * record; that side reloads. `optionsSource` (an app path) reads those choices from
 * an endpoint instead; `{flow}` in it is filled with the flow chosen in the picker
 * that `flowSource` (an app path listing flows) adds. Both answer a list or
 * `{ results }` of `{ id, label | name | title }`.
 *
 * ```json
 * { "type": "compare", "content": { "fields": ["status", "total"], "pick": true,
 *   "left": { "register": "app", "schema": "run", "idParam": "left" },
 *   "right": { "register": "app", "schema": "run", "idParam": "right" } } }
 * ```
 */
export default {
	name: 'CnCompareWidget',

	inject: {
		// The detail page's object, so a side's `id` can say `@object.<field>`.
		cnObjectContext: { default: null },
		// The holder a widget-grid detail page provides instead.
		cnDetailObjectContext: { default: null },
	},

	props: {
		/** The widget content (see above). */
		content: {
			type: Object,
			default: () => ({}),
		},
	},

	data() {
		return {
			sides: ['left', 'right'],
			ids: { left: '', right: '' },
			records: { left: null, right: null },
			error: '',
			choicesError: '',
			flows: [],
			flow: '',
			loadedOptions: [],
		}
	},

	computed: {
		/** The detail page's `{ objectId, object }`, unwrapped, or null off a detail page. */
		objectCtx() {
			return resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext)
		},

		/** The two ids the sides read now, so a change to another field of the record reloads nothing. */
		sideIds() {
			return this.idFor('left') + '|' + this.idFor('right') + '|' + this.endpointFor('left') + '|' + this.endpointFor('right')
		},

		pick() {
			return this.content.pick === true
		},

		flowSource() {
			return typeof this.content.flowSource === 'string' ? this.content.flowSource : ''
		},

		optionsSource() {
			return typeof this.content.optionsSource === 'string' ? this.content.optionsSource : ''
		},

		options() {
			if (this.optionsSource) {
				return this.loadedOptions
			}
			return Array.isArray(this.content.options) ? this.content.options : []
		},

		/** @return {Array<{key: string, label: string}>} The fields to compare. */
		fields() {
			const fields = Array.isArray(this.content.fields) ? this.content.fields : []
			return fields.map((field) => (typeof field === 'string' ? { key: field, label: field } : { key: field.key, label: field.label || field.key }))
		},

		/** @return {Array<object>} One row per field, with the nested items of a list or object that differs. */
		rows() {
			return this.fields.map((field) => {
				const diff = compareValues(this.read('left', field.key), this.read('right', field.key))
				const children = diff.kind !== 'same' && diff.children ? diff.children : []
				return { ...field, diff, children }
			})
		},

		/** @return {Array<object>} The rows with each differing item of a list or object under its field. */
		flatRows() {
			const out = []
			for (const row of this.rows) {
				out.push({ id: row.key, label: row.label, diff: row.diff, differs: row.diff.kind !== 'same', child: false })
				for (const child of row.children) {
					out.push({ id: row.key + '.' + child.key, label: row.label + ' · ' + child.key, diff: child.diff, differs: child.diff.kind !== 'same', child: true })
				}
			}
			return out
		},
	},

	watch: {
		content: { handler: 'loadBoth', deep: true },
		// The record loads after the page does: read the sides again once it is there.
		sideIds: 'loadBoth',
		flowSource: 'loadFlows',
		optionsSource: 'loadOptions',
	},

	created() {
		this.loadBoth()
		this.loadFlows()
		this.loadOptions()
	},

	methods: {
		t,

		read(side, key) {
			const record = this.records[side]
			return record ? readPath(record, key) : undefined
		},

		display(value, kind) {
			if (kind === 'list' || kind === 'object') {
				return ''
			}
			if (value === null || value === undefined || value === '') {
				return '—'
			}
			return typeof value === 'object' ? JSON.stringify(value) : String(value)
		},

		/**
		 * Where a side's record comes from, or null when the side is not set.
		 *
		 * @param {string} side `left` or `right`.
		 * @return {string|null} The app path to read, or null.
		 */
		urlFor(side) {
			const source = this.content[side] || {}
			if (source.endpoint) {
				return this.fillEndpoint(source.endpoint)
			}
			const id = this.ids[side]
			if (source.register && source.schema && id) {
				return `/apps/openregister/api/objects/${source.register}/${source.schema}/${encodeURIComponent(id)}`
			}
			return null
		},

		/**
		 * An endpoint with its `{name}` placeholders filled from the route's params,
		 * then its query, and URL-encoded. A placeholder with no value gives no
		 * address, so the side stays empty instead of calling a half-built path.
		 *
		 * @param {string} endpoint The declared app path.
		 * @return {string|null} The path, or null when a placeholder has no value.
		 */
		fillEndpoint(endpoint) {
			const params = (this.$route && this.$route.params) || {}
			const query = (this.$route && this.$route.query) || {}
			let missing = false
			const filled = String(endpoint).replace(/\{([A-Za-z0-9_-]+)\}/g, (match, name) => {
				const raw = params[name] !== undefined && params[name] !== '' ? params[name] : query[name]
				const value = Array.isArray(raw) ? raw[0] : raw
				if (value === undefined || value === null || value === '') {
					missing = true
					return ''
				}
				return encodeURIComponent(String(value))
			})
			return missing ? null : filled
		},

		/**
		 * @param {string} side `left` or `right`.
		 * @return {string|null} The side's filled endpoint, or null when it has none.
		 */
		endpointFor(side) {
			const source = this.content[side] || {}
			return source.endpoint ? this.fillEndpoint(source.endpoint) : null
		},

		idFor(side) {
			const source = this.content[side] || {}
			if (source.id) {
				return this.resolveId(source.id)
			}
			const params = (this.$route && this.$route.params) || {}
			return source.idParam && params[source.idParam] ? String(params[source.idParam]) : ''
		},

		/**
		 * A side's `id` as text: a `@objectId` / `@object.<field>` token reads the
		 * detail page's object, a list takes its first entry, and a token that does
		 * not resolve gives no id (the side stays empty).
		 *
		 * @param {unknown} raw The declared id.
		 * @return {string} The id, or ''.
		 */
		resolveId(raw) {
			const value = resolveFilterValue(raw, this.objectCtx || undefined)
			const first = Array.isArray(value) ? value[0] : value
			if (first === undefined || first === null || first === '' || (typeof first === 'string' && first.charAt(0) === '@')) {
				return ''
			}
			return String(first)
		},

		async loadSide(side) {
			const source = this.content[side] || {}
			if (source.record) {
				this.records[side] = source.record
				return
			}
			const url = this.urlFor(side)
			if (!url) {
				this.records[side] = null
				return
			}
			try {
				this.records[side] = await cnFetchJson(url)
			} catch {
				this.records[side] = null
				this.error = t('nextcloud-vue', 'Could not load the {side} side.', { side: side === 'left' ? t('nextcloud-vue', 'left') : t('nextcloud-vue', 'right') })
			}
		},

		/**
		 * The `{ id, label }` choices an endpoint answers, as a list or `{ results }`.
		 *
		 * @param {string} url The app path to read.
		 * @return {Promise<Array<{id: string, label: string}>>} The choices.
		 */
		async readChoices(url) {
			const data = await cnFetchJson(url)
			const list = Array.isArray(data) ? data : ((data && data.results) || [])
			return list
				.filter((item) => item && item.id !== undefined && item.id !== null)
				.map((item) => ({ id: String(item.id), label: String(item.label || item.name || item.title || item.id) }))
		},

		async loadFlows() {
			this.flows = []
			this.choicesError = ''
			if (!this.flowSource) {
				return
			}
			try {
				this.flows = await this.readChoices(this.flowSource)
			} catch {
				this.choicesError = t('nextcloud-vue', 'Could not load the choices.')
			}
		},

		/** Reads the records offered as choices, with `{flow}` filled in; none until a flow is chosen when `flowSource` is set. */
		async loadOptions() {
			this.loadedOptions = []
			if (!this.optionsSource) {
				return
			}
			if (this.optionsSource.includes('{flow}') && !this.flow) {
				return
			}
			try {
				this.loadedOptions = await this.readChoices(this.optionsSource.replaceAll('{flow}', encodeURIComponent(this.flow)))
			} catch {
				this.choicesError = t('nextcloud-vue', 'Could not load the choices.')
			}
		},

		async chooseFlow(flow) {
			this.choicesError = ''
			this.flow = flow
			this.ids = { left: '', right: '' }
			this.records = { left: null, right: null }
			await this.loadOptions()
		},

		async loadBoth() {
			this.error = ''
			this.ids = { left: this.idFor('left'), right: this.idFor('right') }
			await Promise.all(this.sides.map((side) => this.loadSide(side)))
		},

		async pickRecord(side, id) {
			this.error = ''
			this.ids = { ...this.ids, [side]: id }
			await this.loadSide(side)
		},
	},
}
</script>

<style scoped>
.cn-compare-widget__table {
	width: 100%;
	border-collapse: collapse;
}

.cn-compare-widget__table th,
.cn-compare-widget__table td {
	padding: 6px 10px;
	text-align: start;
	border-bottom: 1px solid var(--color-border);
}

.cn-compare-widget__row--differs td {
	background: var(--color-warning-hover, var(--color-background-hover));
	font-weight: bold;
}

.cn-compare-widget__child th {
	padding-inline-start: 24px;
	font-weight: normal;
}

.cn-compare-widget__flow {
	margin-block-end: 8px;
}

.cn-compare-widget__error {
	color: var(--color-error-text, var(--color-error));
}
</style>
