<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<NcSelect
		:inputId="inputId"
		:inputLabel="labelOutside ? undefined : label"
		:labelOutside="labelOutside"
		:options="options"
		:modelValue="selected"
		:multiple="multiple"
		:clearable="clearable"
		:disabled="disabled"
		:loading="loading"
		:filterable="false"
		data-testid="cn-directory-picker"
		@search="onSearch"
		@update:modelValue="onSelect" />
</template>

<script>
import { NcSelect } from '@nextcloud/vue'
import { searchNextcloudGroups, searchNextcloudUsers } from '../../utils/userAutocomplete.js'

/**
 * CnDirectoryPicker (internal) - a searchable picker for Nextcloud users or
 * groups, used by a form page field of `type: "user"` or `type: "group"`.
 * It searches as the person types and sends the picked ids, never the names.
 *
 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
 */
export default {
	name: 'CnDirectoryPicker',

	components: { NcSelect },

	props: {
		/** What to pick: `user` or `group`. */
		kind: { type: String, default: 'user', validator: (v) => ['user', 'group'].includes(v) },
		/** The picked id (single) or ids (multiple). */
		modelValue: { type: [String, Array], default: null },
		/** Let more than one be picked; the value is then an array of ids. */
		multiple: { type: Boolean, default: false },
		/** Label of the picker. */
		label: { type: String, default: '' },
		/** Draw the label outside the control (the form draws it above). */
		labelOutside: { type: Boolean, default: false },
		/** Id of the combobox input. */
		inputId: { type: String, default: undefined },
		/** Whether the pick can be cleared. */
		clearable: { type: Boolean, default: true },
		/** Disable the picker. */
		disabled: { type: Boolean, default: false },
		/** Wait before searching, in milliseconds. */
		debounce: { type: Number, default: 250 },
	},

	emits: ['update:modelValue'],

	data() {
		return {
			found: [],
			known: {},
			loading: false,
			timer: null,
			// Counts searches, so an answer to an older query never overwrites a newer one.
			searchRun: 0,
		}
	},

	computed: {
		/**
		 * The options: what the last search found, plus the ones already picked.
		 *
		 * @return {Array<{id: string, label: string}>} The options.
		 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
		 */
		options() {
			const byId = new Map(this.found.map((o) => [o.id, o]))
			for (const id of this.ids) {
				if (!byId.has(id)) {
					byId.set(id, this.known[id] || { id, label: id })
				}
			}
			return [...byId.values()]
		},

		/**
		 * The picked ids as a list.
		 *
		 * @return {string[]} The ids.
		 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
		 */
		ids() {
			const raw = Array.isArray(this.modelValue) ? this.modelValue : [this.modelValue]
			return raw.filter((v) => v !== null && v !== undefined && v !== '').map(String)
		},

		/**
		 * The picked options in the shape NcSelect wants.
		 *
		 * @return {object|object[]|null} One option, a list, or null.
		 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
		 */
		selected() {
			const picked = this.ids.map((id) => this.known[id] || { id, label: id })
			return this.multiple ? picked : (picked[0] ?? null)
		},
	},

	mounted() {
		this.search('')
	},

	beforeUnmount() {
		clearTimeout(this.timer)
	},

	methods: {
		/**
		 * Search again after a short wait.
		 *
		 * @param {string} query What the person typed.
		 * @return {void}
		 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
		 */
		onSearch(query) {
			clearTimeout(this.timer)
			this.timer = setTimeout(() => this.search(query), this.debounce)
		},

		/**
		 * Load the options for a query.
		 *
		 * @param {string} query The search text.
		 * @return {Promise<void>}
		 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
		 */
		async search(query) {
			const searchRun = ++this.searchRun
			this.loading = true
			try {
				const run = this.kind === 'group' ? searchNextcloudGroups : searchNextcloudUsers
				const found = await run(query || '')
				if (searchRun !== this.searchRun) {
					return
				}
				this.found = Array.isArray(found) ? found : []
				for (const option of this.found) {
					this.known = { ...this.known, [option.id]: option }
				}
			} catch {
				// A failed search offers no options instead of rejecting unhandled.
				if (searchRun === this.searchRun) {
					this.found = []
				}
			} finally {
				if (searchRun === this.searchRun) {
					this.loading = false
				}
			}
		},

		/**
		 * Send the picked ids up.
		 *
		 * @param {object|object[]|null} next The option(s) picked.
		 * @return {void}
		 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
		 */
		onSelect(next) {
			if (this.multiple) {
				/**
				 * @event update:modelValue The picked ids (a list when `multiple`, else one id or null).
				 * @type {string|string[]|null}
				 */
				this.$emit('update:modelValue', (next || []).map((o) => o.id))
				return
			}
			this.$emit('update:modelValue', next ? next.id : null)
		},
	},
}
</script>
