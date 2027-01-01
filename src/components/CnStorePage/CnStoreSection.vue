<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2

  One extra source of a store page, drawn by CnStorePage as its own section
  (built-in templates, a shared catalogue, apps on GitHub). The section reads
  its items from the URL the manifest names and maps their fields onto a card.
  What a card's action does stays the app's own (ADR-080 Decision 3): the
  section emits `select` and the host decides.
-->
<template>
	<NcNoteCard v-if="hidden && setupNote"
		type="info"
		class="cn-store-section__setup"
		:data-testid="`store-section-${section.id}-setup`">
		<p>{{ tr(setupNote.text) }}</p>
		<NcButton v-if="setupNote.linkRoute"
			variant="secondary"
			:data-testid="`store-section-${section.id}-setup-open`"
			@click="openSetup">
			{{ setupLabel }}
		</NcButton>
	</NcNoteCard>
	<section v-else-if="!hidden"
		class="cn-store-section"
		:aria-labelledby="headingId"
		:data-testid="`store-section-${section.id}`">
		<h2 :id="headingId" class="cn-store-section__title">
			{{ tr(section.title || '') }}
		</h2>
		<p v-if="section.description" class="cn-store-section__intro">
			{{ tr(section.description) }}
		</p>

		<NcNoteCard v-for="note in shownNotes"
			:key="note.key"
			:type="note.type"
			:data-testid="`store-section-${section.id}-note`">
			{{ note.text }}
		</NcNoteCard>

		<NcLoadingIcon v-if="loading" :size="32" />
		<NcNoteCard v-else-if="failed"
			type="warning"
			:data-testid="`store-section-${section.id}-failed`">
			{{ failedText }}
		</NcNoteCard>
		<p v-else-if="visibleItems.length === 0"
			class="cn-store-section__empty"
			:data-testid="`store-section-${section.id}-empty`">
			{{ emptyText }}
		</p>
		<ul v-else class="cn-store-section__grid">
			<li v-for="item in visibleItems"
				:key="item.key"
				class="cn-store-section__card"
				data-testid="store-section-card">
				<h3 class="cn-store-section__card-title">
					{{ item.title }}
				</h3>
				<span v-if="item.category" class="cn-store-section__pill">{{ item.category }}</span>
				<span v-for="badge in item.badges"
					:key="badge"
					class="cn-store-section__pill"
					data-testid="store-section-badge">{{ tr(badge) }}</span>
				<span v-if="!item.available"
					class="cn-store-section__pill cn-store-section__pill--unavailable"
					data-testid="store-section-unavailable">{{ unavailableText }}</span>
				<p v-if="item.description" class="cn-store-section__card-text">
					{{ item.description }}
				</p>
				<ul v-if="item.meta.length > 0" class="cn-store-section__meta" data-testid="store-section-meta">
					<li v-for="chip in item.meta" :key="chip" class="cn-store-section__chip">
						{{ chip }}
					</li>
				</ul>
				<div class="cn-store-section__card-foot">
					<span v-if="item.version">{{ versionLine(item) }}</span>
					<NcButton v-if="showAction && item.available"
						variant="secondary"
						data-testid="store-section-action"
						@click="select(item)">
						{{ actionLabel }}
					</NcButton>
				</div>
			</li>
		</ul>
	</section>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { generateUrl, getRootUrl } from '@nextcloud/router'
import { NcButton, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'

const DEFAULT_FIELDS = {
	key: 'id',
	title: 'title',
	description: 'description',
	category: 'category',
	version: 'version',
}

/**
 * Read a dotted path of an object.
 *
 * @param {object} source The object.
 * @param {string} path The path, for example `meta.title`.
 * @return {string|number|boolean|object|undefined} The value, or undefined.
 */
function readPath(source, path) {
	if (typeof path !== 'string' || path === '') {
		return undefined
	}
	return path.split('.').reduce((value, part) => (value === null || value === undefined ? undefined : value[part]), source)
}

const NOTE_TYPES = ['info', 'warning', 'error', 'success']

export default {
	name: 'CnStoreSection',

	components: { NcButton, NcLoadingIcon, NcNoteCard },

	props: {
		/**
		 * The section: `{ id, title, description?, url, params?, itemsPath?,
		 * fields?, emptyLabel?, hideWhenEmpty?, actionLabel?, actionRoute? }`.
		 * `actionRoute` is a path such as `/templates/{key}/use`: the card action
		 * goes there, with `{key}` or any `{itemPath}` filled from the item. `url` is an app
		 * route such as `/apps/buildiq/api/templates`; `itemsPath` names the list
		 * in the response (`results` by default); `fields` maps card fields
		 * (`key`, `title`, `description`, `category`, `version`) onto item paths,
		 * and `fields.meta` lists item paths shown as chips on the card. With
		 * `queryParam` the search text is sent to the route under that name
		 * instead of narrowing the cards in the browser. `fields.available` names
		 * an item path: an item where it reads `false` keeps its card but drops
		 * the action and shows `unavailableLabel`. `setupNote`
		 * (`{ text, linkLabel?, linkRoute? }`) is drawn in place of a section
		 * that `hideWhenEmpty` leaves out, with a button to `linkRoute`; the app
		 * sets it only for a reader who may do that setup. `notes`
		 * (`[{ when, equals?, unless?, text, type? }]`) are drawn above the cards
		 * after a read: each shows when the response's `when` path is truthy (or
		 * equals `equals`) and its `unless` path is not, for example a rate-limit
		 * hint on `rateLimited`; a section showing a note is not left out by
		 * `hideWhenEmpty`. `badges` (`[{ when, equals?, unless?, label }]`) add a
		 * pill to each card whose item meets the same kind of condition.
		 */
		section: { type: Object, required: true },
		/** Whether this reader sees the card action. The app's route still decides. */
		canAct: { type: Boolean, default: false },
		/** Only the items of this category show; empty shows all. */
		category: { type: String, default: '' },
		/** The search text the store page holds; matched against title and description. */
		query: { type: String, default: '' },
		/** The app's translate function. */
		tr: { type: Function, default: (key) => key },
	},

	emits: ['select', 'loaded'],

	data() {
		return { items: [], answer: null, loading: true, failed: false, queryTimer: null, requestSeq: 0 }
	},

	computed: {
		/** The heading id the section is labelled by. */
		headingId() {
			return `cn-store-section-${this.section.id}-heading`
		},

		/** The card fields mapped onto item paths. */
		fields() {
			return { ...DEFAULT_FIELDS, ...(this.section.fields || {}) }
		},

		/** The items as cards, narrowed by the category and the search. */
		visibleItems() {
			const needle = this.section.queryParam ? '' : this.query.trim().toLowerCase()
			return this.items.filter((item) => {
				if (this.category !== '' && item.category !== this.category) {
					return false
				}
				if (needle === '') {
					return true
				}
				return `${item.title} ${item.description}`.toLowerCase().includes(needle)
			})
		},

		/** A section with `hideWhenEmpty` and nothing to show (or a failed read) is left out. */
		hidden() {
			return this.section.hideWhenEmpty === true && this.loading === false && this.shownNotes.length === 0 && (this.failed || this.items.length === 0)
		},

		/** The note drawn in place of a left-out section, or null. */
		setupNote() {
			const note = this.section.setupNote
			return note && typeof note.text === 'string' && note.text !== '' ? note : null
		},

		/** The label of the setup note's button. */
		setupLabel() {
			return this.setupNote?.linkLabel ? this.tr(this.setupNote.linkLabel) : t('nextcloud-vue', 'Open the setup')
		},

		/** The badge of a card whose item is not available. */
		unavailableText() {
			return this.section.unavailableLabel ? this.tr(this.section.unavailableLabel) : t('nextcloud-vue', 'Not available')
		},

		/** The section's notes whose condition the last answer meets. */
		shownNotes() {
			const notes = Array.isArray(this.section.notes) ? this.section.notes : []
			if (this.loading || this.answer === null) {
				return []
			}
			return notes
				.map((note, index) => ({ note, index }))
				.filter(({ note }) => note && typeof note.text === 'string' && note.text !== ''
					&& this.noteMet(note))
				.map(({ note, index }) => ({
					key: `note-${index}`,
					text: this.tr(note.text),
					type: NOTE_TYPES.includes(note.type) ? note.type : 'info',
				}))
		},

		/** Whether a card offers its action. */
		showAction() {
			return this.canAct && this.section.actionLabel !== false
		},

		/** The card action's label. */
		actionLabel() {
			return this.section.actionLabel ? this.tr(this.section.actionLabel) : t('nextcloud-vue', 'Install')
		},

		/** The text of an empty section. */
		emptyText() {
			return this.section.emptyLabel ? this.tr(this.section.emptyLabel) : t('nextcloud-vue', 'Nothing to show yet')
		},

		/** The text of a failed read. */
		failedText() {
			return t('nextcloud-vue', 'This list could not be loaded.')
		},
	},

	watch: {
		/** A section with `queryParam` searches on the server: read again shortly after typing stops. */
		query() {
			if (!this.section.queryParam) {
				return
			}
			clearTimeout(this.queryTimer)
			this.queryTimer = setTimeout(() => this.load(), 300)
		},
	},

	mounted() {
		this.load()
	},

	beforeUnmount() {
		clearTimeout(this.queryTimer)
	},

	methods: {
		/**
		 * Whether a URL is a path on this Nextcloud. It is resolved the way the
		 * browser resolves it, so `//host` and `/\\host` (which browsers read as
		 * `//host`) count as another host.
		 *
		 * @param {string} url The section URL.
		 * @return {boolean} True for a root-relative path on this origin.
		 */
		isLocalPath(url) {
			if (!url.startsWith('/')) {
				return false
			}
			try {
				const origin = window.location.origin
				return new URL(url, origin).origin === origin
			} catch {
				return false
			}
		},

		/**
		 * The request URL of the section, with its params.
		 *
		 * @return {string} The URL, or '' when the section names no path on this Nextcloud.
		 */
		requestUrl() {
			const url = String(this.section.url || '')
			// Only a path on this Nextcloud is read: the request carries the
			// reader's request token, which must never reach another host.
			if (!this.isLocalPath(url)) {
				return ''
			}
			// Every path gets the webroot: an app route through generateUrl, any
			// other path (an OCS route, say) by its root prefix.
			const base = url.startsWith('/apps/') ? generateUrl(url) : getRootUrl() + url
			const query = this.query.trim()
			const params = new URLSearchParams({
				...(this.section.params || {}),
				...(this.section.queryParam && query !== '' ? { [this.section.queryParam]: query } : {}),
			}).toString()
			if (params === '') {
				return base
			}
			return `${base}${base.includes('?') ? '&' : '?'}${params}`
		},

		/**
		 * Map one response item onto a card.
		 *
		 * @param {object} raw The item.
		 * @param {number} index Its position, the key of last resort.
		 * @return {object} The card, with the item under `raw`.
		 */
		toCard(raw, index) {
			const key = readPath(raw, this.fields.key)
			return {
				key: key === undefined || key === null ? `item-${index}` : String(key),
				title: String(readPath(raw, this.fields.title) ?? ''),
				description: String(readPath(raw, this.fields.description) ?? ''),
				category: String(readPath(raw, this.fields.category) ?? ''),
				version: String(readPath(raw, this.fields.version) ?? ''),
				meta: this.metaOf(raw),
				badges: (Array.isArray(this.section.badges) ? this.section.badges : [])
					.filter((badge) => typeof badge?.label === 'string' && this.ruleMet(raw, badge))
					.map((badge) => badge.label),

				available: typeof this.fields.available !== 'string' || readPath(raw, this.fields.available) !== false,
				raw,
			}
		},

		/**
		 * The chips of a card: the non-empty values of the section's `meta` paths
		 * (`fields.meta`, a list of item paths); a list value adds one chip each.
		 *
		 * @param {object} raw The item.
		 * @return {string[]} The chips.
		 */
		metaOf(raw) {
			const paths = Array.isArray(this.fields.meta) ? this.fields.meta : []
			return paths.flatMap((path) => {
				const value = readPath(raw, path)
				const values = Array.isArray(value) ? value : [value]
				return values.filter((entry) => entry !== undefined && entry !== null && entry !== '').map(String)
			})
		},

		/**
		 * Read the section's items.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			// Only the latest read may fill the section: an older, slower answer
			// to an earlier search must not overwrite a newer one.
			const seq = ++this.requestSeq
			this.loading = true
			this.failed = false
			let items = []
			let failed = false
			let answer = null
			try {
				const url = this.requestUrl()
				if (url === '') {
					throw new Error('not a path on this Nextcloud')
				}
				const response = await fetch(url, {
					headers: {
						Accept: 'application/json',
						...(window.OC?.requestToken ? { requesttoken: window.OC.requestToken } : {}),
					},
				})
				if (response.ok !== true) {
					throw new Error(String(response.status))
				}
				const body = await response.json()
				answer = body !== null && typeof body === 'object' && !Array.isArray(body) ? body : null
				const list = Array.isArray(body) ? body : readPath(body, this.section.itemsPath || 'results')
				items = Array.isArray(list) ? list.map((raw, index) => this.toCard(raw, index)) : []
			} catch {
				failed = true
			}
			if (seq !== this.requestSeq) {
				return
			}
			this.items = items
			this.answer = answer
			this.failed = failed
			this.loading = false
			/**
			 * @event loaded Emitted after each read, with the categories the section's items carry.
			 * @type {{ id: string, categories: string[], failed: boolean }}
			 */
			this.$emit('loaded', {
				id: this.section.id,
				categories: [...new Set(this.items.map((item) => item.category).filter((value) => value !== ''))],
				failed: this.failed,
			})
		},

		/**
		 * Whether the last answer meets a note's condition: its `when` path is
		 * truthy, or equals `equals` when the note gives one, and its `unless`
		 * path is not truthy.
		 *
		 * @param {object} note The note.
		 * @return {boolean} Whether the note shows.
		 */
		noteMet(note) {
			return this.ruleMet(this.answer, note)
		},

		/**
		 * Whether a rule `{ when, equals?, unless? }` holds for an object (an
		 * answer for a note, an item for a badge).
		 *
		 * @param {object} source The object.
		 * @param {object} rule The rule.
		 * @return {boolean} Whether it holds.
		 */
		ruleMet(source, rule) {
			const value = readPath(source, rule.when)
			const met = Object.hasOwn(rule, 'equals') ? value === rule.equals : Boolean(value)
			return met && !(typeof rule.unless === 'string' && Boolean(readPath(source, rule.unless)))
		},

		/**
		 * The version line of a card.
		 *
		 * @param {object} item The card.
		 * @return {string} The line.
		 */
		versionLine(item) {
			return t('nextcloud-vue', 'Version {version}', { version: item.version })
		},

		/**
		 * Go to the route the setup note names.
		 *
		 * @return {void}
		 */
		openSetup() {
			if (this.$router && typeof this.setupNote?.linkRoute === 'string') {
				this.$router.push(this.setupNote.linkRoute)
			}
		},

		/**
		 * Hand the chosen item to the host.
		 *
		 * @param {object} item The card.
		 */
		select(item) {
			/**
			 * @event select Emitted when a card's action is clicked; the host performs it.
			 * @type {{ section: string, item: object }}
			 */
			this.$emit('select', { section: this.section.id, item: item.raw })
			const path = this.actionPath(item)
			if (path !== '' && this.$router) {
				this.$router.push(path)
			}
		},

		/**
		 * The section's `actionRoute` filled from a card: `{key}` is the card key,
		 * any other `{path}` reads the item. Every value is URL-encoded.
		 *
		 * @param {object} item The card.
		 * @return {string} The path, or '' when the section declares none.
		 */
		actionPath(item) {
			if (typeof this.section.actionRoute !== 'string' || this.section.actionRoute === '') {
				return ''
			}
			return this.section.actionRoute.replace(/\{([\w.]+)\}/g, (match, path) => {
				const value = path === 'key' ? item.key : readPath(item.raw, path)
				return encodeURIComponent(value === undefined || value === null ? '' : String(value))
			})
		},
	},
}
</script>

<style scoped>
.cn-store-section {
	margin-top: calc(var(--default-grid-baseline) * 6);
}

.cn-store-section__title {
	font-size: 1.25em;
	margin-bottom: calc(var(--default-grid-baseline) * 2);
}

.cn-store-section__intro,
.cn-store-section__empty {
	color: var(--color-text-maxcontrast);
}

.cn-store-section__grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	gap: calc(var(--default-grid-baseline) * 3);
	list-style: none;
	padding: 0;
}

.cn-store-section__card {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline) * 2);
	padding: calc(var(--default-grid-baseline) * 4);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
}

.cn-store-section__card-title {
	font-size: 1em;
	margin: 0;
}

.cn-store-section__pill {
	align-self: flex-start;
	padding: 0 calc(var(--default-grid-baseline) * 2);
	border-radius: var(--border-radius-pill);
	background: var(--color-background-dark);
	font-size: 0.85em;
}

.cn-store-section__pill--unavailable {
	background: var(--color-warning);
	color: var(--color-warning-text);
}

.cn-store-section__card-text {
	margin: 0;
	flex: 1;
}

.cn-store-section__meta {
	display: flex;
	flex-wrap: wrap;
	gap: var(--default-grid-baseline);
	list-style: none;
	padding: 0;
	margin: 0;
}

.cn-store-section__chip {
	padding: 0 calc(var(--default-grid-baseline) * 2);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-pill);
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}

.cn-store-section__card-foot {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: calc(var(--default-grid-baseline) * 2);
	color: var(--color-text-maxcontrast);
}
</style>
