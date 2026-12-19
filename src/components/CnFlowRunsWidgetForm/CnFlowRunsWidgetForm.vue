<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-flow-runs-form">
		<!-- No data source to configure: the runs come from OpenRegister's one
		     flow engine, scoped server-side to the viewer's organisation. The
		     only choices here are how much to show and how often to look. -->
		<p class="cn-flow-runs-form__note">
			{{ t('nextcloud-vue', 'Shows the flow runs that are currently queued, running or waiting, for the viewer’s organisation.') }}
		</p>

		<div class="cn-flow-runs-form__row2">
			<NcTextField
				type="number"
				:modelValue="String(limit)"
				:label="t('nextcloud-vue', 'Rows to show')"
				@update:value="updateField('limit', Number($event))" />
			<NcTextField
				type="number"
				:modelValue="String(pollSeconds)"
				:label="t('nextcloud-vue', 'Refresh every (seconds, 0 = off)')"
				@update:value="updateField('pollSeconds', Number($event))" />
		</div>

		<!-- Chosen from the app's pages that open one item, not typed as a
		     route name; left out where there are none (#3243). -->
		<template v-if="pageOptions.length > 0">
			<NcSelect
				:modelValue="rowRoute || null"
				:options="pageOptions"
				:inputLabel="t('nextcloud-vue', 'Page a flow opens (optional)')"
				:reduce="(option) => option.value"
				label="label"
				data-testid="cn-flow-runs-form-row-route"
				@update:modelValue="updateField('rowRoute', $event || '')" />

			<NcSelect
				:modelValue="runRoute || null"
				:options="pageOptions"
				:inputLabel="t('nextcloud-vue', 'Page a run opens (optional)')"
				:reduce="(option) => option.value"
				label="label"
				data-testid="cn-flow-runs-form-run-route"
				@update:modelValue="updateField('runRoute', $event || '')" />
			<p class="cn-flow-runs-form__hint">
				{{ t('nextcloud-vue', 'That page gets the run it was opened for.') }}
			</p>
		</template>

		<!-- Scoping the widget to ONE object: on a detail page the token
		     @objectId binds the current record. A switch, not a typed uuid
		     (#3243); a subject a manifest set stays until it is switched off. -->
		<NcCheckboxRadioSwitch
			:modelValue="subject !== ''"
			type="switch"
			data-testid="cn-flow-runs-form-this-record"
			@update:modelValue="updateField('subject', $event ? '@objectId' : '')">
			{{ t('nextcloud-vue', 'Only the flows of the record this page shows') }}
		</NcCheckboxRadioSwitch>

		<NcTextField
			:modelValue="emptyText"
			:label="t('nextcloud-vue', 'Text when nothing is running')"
			:placeholder="t('nextcloud-vue', 'No flows are running')"
			@update:value="updateField('emptyText', $event)" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcSelect, NcTextField } from '@nextcloud/vue'
import { isCatchAll, routeParamNames } from '../../utils/routeParams.js'

const DEFAULT_CONTENT = Object.freeze({
	limit: 6,
	pollSeconds: 15,
	rowRoute: '',
	runRoute: '',
	subject: '',
	emptyText: '',
})

/**
 * CnFlowRunsWidgetForm — the config sub-form for a `flow-runs` widget.
 *
 * Deliberately small: the widget has no register / schema / filter to pick,
 * because "which flow runs" is not a choice — it is every live run the viewer's
 * organisation owns, resolved server-side. What IS a choice is how many rows
 * the cell can hold, how often to refetch, where a row click goes, an optional
 * subject object to scope to (a uuid, or `@objectId` on a detail page), and
 * what to say when nothing is running. Emits `update:content` on every change;
 * used by `CnAddWidgetModal` and the cog editor.
 *
 * @spec openspec/changes/cn-flow-runs-widget/specs/cn-flow-runs-widget/spec.md
 * @spec openspec/specs/cn-flow-runs-widget-subject/spec.md
 */
export default {
	name: 'CnFlowRunsWidgetForm',

	components: { NcCheckboxRadioSwitch, NcSelect, NcTextField },

	inject: {
		cnManifest: { default: null },
		cnTranslate: { default: null },
	},

	props: {
		/**
		 * The placement being edited (pre-fills from `editingWidget.content`), or null.
		 *
		 * @type {{content: object}|null}
		 */
		editingWidget: { type: Object, default: null },
		/**
		 * Initial content values when not editing (registry defaults).
		 *
		 * @type {object}
		 */
		value: { type: Object, default: () => ({ ...DEFAULT_CONTENT }) },
	},

	emits: [
		/**
		 * Emitted with the assembled content blob on every field change.
		 *
		 * @event update:content
		 * @type {object}
		 */
		'update:content',
	],

	data() {
		const initial = this.editingWidget?.content || this.value || {}
		return {
			limit: Number.isFinite(initial.limit) ? initial.limit : 6,
			pollSeconds: Number.isFinite(initial.pollSeconds) ? initial.pollSeconds : 15,
			rowRoute: initial.rowRoute ?? '',
			runRoute: initial.runRoute ?? '',
			subject: initial.subject ?? '',
			emptyText: initial.emptyText ?? '',
		}
	},

	computed: {
		/** The assembled content blob from the current field values. */
		assembledContent() {
			return {
				limit: this.limit,
				pollSeconds: this.pollSeconds,
				rowRoute: this.rowRoute,
				runRoute: this.runRoute,
				subject: this.subject,
				emptyText: this.emptyText,
			}
		},

		/**
		 * The pages a row or run can open: the router's named routes that take
		 * exactly one param, by the title the manifest gives them. A route that
		 * needs more params cannot be opened from a dashboard row. An alias (which
		 * vue-router 4 lists under the original's name) and a catch-all are no page
		 * of their own. A page already chosen stays in the list even when the router
		 * no longer knows it.
		 *
		 * @return {Array<{value: string, label: string}>}
		 * @spec openspec/specs/cn-flow-runs-widget-subject/spec.md#requirement-the-page-fields-offer-each-page-once
		 */
		pageOptions() {
			const router = this.$router
			const routes = router && typeof router.getRoutes === 'function' ? router.getRoutes() || [] : []
			const pages = Array.isArray(this.cnManifest?.pages) ? this.cnManifest.pages : []
			const translate = typeof this.cnTranslate === 'function' ? this.cnTranslate : (text) => text
			const options = []
			for (const route of routes) {
				if (!route || typeof route.name !== 'string' || route.name === '' || route.aliasOf || routeParamNames(route.path).length !== 1) {
					continue
				}
				if (isCatchAll(route)) {
					continue
				}
				if (options.some((option) => option.value === route.name)) {
					continue
				}
				const page = pages.find((p) => p && p.id === route.name)
				options.push({ value: route.name, label: page && page.title ? translate(page.title) : route.name })
			}
			for (const chosen of [this.rowRoute, this.runRoute]) {
				if (chosen && !options.some((option) => option.value === chosen)) {
					options.push({ value: chosen, label: chosen })
				}
			}
			return options
		},
	},

	methods: {
		t,

		/**
		 * Set one field and re-emit the whole content blob.
		 *
		 * @param {string} key   The field name.
		 * @param {unknown}      value The new value.
		 * @return {void}
		 */
		updateField(key, value) {
			this[key] = value
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Whether the current values are a usable placement.
		 *
		 * Always true — every field has a working default, so this widget can
		 * never be added in a broken state.
		 *
		 * @return {boolean} True.
		 */
		validate() {
			return true
		},
	},
}
</script>

<style scoped>
.cn-flow-runs-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-flow-runs-form__note,
.cn-flow-runs-form__hint {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-flow-runs-form__row2 {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 12px;
}
</style>
