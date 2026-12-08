<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-address-search" data-testid="cn-address-search">
		<CnSearchSelect
			v-if="!manualShown"
			:modelValue="selectedOption ? selectedOption.id : null"
			:options="shownOptions"
			:inputLabel="inputLabel || t('nextcloud-vue', 'Search an address')"
			:labelOutside="labelOutside"
			:placeholder="placeholder || t('nextcloud-vue', 'Street, postcode or place')"
			:loading="searching"
			:filterable="false"
			:clearable="clearable"
			:disabled="disabled"
			@search="onSearch"
			@update:modelValue="onPick" />
		<p v-if="unavailable && !manualFallback"
			class="cn-address-search__note"
			role="status"
			data-testid="cn-address-search-unavailable">
			{{ t('nextcloud-vue', 'Address search is not available right now.') }}
		</p>
		<template v-if="manualShown">
			<CnNoticeWidget
				v-if="unavailable"
				:inline="true"
				:content="unavailableNotice"
				data-testid="cn-address-search-unavailable" />
			<div class="cn-address-search__manual" data-testid="cn-address-search-manual">
				<div v-for="field in manualFields"
					:key="field.key"
					class="cn-address-search__field"
					:class="{ 'cn-address-search__city': field.key === 'city' }">
					<label class="cn-address-search__label" :for="fieldId(field.key)">{{ field.label }}</label>
					<NcTextField
						:id="fieldId(field.key)"
						:modelValue="typed[field.key]"
						:label="field.label"
						:labelOutside="true"
						:disabled="disabled"
						:data-testid="`cn-address-search-${field.key}`"
						@update:modelValue="setManual(field.key, $event)" />
				</div>
			</div>
		</template>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcTextField } from '@nextcloud/vue'
import { prefixUrl } from '../../utils/headers.js'
import { stripTrailingSlashes } from '../../utils/trailingSlashes.js'
import { CnNoticeWidget } from '../CnNoticeWidget/index.js'
import { CnSearchSelect } from '../CnSearchSelect/index.js'

/** How long typing rests before a search runs, in ms. */
const SEARCH_DELAY = 250

/** The id the current value carries in the option list. */
const CURRENT_ID = '__cn-address-current'

/** Numbers the instances, so each typed field has an id its label points at. */
let instanceCount = 0

/** A Dutch postcode inside a typed search term, such as "1234 AB" or "1234ab". */
const POSTCODE = /\b(\d{4})\s?([a-z]{2})\b/i

/**
 * Split a search term into the typed-address parts: a Dutch postcode goes
 * to the postcode field, the rest to street and house number.
 *
 * @spec openspec/specs/address-search/spec.md#requirement-an-unavailable-address-search-falls-back-to-typed-fields
 * @param {string} term What was typed in the search.
 * @return {{street: string, postcode: string}} The parts.
 */
export function manualPartsOf(term) {
	const text = String(term || '').trim()
	const match = text.match(POSTCODE)
	if (!match) {
		return { street: text, postcode: '' }
	}
	const street = (text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length))
		.replace(/\s*,\s*/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
	return { street, postcode: `${match[1]} ${match[2].toUpperCase()}` }
}

/**
 * WGS84 coordinates from a Locatieserver document: a normalised
 * `location.coordinates` (`[lng, lat]`) or a raw `centroide_ll` WKT point.
 *
 * @param {object|null} doc The document.
 * @return {{lat: number, lng: number}|null} The coordinates, or null.
 */
export function addressCoordinates(doc) {
	if (!doc) {
		return null
	}
	if (Array.isArray(doc.location?.coordinates)) {
		const [lng, lat] = doc.location.coordinates
		return { lat, lng }
	}
	const match = typeof doc.centroide_ll === 'string' ? doc.centroide_ll.match(/POINT\(([^ ]+) ([^ ]+)\)/) : null
	return match ? { lng: parseFloat(match[1]), lat: parseFloat(match[2]) } : null
}

/**
 * The Locatieserver id of a document: PDOK's own `id`, or `pdokId` where a
 * proxy (integriq) normalised the document.
 *
 * @spec openspec/specs/address-search/spec.md#requirement-an-address-field-over-the-pdok-locatieserver
 * @param {object|null|undefined} doc A Locatieserver document.
 * @return {string} The id, or '' when the document has none.
 */
export function documentId(doc) {
	const id = doc?.id || doc?.pdokId
	return id ? String(id) : ''
}

/**
 * A Locatieserver document's display text.
 *
 * @param {object|null} doc The document.
 * @return {string} The address text.
 */
export function addressText(doc) {
	return doc ? doc.displayName || doc.weergavenaam || doc.display || '' : ''
}

/**
 * CnAddressSearch — an address field over the PDOK Locatieserver (BAG
 * addresses, streets, places and postcodes): suggestions as the user types,
 * a free-text search when nothing is suggested, and on a pick the full
 * document with its coordinates. Built on CnSearchSelect.
 *
 * Browsers never call api.pdok.nl directly (ADR-022): requests go to a
 * PDOK proxy with `suggest`, `free` and `lookup/{id}` routes. By default
 * that is the `/api/pdok` route of the first installed app among
 * `appCandidates` (integriq, then openconnector); `endpoint` names another
 * base URL. When the proxy answers 404 or 503 the field says address search
 * is unavailable and stays usable, so a form around it can still be saved.
 *
 * `select` emits `{ result, coordinates, address }`: the looked-up document,
 * `{ lat, lng }` or null, and the display text. `update:modelValue` emits
 * the display text, or null when cleared.
 *
 * With `manualFallback`, an unavailable search turns into a warning notice
 * (`unavailableTitle`, `unavailableText`) and fields to type the address in
 * (street and house number, postcode, and the place with `manualCity`), as
 * DqZaakLocatie draws when PDOK does not answer. Typing emits
 * `update:modelValue` with the joined text and `select` with
 * `{ result: null, coordinates: null, address, manual: { street, postcode, city } }`.
 * `manual` opens those fields without waiting for a failure. Each field has
 * a visible label, and what was typed in the search carries over into them.
 * `unavailable` emits true when the search stops answering and false when
 * it answers again, so a form around it can change its own hints.
 *
 * ```vue
 * <CnAddressSearch v-model="caseObject.address" @select="onAddress" />
 * ```
 */
export default {
	name: 'CnAddressSearch',

	components: { CnNoticeWidget, CnSearchSelect, NcTextField },

	props: {
		/** The chosen address text. */
		modelValue: {
			type: String,
			default: null,
		},

		/** Base URL of the PDOK proxy; empty resolves it from `appCandidates`. */
		endpoint: {
			type: String,
			default: '',
		},

		/** App ids that serve `/api/pdok`, newest first; the first installed one wins. */
		appCandidates: {
			type: Array,
			default: () => ['integriq', 'openconnector'],
		},

		/** The field's label; defaults to "Search an address". */
		inputLabel: {
			type: String,
			default: '',
		},

		/** Draw the label above the field. */
		labelOutside: {
			type: Boolean,
			default: false,
		},

		/** Placeholder; defaults to "Street, postcode or place". */
		placeholder: {
			type: String,
			default: '',
		},

		/** Offer a clear button. */
		clearable: {
			type: Boolean,
			default: true,
		},

		/** Disable the field. */
		disabled: {
			type: Boolean,
			default: false,
		},

		/** The fewest characters a search needs. */
		minLength: {
			type: Number,
			default: 3,
		},

		/** The most results a free-text search returns. */
		rows: {
			type: Number,
			default: 10,
		},

		/** When the search is unavailable, offer fields to type the address in. */
		manualFallback: {
			type: Boolean,
			default: false,
		},

		/** Show the typed-address fields from the start. */
		manual: {
			type: Boolean,
			default: false,
		},

		/** Ask for the place as well as street and postcode. */
		manualCity: {
			type: Boolean,
			default: false,
		},

		/** Labels of the typed-address fields: `{ street?, postcode?, city? }`. */
		manualLabels: {
			type: Object,
			default: () => ({}),
		},

		/** The notice title when search is unavailable. Default "Address search is not available right now". */
		unavailableTitle: {
			type: String,
			default: '',
		},

		/** The notice text when search is unavailable. Default "Type the address yourself." */
		unavailableText: {
			type: String,
			default: '',
		},
	},

	emits: ['update:modelValue', 'select', 'unavailable'],

	data() {
		return {
			options: [],
			searching: false,
			unavailable: false,
			timer: null,
			searchSeq: 0,
			typed: { street: '', postcode: '', city: '' },
			/** The last search term, carried into the typed fields. */
			lastTerm: '',
			uid: ++instanceCount,
		}
	},

	computed: {
		/**
		 * Whether the typed-address fields show: asked for, or the search is
		 * unavailable and the fallback is on.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/address-search/spec.md#requirement-an-unavailable-address-search-falls-back-to-typed-fields
		 */
		manualShown() {
			return this.manual || (this.manualFallback && this.unavailable)
		},

		/**
		 * The typed-address fields with their labels.
		 *
		 * @return {Array<{key: string, label: string}>}
		 * @spec openspec/specs/address-search/spec.md#requirement-an-unavailable-address-search-falls-back-to-typed-fields
		 */
		manualFields() {
			const fields = [
				{ key: 'street', label: this.manualLabel('street', t('nextcloud-vue', 'Street and house number')) },
				{ key: 'postcode', label: this.manualLabel('postcode', t('nextcloud-vue', 'Postcode')) },
			]
			if (this.manualCity) {
				fields.push({ key: 'city', label: this.manualLabel('city', t('nextcloud-vue', 'Place')) })
			}
			return fields
		},

		/**
		 * @return {object} The stacked warning notice above the typed fields.
		 * @spec openspec/specs/address-search/spec.md#requirement-an-unavailable-address-search-falls-back-to-typed-fields
		 */
		unavailableNotice() {
			return {
				variant: 'warning',
				layout: 'stacked',
				title: this.unavailableTitle || t('nextcloud-vue', 'Address search is not available right now'),
				text: this.unavailableText || t('nextcloud-vue', 'Type the address yourself.'),
			}
		},

		/**
		 * The current value as an option, so the field shows it.
		 *
		 * @return {object|null}
		 */
		selectedOption() {
			return this.modelValue ? { id: CURRENT_ID, label: this.modelValue, icon: 'MapMarkerOutline' } : null
		},

		/**
		 * The suggestions, with the current value kept in the list.
		 *
		 * @return {Array<object>}
		 */
		shownOptions() {
			return this.selectedOption ? [this.selectedOption, ...this.options] : this.options
		},

		/**
		 * The proxy's base URL.
		 *
		 * @spec openspec/specs/address-search/spec.md#requirement-an-address-field-over-the-pdok-locatieserver
		 * @return {string}
		 */
		baseUrl() {
			if (this.endpoint) {
				return stripTrailingSlashes(this.endpoint)
			}
			const roots = (typeof window !== 'undefined' && window.OC && window.OC.appswebroots) || {}
			const app = this.appCandidates.find((id) => Object.hasOwn(roots, id)) || this.appCandidates[0] || 'integriq'
			return generateUrl(`/apps/${app}/api/pdok`)
		},
	},

	watch: {
		/**
		 * Fill the typed fields from the search term once they open, and say
		 * whether the search answers.
		 *
		 * @param {boolean} shown Whether the typed fields show.
		 */
		manualShown(shown) {
			const empty = !this.typed.street && !this.typed.postcode && !this.typed.city
			if (shown && empty && this.lastTerm) {
				const parts = manualPartsOf(this.lastTerm)
				this.typed = { ...this.typed, ...parts }
				this.setManual('street', parts.street)
			}
		},

		unavailable(value) {
			/** @event unavailable True when the address search stops answering, false when it answers again. */
			this.$emit('unavailable', value)
		},
	},

	beforeUnmount() {
		clearTimeout(this.timer)
	},

	methods: {
		t,

		/**
		 * @param {string} key `street`, `postcode` or `city`.
		 * @param {string} fallback The default label.
		 * @return {string} The label.
		 * @spec openspec/specs/address-search/spec.md#requirement-an-unavailable-address-search-falls-back-to-typed-fields
		 */
		manualLabel(key, fallback) {
			const label = this.manualLabels && this.manualLabels[key]
			return typeof label === 'string' && label !== '' ? label : fallback
		},

		/**
		 * @param {string} key `street`, `postcode` or `city`.
		 * @return {string} The id of that typed field's input.
		 */
		fieldId(key) {
			return `cn-address-search-${this.uid}-${key}`
		},

		/**
		 * Keep a typed part and emit the address it makes.
		 *
		 * @param {string} key `street`, `postcode` or `city`.
		 * @param {string} value The typed text.
		 * @spec openspec/specs/address-search/spec.md#requirement-an-unavailable-address-search-falls-back-to-typed-fields
		 */
		setManual(key, value) {
			this.typed = { ...this.typed, [key]: String(value ?? '') }
			const { street, postcode, city } = this.typed
			const address = [street.trim(), [postcode.trim(), city.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ')
			this.$emit('update:modelValue', address || null)
			this.$emit('select', { result: null, coordinates: null, address, manual: { ...this.typed } })
		},

		/**
		 * A document as a picker option.
		 *
		 * @param {object} doc The Locatieserver document.
		 * @param {number} index Its place in the list, for documents without an id.
		 * @return {object|null} The option, or null without a text.
		 */
		optionOf(doc, index) {
			const label = addressText(doc)
			if (!label) {
				return null
			}
			const kinds = {
				adres: t('nextcloud-vue', 'Address'),
				address: t('nextcloud-vue', 'Address'),
				weg: t('nextcloud-vue', 'Street'),
				woonplaats: t('nextcloud-vue', 'Place'),
				city: t('nextcloud-vue', 'Place'),
				postcode: t('nextcloud-vue', 'Postcode'),
			}
			const municipality = doc.gemeentenaam && !label.includes(doc.gemeentenaam) ? doc.gemeentenaam : ''
			return {
				id: documentId(doc) || `${CURRENT_ID}-${index}`,
				label,
				secondary: [kinds[doc.type] || '', municipality].filter(Boolean).join(' · '),
				icon: 'MapMarkerOutline',
				doc,
			}
		},

		/**
		 * Call the proxy; 404 or 503 marks search unavailable and yields `fallback`.
		 *
		 * @param {string} path The route under the base URL.
		 * @param {object} params The query parameters.
		 * @param {Array<object>} fallback What a degraded answer yields.
		 * @return {Promise<Array<object>>} The documents.
		 */
		async request(path, params, fallback) {
			try {
				const { data } = await axios.get(prefixUrl(`${this.baseUrl}/${path}`), { params })
				this.unavailable = false
				return Array.isArray(data?.docs) ? data.docs : fallback
			} catch (error) {
				const status = error?.response?.status
				if (status === 404 || status === 503) {
					this.unavailable = true
				}
				return fallback
			}
		},

		/**
		 * Search after typing rests.
		 *
		 * @param {string} query The typed text.
		 */
		onSearch(query) {
			clearTimeout(this.timer)
			const term = String(query || '').trim()
			if (term !== '') {
				this.lastTerm = term
			}
			if (term.length < this.minLength) {
				this.options = []
				return
			}
			this.timer = setTimeout(() => this.search(term), SEARCH_DELAY)
		},

		/**
		 * Suggest addresses for the term; without suggestions, search free text.
		 *
		 * @spec openspec/specs/address-search/spec.md#requirement-an-address-field-over-the-pdok-locatieserver
		 * @param {string} term The search term.
		 * @return {Promise<void>}
		 */
		async search(term) {
			const seq = ++this.searchSeq
			this.lastTerm = term
			this.searching = true
			let docs = await this.request('suggest', { q: term }, [])
			if (!docs.length && !this.unavailable && seq === this.searchSeq) {
				docs = await this.request('free', { q: term, rows: this.rows }, [])
			}
			if (seq !== this.searchSeq) {
				return
			}
			this.options = docs.map((doc, index) => this.optionOf(doc, index)).filter(Boolean)
			this.searching = false
		},

		/**
		 * Take the picked suggestion: look up the full document, then emit it.
		 *
		 * @spec openspec/specs/address-search/spec.md#requirement-an-address-field-over-the-pdok-locatieserver
		 * @param {string|null} id The picked option's id.
		 * @return {Promise<void>}
		 */
		async onPick(id) {
			if (id === CURRENT_ID) {
				return
			}
			const option = id === null ? null : this.options.find((o) => String(o.id) === String(id))
			if (!option) {
				/** @event update:modelValue The chosen address text, or null when cleared. */
				this.$emit('update:modelValue', null)
				/** @event select `{ result, coordinates, address }` for the chosen address, or null when cleared. */
				this.$emit('select', null)
				return
			}
			let result = option.doc
			const lookupId = documentId(option.doc)
			if (lookupId) {
				const [full] = await this.request(`lookup/${encodeURIComponent(lookupId)}`, {}, [])
				result = full || option.doc
			}
			const address = addressText(result) || option.label
			this.options = []
			this.$emit('update:modelValue', address)
			this.$emit('select', { result, coordinates: addressCoordinates(result), address })
		},
	},
}
</script>

<style scoped>
.cn-address-search {
	width: 100%;
}

.cn-address-search__manual {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 120px;
	gap: 12px;
	margin-top: 12px;
}

.cn-address-search__field {
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
}

.cn-address-search__label {
	font-size: var(--font-size-small, 14px);
	font-weight: 600;
	line-height: 1.2;
}

.cn-address-search__city {
	grid-column: 1 / -1;
}

.cn-address-search__note {
	margin: 4px 0 0;
	color: var(--color-text-maxcontrast);
	font-size: var(--font-size-small, 13px);
}
</style>
