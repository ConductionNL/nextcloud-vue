<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-contact-cases-widget" data-testid="cn-contact-cases-widget">
		<template v-if="!activeUid">
			<NcTextField
				:modelValue="term"
				:label="searchLabel"
				type="search"
				data-testid="cn-contact-cases-search"
				@update:modelValue="onTermInput" />

			<p v-if="searching" class="cn-contact-cases-widget__status">
				{{ searchingLabel }}
			</p>
			<p v-else-if="searchError" class="cn-contact-cases-widget__status" role="alert">
				{{ searchError }}
			</p>
			<ul v-else-if="results.length > 0" class="cn-contact-cases-widget__results" data-testid="cn-contact-cases-results">
				<li v-for="contact in results" :key="contact.uid" class="cn-contact-cases-widget__result">
					<button
						type="button"
						class="cn-contact-cases-widget__open"
						:data-testid="`cn-contact-cases-open-${contact.uid}`"
						@click="openContact(contact)">
						<span class="cn-contact-cases-widget__name">{{ contact.fullName || contact.email || contact.uid }}</span>
						<span v-if="contactLine(contact)" class="cn-contact-cases-widget__meta">{{ contactLine(contact) }}</span>
					</button>
				</li>
			</ul>
			<p v-else-if="searched" class="cn-contact-cases-widget__status">
				{{ noContactsLabel }}
			</p>
		</template>

		<template v-else>
			<div class="cn-contact-cases-widget__card" data-testid="cn-contact-cases-card">
				<NcButton
					v-if="fromSearch"
					variant="tertiary"
					data-testid="cn-contact-cases-back"
					@click="backToSearch">
					<template #icon>
						<ArrowLeft :size="16" />
					</template>
					{{ backLabel }}
				</NcButton>
				<p v-if="activeContact" class="cn-contact-cases-widget__name cn-contact-cases-widget__card-name">
					{{ activeContact.fullName || activeContact.email || activeUid }}
				</p>
				<p v-if="activeContact && contactLine(activeContact)" class="cn-contact-cases-widget__meta">
					{{ contactLine(activeContact) }}
				</p>
			</div>

			<p v-if="loading" class="cn-contact-cases-widget__status">
				{{ loadingLabel }}
			</p>
			<p v-else-if="panelError" class="cn-contact-cases-widget__status" role="alert">
				{{ panelError }}
			</p>
			<template v-else>
				<p v-if="groups.length === 0 && unreadable === 0" class="cn-contact-cases-widget__status" data-testid="cn-contact-cases-empty">
					{{ noCasesLabel }}
				</p>
				<section
					v-for="group in groups"
					:key="group.schema"
					class="cn-contact-cases-widget__group"
					:data-testid="`cn-contact-cases-group-${group.schema}`">
					<h4 class="cn-contact-cases-widget__group-title">
						{{ group.label }} <span class="cn-contact-cases-widget__count">({{ group.count }})</span>
					</h4>
					<ul class="cn-contact-cases-widget__rows">
						<li v-for="row in group.rows" :key="row.objectUuid" class="cn-contact-cases-widget__row">
							<a v-if="row.url" :href="rowHref(row)" class="cn-contact-cases-widget__title">{{ row.title }}</a>
							<span v-else class="cn-contact-cases-widget__title">{{ row.title }}</span>
							<span v-if="row.role" class="cn-contact-cases-widget__role">{{ row.role }}</span>
							<span v-if="row.status" class="cn-contact-cases-widget__status-pill">{{ row.status }}</span>
						</li>
					</ul>
				</section>
				<p v-if="unreadable > 0" class="cn-contact-cases-widget__status" data-testid="cn-contact-cases-unreadable">
					{{ unreadableLabel }}
				</p>
				<p v-if="truncated" class="cn-contact-cases-widget__status" data-testid="cn-contact-cases-truncated">
					{{ truncatedLabel }}
				</p>
			</template>
		</template>
	</div>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcButton, NcTextField } from '@nextcloud/vue'
import ArrowLeft from 'vue-material-design-icons/ArrowLeft.vue'
import { readPath } from '../../utils/readPath.js'

/**
 * Shortest search term the contact search accepts, as the endpoint does.
 *
 * @type {number}
 */
const MIN_CHARS = 2

/**
 * CnContactCasesWidget: the contacts leaf's two surfaces, a name search and a
 * contact's cases panel.
 *
 * Registered twice. `contact-search` (the index surface) starts with a search
 * field: part of a name, an e-mail address or an organisation finds contacts in
 * the reader's own address books (`/api/integrations/contacts/search`), and a
 * result opens that contact's panel, with a way back to the results.
 * `contact-cases` (the detail surface) opens one contact straight away: its UID
 * comes from `content.contactUid`, or from the record in view through
 * `content.contactUidPath` (for example `contactUid`).
 *
 * The panel lists every object the contact is linked to, grouped by schema
 * under the schema's title, each with its title (a link to the object), the
 * link role and the status (`/api/integrations/contacts/{uid}/cases`). An
 * object the reader may not read is counted in one line, never named.
 *
 * ```json
 * { "id": "contact-search", "type": "contact-search", "title": "Contacts" }
 * { "id": "contact-cases", "type": "contact-cases", "title": "Cases", "content": { "contactUidPath": "contactUid" } }
 * ```
 *
 * @spec openspec/changes/contacts-leaf-cases-panel/specs/integration-contacts/spec.md
 */
export default {
	name: 'CnContactCasesWidget',

	components: { ArrowLeft, NcButton, NcTextField },

	props: {
		/**
		 * The widget configuration.
		 *
		 * - `contactUid`: open this contact's panel straight away.
		 * - `contactUidPath`: read the contact UID from the record in view at this path.
		 * - `searchEndpoint`: the name search (default `/apps/openregister/api/integrations/contacts/search`).
		 * - `casesEndpoint`: the panel, with `{uid}` (default `/apps/openregister/api/integrations/contacts/{uid}/cases`).
		 *
		 * @type {{contactUid?: string, contactUidPath?: string, searchEndpoint?: string, casesEndpoint?: string}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The record in view on a detail page, read through `content.contactUidPath`. */
		objectData: {
			type: Object,
			default: null,
		},
	},

	data() {
		return {
			term: '',
			results: [],
			searched: false,
			searching: false,
			searchError: '',
			searchTimer: null,
			searchSeq: 0,
			pickedContact: null,
			groups: [],
			unreadable: 0,
			truncated: false,
			loading: false,
			panelError: '',
		}
	},

	computed: {
		/** The contact the configuration names, if any. */
		configuredUid() {
			if (typeof this.content.contactUid === 'string' && this.content.contactUid !== '') {
				return this.content.contactUid
			}
			if (this.content.contactUidPath && this.objectData) {
				const value = readPath(this.objectData, this.content.contactUidPath)
				return typeof value === 'string' ? value : ''
			}
			return ''
		},

		/** Whether the panel was opened from a search result, so there is a way back. */
		fromSearch() {
			return this.configuredUid === '' && this.pickedContact !== null
		},

		activeContact() {
			return this.fromSearch ? this.pickedContact : null
		},

		activeUid() {
			return this.configuredUid || this.pickedContact?.uid || ''
		},

		searchLabel() {
			return t('nextcloud-vue', 'Search contacts by name, e-mail or organisation')
		},

		searchingLabel() {
			return t('nextcloud-vue', 'Searching…')
		},

		noContactsLabel() {
			return t('nextcloud-vue', 'No contacts found')
		},

		backLabel() {
			return t('nextcloud-vue', 'Back to the results')
		},

		loadingLabel() {
			return t('nextcloud-vue', 'Loading…')
		},

		noCasesLabel() {
			return t('nextcloud-vue', 'This contact is not linked to anything yet')
		},

		unreadableLabel() {
			return n('nextcloud-vue', '%n more item you may not see', '%n more items you may not see', this.unreadable)
		},

		truncatedLabel() {
			return t('nextcloud-vue', 'Only the first links are shown')
		},
	},

	watch: {
		activeUid: {
			immediate: true,
			handler(uid) {
				if (uid) {
					this.loadPanel(uid)
				}
			},
		},
	},

	beforeUnmount() {
		clearTimeout(this.searchTimer)
	},

	methods: {
		async http() {
			const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
			return { axios, generateUrl }
		},

		/**
		 * The organisation and e-mail of a contact, as one line.
		 *
		 * @param {object} contact A search result.
		 * @return {string}
		 */
		contactLine(contact) {
			return [contact.organisation, contact.email].filter((part) => typeof part === 'string' && part !== '').join(' · ')
		},

		/**
		 * A row's object link, under the Nextcloud web root.
		 *
		 * @param {object} row A panel row.
		 * @return {string}
		 */
		rowHref(row) {
			const root = (typeof window !== 'undefined' && window.OC && typeof window.OC.webroot === 'string') ? window.OC.webroot : ''
			return /^https?:\/\//.test(row.url) ? row.url : `${root}/index.php${row.url}`
		},

		/**
		 * Debounce the search on typing.
		 *
		 * @param {string} value The term.
		 * @return {void}
		 */
		onTermInput(value) {
			this.term = typeof value === 'string' ? value : ''
			clearTimeout(this.searchTimer)
			if (this.term.trim().length < MIN_CHARS) {
				this.results = []
				this.searched = false
				this.searchError = ''
				return
			}
			this.searchTimer = setTimeout(() => this.search(), 250)
		},

		/**
		 * Search the reader's address books; a later search wins over an earlier one.
		 *
		 * @return {Promise<void>}
		 */
		async search() {
			const seq = ++this.searchSeq
			this.searching = true
			this.searchError = ''
			try {
				const { axios, generateUrl } = await this.http()
				const url = generateUrl(this.content.searchEndpoint || '/apps/openregister/api/integrations/contacts/search')
				const { data } = await axios.get(url, { params: { q: this.term.trim() } })
				if (seq !== this.searchSeq) {
					return
				}
				this.results = Array.isArray(data?.results) ? data.results.filter((row) => row && row.uid) : []
				this.searched = true
			} catch {
				if (seq === this.searchSeq) {
					this.results = []
					this.searchError = t('nextcloud-vue', 'The contacts could not be searched')
				}
			} finally {
				if (seq === this.searchSeq) {
					this.searching = false
				}
			}
		},

		/**
		 * Open a search result's panel.
		 *
		 * @param {object} contact The result.
		 * @return {void}
		 */
		openContact(contact) {
			this.pickedContact = contact
		},

		backToSearch() {
			this.pickedContact = null
			this.groups = []
			this.unreadable = 0
			this.truncated = false
		},

		/**
		 * Read one contact's panel.
		 *
		 * @param {string} uid The contact UID.
		 * @return {Promise<void>}
		 */
		async loadPanel(uid) {
			this.loading = true
			this.panelError = ''
			try {
				const { axios, generateUrl } = await this.http()
				const template = this.content.casesEndpoint || '/apps/openregister/api/integrations/contacts/{uid}/cases'
				const { data } = await axios.get(generateUrl(template, { uid }))
				if (uid !== this.activeUid) {
					return
				}
				this.groups = Array.isArray(data?.groups) ? data.groups : []
				this.unreadable = Number(data?.unreadable) || 0
				this.truncated = data?.truncated === true
			} catch {
				this.groups = []
				this.panelError = t('nextcloud-vue', 'The linked items could not be loaded')
			} finally {
				this.loading = false
			}
		},
	},
}
</script>

<style scoped>
.cn-contact-cases-widget {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline, 4px) * 2);
}

.cn-contact-cases-widget__results,
.cn-contact-cases-widget__rows {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-contact-cases-widget__open {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	width: 100%;
	padding: calc(var(--default-grid-baseline, 4px) * 2);
	border: none;
	border-radius: var(--border-radius-element, 8px);
	background: transparent;
	text-align: start;
	cursor: pointer;
}

.cn-contact-cases-widget__open:hover,
.cn-contact-cases-widget__open:focus-visible {
	background: var(--color-background-hover);
}

.cn-contact-cases-widget__name {
	font-weight: bold;
}

.cn-contact-cases-widget__meta,
.cn-contact-cases-widget__status,
.cn-contact-cases-widget__count,
.cn-contact-cases-widget__role {
	color: var(--color-text-maxcontrast);
}

.cn-contact-cases-widget__card-name {
	margin: 0;
	font-size: 1.1em;
}

.cn-contact-cases-widget__group-title {
	margin: calc(var(--default-grid-baseline, 4px) * 2) 0 var(--default-grid-baseline, 4px);
	font-size: 1em;
	font-weight: bold;
}

.cn-contact-cases-widget__row {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: calc(var(--default-grid-baseline, 4px) * 2);
	padding: var(--default-grid-baseline, 4px) 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-contact-cases-widget__title {
	flex: 1 1 auto;
	color: var(--color-main-text);
}

a.cn-contact-cases-widget__title:hover,
a.cn-contact-cases-widget__title:focus-visible {
	text-decoration: underline;
}

.cn-contact-cases-widget__status-pill {
	padding: 0 calc(var(--default-grid-baseline, 4px) * 2);
	border-radius: var(--border-radius-pill, 999px);
	background: var(--color-background-dark);
	font-size: 0.9em;
}
</style>
