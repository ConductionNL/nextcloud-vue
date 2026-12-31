<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-compare-widget" data-testid="cn-compare-widget">
		<p v-if="error"
			class="cn-compare-widget__error"
			role="alert"
			data-testid="cn-compare-error">
			{{ error }}
		</p>
		<table v-else class="cn-compare-widget__table">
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
import { readPath } from '../../utils/readPath.js'

/**
 * CnCompareWidget — two records or two endpoint answers side by side, with what
 * differs marked. Registered as the `compare` widget type.
 *
 * `content`: `{ fields: Array<string | { key, label }>, left, right, pick?, options? }`.
 * A side is `{ record }` (an object already in hand), `{ endpoint }` (an app path
 * whose JSON answer is compared) or `{ register, schema, id | idParam }`, where
 * `idParam` names a route parameter. Lists and objects are compared per item.
 * With `pick: true` each side offers `options` (`[{ id, label }]`) to load another
 * record; that side reloads.
 *
 * ```json
 * { "type": "compare", "content": { "fields": ["status", "total"], "pick": true,
 *   "left": { "register": "app", "schema": "run", "idParam": "left" },
 *   "right": { "register": "app", "schema": "run", "idParam": "right" } } }
 * ```
 */
export default {
	name: 'CnCompareWidget',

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
		}
	},

	computed: {
		pick() {
			return this.content.pick === true
		},

		options() {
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
	},

	created() {
		this.loadBoth()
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
				return source.endpoint
			}
			const id = this.ids[side]
			if (source.register && source.schema && id) {
				return `/apps/openregister/api/objects/${source.register}/${source.schema}/${encodeURIComponent(id)}`
			}
			return null
		},

		idFor(side) {
			const source = this.content[side] || {}
			if (source.id) {
				return String(source.id)
			}
			const params = (this.$route && this.$route.params) || {}
			return source.idParam && params[source.idParam] ? String(params[source.idParam]) : ''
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

.cn-compare-widget__error {
	color: var(--color-error);
}
</style>
