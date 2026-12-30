<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-shared-with-me-widget" data-testid="cn-shared-with-me-widget">
		<CnWidgetPlaceholder v-if="loading && rows.length === 0" shape="rows" :count="3" />
		<p v-else-if="failed" class="cn-shared-with-me-widget__muted" data-testid="cn-shared-with-me-error">
			{{ t('nextcloud-vue', 'What was shared with you could not be loaded.') }}
		</p>
		<p v-else-if="rows.length === 0" class="cn-shared-with-me-widget__muted" data-testid="cn-shared-with-me-empty">
			{{ emptyText }}
		</p>
		<ul v-else class="cn-shared-with-me-widget__list">
			<li v-for="row in shownRows"
				:key="row.id"
				class="cn-shared-with-me-widget__row"
				data-testid="cn-shared-with-me-row">
				<a :href="row.href" class="cn-shared-with-me-widget__link">
					<span class="cn-shared-with-me-widget__text">
						<span class="cn-shared-with-me-widget__name">{{ row.name }}</span>
						<span class="cn-shared-with-me-widget__meta">{{ row.meta }}</span>
					</span>
					<span class="cn-shared-with-me-widget__tag" data-testid="cn-shared-with-me-permission">
						{{ row.permission }}
					</span>
				</a>
			</li>
		</ul>
		<p v-if="total > shownRows.length && shownRows.length > 0" class="cn-shared-with-me-widget__muted cn-shared-with-me-widget__more" data-testid="cn-shared-with-me-more">
			{{ n('nextcloud-vue', '%n more object', '%n more objects', total - shownRows.length) }}
		</p>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { formatBoardDate } from '../../utils/boardDate.js'
import { CnWidgetPlaceholder } from '../CnWidgetPlaceholder/index.js'

/** Core's update bit: a grant carrying it lets the reader edit the object. */
const PERMISSION_UPDATE = 2

/**
 * CnSharedWithMeWidget — the objects other people shared with the reader, across
 * every register (`shared-with-me`, object-level-sharing D7): each with its name,
 * what kind of record it is, when it last changed, and whether the reader may
 * view or edit it. A row opens the object's own page.
 *
 * Reads OpenRegister's `GET /apps/openregister/api/shared-with-me/objects`, which
 * reads every granted object again as the reader, so a grant in another
 * organisation never shows up here. The Shares tab on the object's page
 * (`CnObjectAccessTab`) is where the owner grants and revokes.
 *
 * Example (dashboard manifest placement):
 * ```json
 * { "id": "shared", "type": "shared-with-me", "title": "Shared with me", "content": { "limit": 5 } }
 * ```
 */
export default {
	name: 'CnSharedWithMeWidget',

	components: { CnWidgetPlaceholder },

	inject: {
		/** Host translate function provided by CnAppRoot. */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * `{ limit?, emptyText?, objectUrl?, sampleRows? }`. `limit` defaults to 5.
		 * `objectUrl` is a path template with `{register}`, `{schema}` and `{id}`,
		 * defaulting to OpenRegister's object page. `sampleRows` draws those rows
		 * instead of reading (a picker's miniature).
		 *
		 * @type {{limit?: number, emptyText?: string, objectUrl?: string, sampleRows?: Array<object>}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},
	},

	data() {
		return { loading: false, failed: false, rows: [], total: 0, now: new Date() }
	},

	computed: {
		/** @return {number} How many objects to show. */
		limit() {
			const limit = Number(this.content && this.content.limit)
			return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 50) : 5
		},

		/** @return {Array<object>} The rows to draw. */
		shownRows() {
			return this.rows.slice(0, this.limit).map((row) => this.view(row))
		},

		/** @return {string} The empty line. */
		emptyText() {
			const own = this.content && this.content.emptyText
			return own ? this.cnTranslate(own) : t('nextcloud-vue', 'Nothing has been shared with you yet.')
		},
	},

	mounted() {
		this.load()
	},

	methods: {
		t,
		n,

		/**
		 * Read the objects shared with the reader.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			const sample = this.content && Array.isArray(this.content.sampleRows) ? this.content.sampleRows : null
			if (sample) {
				this.rows = sample
				this.total = sample.length
				return
			}
			this.loading = true
			this.failed = false
			try {
				const response = await axios.get(generateUrl('/apps/openregister/api/shared-with-me/objects'), { params: { _limit: this.limit } })
				const data = (response && response.data) || {}
				this.rows = Array.isArray(data.results) ? data.results : []
				this.total = typeof data.total === 'number' ? data.total : this.rows.length
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('[CnSharedWithMeWidget] could not load', error)
				this.failed = true
				this.rows = []
				this.total = 0
			} finally {
				this.loading = false
			}
		},

		/**
		 * One shared object as the list draws it.
		 *
		 * @param {object} row A row of the shared-with-me list.
		 * @return {{id: string, name: string, meta: string, permission: string, href: string}}
		 */
		view(row) {
			const register = row.register || {}
			const schema = row.schema || {}
			const parts = []
			if (schema.title) {
				parts.push(this.cnTranslate(schema.title))
			}
			if (row.updated) {
				parts.push(t('nextcloud-vue', 'Changed {date}', { date: formatBoardDate(row.updated, this.now) }))
			}
			const canEdit = (Number(row.permissions) & PERMISSION_UPDATE) === PERMISSION_UPDATE
			return {
				id: String(row.id),
				name: row.name || String(row.id),
				meta: parts.join(' · '),
				permission: canEdit ? t('nextcloud-vue', 'Can edit') : t('nextcloud-vue', 'Can view'),
				href: this.href(register, schema, row.id),
			}
		},

		/**
		 * Where a row opens: the content's template, or OpenRegister's object page.
		 *
		 * @param {object} register `{ id, slug }`.
		 * @param {object} schema `{ id, slug }`.
		 * @param {string} id The object uuid.
		 * @return {string} The address.
		 */
		href(register, schema, id) {
			const template = (this.content && this.content.objectUrl) || '/apps/openregister/objects/{register}/{schema}/{id}'
			return generateUrl(template, {
				register: String(register.slug || register.id || ''),
				schema: String(schema.slug || schema.id || ''),
				id: String(id),
			})
		},
	},
}
</script>

<style scoped>
.cn-shared-with-me-widget__list {
	display: flex;
	flex-direction: column;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-shared-with-me-widget__row + .cn-shared-with-me-widget__row {
	border-top: 1px solid var(--color-border);
}

.cn-shared-with-me-widget__link {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 10px 0;
	color: inherit;
	text-decoration: none;
}

.cn-shared-with-me-widget__link:hover .cn-shared-with-me-widget__name,
.cn-shared-with-me-widget__link:focus-visible .cn-shared-with-me-widget__name {
	text-decoration: underline;
}

.cn-shared-with-me-widget__text {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-shared-with-me-widget__name {
	overflow: hidden;
	font-size: 14px;
	font-weight: 600;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-shared-with-me-widget__meta,
.cn-shared-with-me-widget__muted {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-shared-with-me-widget__muted {
	margin: 0;
}

.cn-shared-with-me-widget__more {
	padding-top: 8px;
}

.cn-shared-with-me-widget__tag {
	flex: none;
	padding: 3px 10px;
	border-radius: 12px;
	background: var(--color-background-dark);
	color: var(--color-main-text);
	font-size: 13px;
	white-space: nowrap;
}
</style>
