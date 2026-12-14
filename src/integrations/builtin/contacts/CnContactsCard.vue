<!--
  - SPDX-License-Identifier: EUPL-1.2
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  -
  - CnContactsCard — bespoke widget for the `contacts` integration leaf.
  -
  - Surface-aware (per AD-2 of `openspec/changes/integration-contacts/design.md`
  - and AD-11 of `pluggable-integration-registry`):
  -
  - * `single-entity`   — canonical person chip: initials avatar + name + role.
  -                        THIS is the chip every Conduction app gets when a
  -                        schema property is typed `referenceType: 'contacts'`.
  - * `detail-page`     — count + 1-2 most recent contacts + "view all" link.
  - * `app-dashboard`   — scoped to current app/object, same compact layout.
  - * `user-dashboard`  — count badge + most-recent across all visible objects.
  -
  - Backed by:
  -   GET /api/objects/{register}/{schema}/{id}/integrations/contacts
  -
  - @spec openspec/changes/integration-contacts/specs/integrations/contacts/spec.md
  -->
<template>
	<!-- Single-entity surface: the canonical person chip (AD-2). -->
	<div
		v-if="surface === 'single-entity'"
		class="cn-contacts-card cn-contacts-card--chip"
		:title="chipTitle">
		<NcAvatar
			:size="28"
			:displayName="(primaryContact && primaryContact.displayName) || unknownLabel"
			:user="avatarSeed(primaryContact)"
			:url="(primaryContact && primaryContact.avatarUrl) || undefined"
			:isNoUser="true"
			:disableMenu="true"
			:disableTooltip="true"
			hideStatus />
		<div class="cn-contacts-card__chip-text">
			<span class="cn-contacts-card__chip-name">
				{{ (primaryContact && primaryContact.displayName) || unknownLabel }}
			</span>
			<span v-if="primaryContact && primaryContact.role" class="cn-contacts-card__chip-role">
				{{ primaryContact.role }}
			</span>
		</div>
	</div>

	<!-- All other surfaces: compact count + recent + view-all (per ADR-018). -->
	<div v-else class="cn-contacts-card">
		<header class="cn-contacts-card__header">
			<AccountMultiple :size="20" />
			<span class="cn-contacts-card__header-title">{{ titleLabel }}</span>
			<span class="cn-contacts-card__header-count">{{ contactsArray.length }}</span>
		</header>

		<!-- Loading -->
		<NcLoadingIcon v-if="loading" />

		<!-- Error -->
		<div v-else-if="error" class="cn-contacts-card__error">
			<AlertCircleOutline :size="20" />
			<span>{{ errorLabel }}</span>
		</div>

		<!-- Empty -->
		<div v-else-if="contactsArray.length === 0" class="cn-contacts-card__empty">
			{{ emptyLabel }}
		</div>

		<!-- Recent contacts -->
		<ul v-else class="cn-contacts-card__list">
			<li
				v-for="item in displayedContacts"
				:key="item.id"
				class="cn-contacts-card__item">
				<NcAvatar
					:size="32"
					:displayName="item.displayName || unknownLabel"
					:user="avatarSeed(item)"
					:url="item.avatarUrl || undefined"
					:isNoUser="true"
					:disableMenu="true"
					:disableTooltip="true"
					hideStatus />
				<div class="cn-contacts-card__item-text">
					<span class="cn-contacts-card__item-name">{{ item.displayName || unknownLabel }}</span>
					<span v-if="item.email" class="cn-contacts-card__item-email">{{ item.email }}</span>
				</div>
				<CnStatusBadge
					v-if="item.role"
					:label="item.role"
					variant="default"
					size="small" />
			</li>
		</ul>

		<footer v-if="contactsArray.length > displayMax" class="cn-contacts-card__footer">
			<button
				type="button"
				class="cn-contacts-card__view-all"
				@click="$emit('view-all')">
				{{ viewAllLabel }} ({{ contactsArray.length }})
			</button>
		</footer>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcAvatar, NcLoadingIcon } from '@nextcloud/vue'
import AccountMultiple from 'vue-material-design-icons/AccountMultiple.vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import CnStatusBadge from '../../../components/CnStatusBadge/CnStatusBadge.vue'
import { discardResponseBody } from '../../../utils/discardResponseBody.js'
import { buildHeaders, prefixUrl } from '../../../utils/index.js'

/**
 * CnContactsCard — vCard contacts widget.
 *
 * Renders four surfaces; the `single-entity` surface is the canonical
 * person chip used by every schema property typed
 * `referenceType: 'contacts'` across the app suite.
 *
 * Basic usage
 * ```vue
 * <CnContactsCard
 *   register="my-register"
 *   schema="case"
 *   object-id="abc-123"
 *   surface="detail-page" />
 * ```
 */
export default {
	name: 'CnContactsCard',

	components: {
		NcAvatar,
		NcLoadingIcon,
		AccountMultiple,
		AlertCircleOutline,
		CnStatusBadge,
	},

	props: {
		/** OpenRegister register id (slug or uuid). */
		register: { type: String, default: '' },
		/** OpenRegister schema id (slug or uuid). */
		schema: { type: String, default: '' },
		/** Parent object id. */
		objectId: { type: [String, Number], default: '' },
		/** Base API URL for OpenRegister. */
		apiBase: { type: String, default: '/apps/openregister/api' },

		/**
		 * Widget surface — `user-dashboard`, `app-dashboard`,
		 * `detail-page`, or `single-entity`. Unknown values fall back
		 * to `detail-page` layout (per AD-11 graceful fallback).
		 */
		surface: { type: String, default: 'detail-page' },

		/**
		 * Pre-resolved single contact for the `single-entity` chip.
		 * When provided (e.g. via a schema property reference), the
		 * component skips the fetch and renders the chip immediately.
		 */
		contact: { type: Object, default: null },

		/** How many contacts to show before the "view all" line. */
		displayMax: { type: Number, default: 2 },

		// --- Pre-translated labels ---
		/** Card title. */
		titleLabel: { type: String, default: () => t('nextcloud-vue', 'Contacts') },
		/** Empty state shown when no contact is linked. */
		emptyLabel: { type: String, default: () => t('nextcloud-vue', 'No contacts linked') },
		/** Message shown when the contacts could not be loaded. */
		errorLabel: { type: String, default: () => t('nextcloud-vue', 'Could not load contacts') },
		/** Stand-in name for a contact whose name is missing. */
		unknownLabel: { type: String, default: () => t('nextcloud-vue', 'Unknown contact') },
		/** Label for the link that opens the full contact list. */
		viewAllLabel: { type: String, default: () => t('nextcloud-vue', 'View all') },
	},

	emits: ['view-all'],

	data() {
		return {
			contacts: [],
			loading: false,
			error: null,
		}
	},

	computed: {
		/**
		 * Defensive view onto `this.contacts` — always an array.
		 * Guards against non-iterable shapes (object / null) per the
		 * Phase A / D-1 "this.contacts is not iterable" TypeError.
		 *
		 * @return {Array}
		 */
		contactsArray() {
			return Array.isArray(this.contacts) ? this.contacts : []
		},

		/**
		 * Most recent N (sorted by `linkedAt` desc).
		 */
		displayedContacts() {
			const sorted = [...this.contactsArray].sort((a, b) => {
				const aT = a?.linkedAt ? new Date(a.linkedAt).getTime() : 0
				const bT = b?.linkedAt ? new Date(b.linkedAt).getTime() : 0
				return bT - aT
			})
			return sorted.slice(0, this.displayMax)
		},

		/**
		 * For the single-entity chip: prefer the prop-supplied contact,
		 * else the first fetched one.
		 */
		primaryContact() {
			return this.contact || this.contactsArray[0] || null
		},

		chipTitle() {
			const c = this.primaryContact
			if (!c) {
				return ''
			}
			const bits = [c.displayName, c.email, c.role].filter(Boolean)
			return bits.join(' — ')
		},
	},

	watch: {
		objectId: {
			immediate: true,
			handler(id) {
				// In single-entity mode with a pre-resolved `contact`,
				// no fetch needed.
				if (this.surface === 'single-entity' && this.contact) {
					return
				}
				if (id && this.register && this.schema) {
					this.fetchContacts()
				}
			},
		},
	},

	methods: {
		initialsFor(contact) {
			const name = (contact?.displayName || '').trim()
			if (name === '') {
				return '?'
			}
			const parts = name.split(/\s+/).filter(Boolean)
			if (parts.length === 1) {
				return parts[0].charAt(0).toUpperCase()
			}
			return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
		},

		/**
		 * Stable seed for NcAvatar's deterministic colour + initials.
		 *
		 * @param {?object} contact ContactLink JSON (may be null).
		 *
		 * @return {string}
		 */
		avatarSeed(contact) {
			if (!contact) {
				return '?'
			}
			return contact.contactUid || contact.email || contact.displayName || '?'
		},

		async fetchContacts() {
			if (!this.register || !this.schema || !this.objectId) {
				return
			}
			this.loading = true
			this.error = null
			try {
				const url = `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/integrations/contacts`
				const response = await fetch(prefixUrl(url), { headers: buildHeaders() })
				if (!response.ok) {
					discardResponseBody(response)
					this.error = `${response.status} ${response.statusText}`
					this.contacts = []
					return
				}
				const data = await response.json()
				this.contacts = this.unwrapList(data)
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('CnContactsCard: Failed to fetch contacts', err)
				this.error = String(err?.message || err)
				this.contacts = []
			} finally {
				this.loading = false
			}
		},

		/**
		 * Normalise a list-shaped response body to an array. See
		 * CnContactsTab.unwrapList for the same canonical cascade
		 * (results → items → bare array → []).
		 *
		 * @param {object|Array<object>|null} data parsed JSON response body
		 *
		 * @return {Array}
		 */
		unwrapList(data) {
			if (Array.isArray(data)) {
				return data
			}
			if (data && typeof data === 'object') {
				if (Array.isArray(data.results)) {
					return data.results
				}
				if (Array.isArray(data.items)) {
					return data.items
				}
			}
			return []
		},
	},
}
</script>

<style scoped>
.cn-contacts-card {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px;
	/* Same card chrome as the other detail-page leaves (CnDetailCard) —
	   ADR-062: every body widget renders on visible card chrome. The chip
	   variant below overrides this back to its pill look. */
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	height: 100%;
}

.cn-contacts-card--chip {
	flex-direction: row;
	align-items: center;
	padding: 4px 8px;
	background-color: var(--color-background-hover);
	border: none;
	border-radius: var(--border-radius-pill, 16px);
	max-width: fit-content;
	height: auto;
}

.cn-contacts-card__chip-text {
	display: flex;
	flex-direction: column;
	min-width: 0;
}

.cn-contacts-card__chip-name {
	font-size: 13px;
	font-weight: 500;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-contacts-card__chip-role {
	font-size: 11px;
	color: var(--color-text-maxcontrast);
	font-style: italic;
}

.cn-contacts-card__header {
	display: flex;
	align-items: center;
	gap: 6px;
	color: var(--color-text-maxcontrast);
}

.cn-contacts-card__header-title {
	font-size: 13px;
	font-weight: 600;
	flex: 1;
}

.cn-contacts-card__header-count {
	font-size: 12px;
	background-color: var(--color-background-dark);
	padding: 2px 8px;
	border-radius: var(--border-radius-pill, 12px);
}

.cn-contacts-card__empty,
.cn-contacts-card__error {
	text-align: center;
	padding: 12px 8px;
	color: var(--color-text-maxcontrast);
	font-size: 12px;
}

.cn-contacts-card__error {
	color: var(--color-error-text, var(--color-error));
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
}

.cn-contacts-card__list {
	list-style: none;
	padding: 0;
	margin: 0;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-contacts-card__item {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 6px 4px;
	border-bottom: 1px solid var(--color-border);
}

.cn-contacts-card__item:last-child {
	border-bottom: none;
}

.cn-contacts-card__item-text {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
}

.cn-contacts-card__item-name {
	font-size: 13px;
	font-weight: 500;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-contacts-card__item-email {
	font-size: 11px;
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-contacts-card__item-role {
	font-size: 11px;
	color: var(--color-text-lighter);
	font-style: italic;
	white-space: nowrap;
}

.cn-contacts-card__footer {
	margin-top: 4px;
}

.cn-contacts-card__view-all {
	background: none;
	border: none;
	color: var(--color-primary-element);
	font-size: 12px;
	font-weight: 500;
	cursor: pointer;
	padding: 4px 0;
	width: 100%;
	text-align: center;
}

.cn-contacts-card__view-all:hover {
	text-decoration: underline;
}
</style>
