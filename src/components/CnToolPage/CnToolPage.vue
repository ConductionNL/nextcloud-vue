<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-tool-page"
		:class="{ 'cn-tool-page--bleed': bleed }"
		data-testid="cn-tool-page">
		<CnPageHeader
			:title="resolvedTitle"
			:description="resolvedDescription"
			:icon="icon"
			:breadcrumb="breadcrumb" />

		<div v-if="resolvedActions.length > 0" class="cn-tool-page__actions" data-testid="cn-tool-page-actions">
			<NcButton
				v-for="action in resolvedActions"
				:key="action.id"
				:variant="action.primary ? 'primary' : 'secondary'"
				:data-testid="`cn-tool-page-action-${action.id}`"
				@click="onAction(action.id)">
				{{ action.label }}
			</NcButton>
		</div>

		<div class="cn-tool-page__body" data-testid="cn-tool-page-body">
			<component
				:is="toolComponent"
				v-if="toolComponent"
				v-bind="componentProps"
				:routeParams="routeParams"
				@dirty="onDirty" />
			<p v-else
				class="cn-tool-page__missing"
				role="status"
				data-testid="cn-tool-page-missing">
				{{ missingLabel }}
			</p>
		</div>

		<NcDialog
			v-if="confirmOpen"
			:name="leaveTitle"
			size="small"
			data-testid="cn-tool-page-leave-dialog"
			@closing="answer(false)">
			<p>{{ leaveMessage }}</p>
			<template #actions>
				<NcButton data-testid="cn-tool-page-leave-stay" @click="answer(false)">
					{{ stayLabel }}
				</NcButton>
				<NcButton variant="error" data-testid="cn-tool-page-leave-confirm" @click="answer(true)">
					{{ leaveLabel }}
				</NcButton>
			</template>
		</NcDialog>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcDialog } from '@nextcloud/vue'
import CnPageHeader from '../CnPageHeader/CnPageHeader.vue'

/**
 * CnToolPage — a page without a record: the shared header, breadcrumb and
 * header actions drawn above one registered component (a `type: "tool"`
 * manifest page).
 *
 * The component fills the content area. With `bleed` it may use all of it
 * (lesson player, assessment runner, canvas) while the app navigation
 * stays. When the component emits `dirty` the page asks before the user
 * leaves, through the shared confirm dialog, and provides the same check
 * to its descendants as `cnLeaveGuard`.
 *
 * Declared as a manifest page of `type: "tool"`; see the component docs page.
 */
export default {
	name: 'CnToolPage',

	components: { CnPageHeader, NcButton, NcDialog },

	inject: {
		cnCustomComponents: { default: () => ({}) },
		cnTranslate: { default: () => (key) => key },
	},

	provide() {
		return { cnLeaveGuard: (context) => this.askLeave(context) }
	},

	props: {
		/** Page title, run through the host translate function. */
		title: { type: String, default: '' },
		/** Line under the title. */
		description: { type: String, default: '' },
		/** MDI icon name drawn by the header. */
		icon: { type: String, default: '' },
		/**
		 * Breadcrumb crumbs: one crumb or a list of `{ label, route?, href? }`.
		 *
		 * @type {object|Array<object>|null}
		 */
		breadcrumb: { type: [Object, Array], default: null },
		/**
		 * Registered component to mount: its name in the custom-component
		 * registry, or the component itself.
		 *
		 * @type {string|object}
		 */
		component: { type: [String, Object], default: '' },
		/** Props passed on to the component. */
		componentProps: { type: Object, default: () => ({}) },
		/** Header actions: `{ id, label, primary? }`. Each click emits `action`. */
		headerActions: { type: Array, default: () => [] },
		/** Let the component use the full content area. */
		bleed: { type: Boolean, default: false },
		/** Route params, forwarded to the component. */
		routeParams: { type: Object, default: () => ({}) },
	},

	emits: ['action'],

	data() {
		return { dirty: false, confirmOpen: false, pending: null }
	},

	computed: {
		resolvedTitle() { return this.cnTranslate(this.title) },
		resolvedDescription() { return this.description ? this.cnTranslate(this.description) : '' },
		resolvedActions() {
			return this.headerActions.map((action) => ({ ...action, label: this.cnTranslate(action.label) }))
		},

		toolComponent() {
			if (typeof this.component === 'string') {
				return this.component ? (this.cnCustomComponents[this.component] || null) : null
			}
			return this.component || null
		},

		missingLabel() { return t('nextcloud-vue', 'This page has no component to show.') },
		leaveTitle() { return t('nextcloud-vue', 'Unsaved changes') },
		leaveMessage() { return t('nextcloud-vue', 'You have unsaved changes. Leave without saving them?') },
		stayLabel() { return t('nextcloud-vue', 'Stay') },
		leaveLabel() { return t('nextcloud-vue', 'Leave') },
	},

	mounted() {
		// The page is mounted inside the router view, not as the route's own
		// component, so `beforeRouteLeave` never fires: guard the router itself.
		if (this.$router && typeof this.$router.beforeEach === 'function') {
			this.removeRouteGuard = this.$router.beforeEach((to, from, next) => {
				if (!this.dirty) {
					next()
					return
				}
				this.askLeave({ to }).then((mayLeave) => next(mayLeave ? undefined : false))
			})
		}
	},

	beforeUnmount() {
		if (typeof this.removeRouteGuard === 'function') {
			this.removeRouteGuard()
		}
	},

	methods: {
		/**
		 * Report a clicked header action.
		 *
		 * @param {string} id The action id.
		 * @return {void}
		 */
		onAction(id) {
			/**
			 * @event action Emitted when a header action is clicked.
			 * @type {string}
			 */
			this.$emit('action', id)
		},

		/**
		 * Track the component's unsaved state.
		 *
		 * @param {boolean} value Whether the component has unsaved changes.
		 * @return {void}
		 */
		onDirty(value) {
			this.dirty = value !== false
		},

		/**
		 * Ask whether the user may leave. Resolves true at once when nothing is
		 * unsaved, otherwise after the user answers the confirm dialog.
		 *
		 * @return {Promise<boolean>} True when leaving is allowed.
		 */
		askLeave() {
			if (!this.dirty) {
				return Promise.resolve(true)
			}
			if (this.pending) {
				return this.pending.promise
			}
			let settle
			const promise = new Promise((resolve) => {
				settle = resolve
			})
			this.pending = { promise, settle }
			this.confirmOpen = true
			return promise
		},

		/**
		 * Close the dialog with the user's answer.
		 *
		 * @param {boolean} mayLeave True to leave and drop the unsaved changes.
		 * @return {void}
		 */
		answer(mayLeave) {
			const pending = this.pending
			this.pending = null
			this.confirmOpen = false
			if (mayLeave) {
				this.dirty = false
			}
			if (pending) {
				pending.settle(mayLeave)
			}
		},
	},
}
</script>

<style scoped>
.cn-tool-page {
	display: flex;
	flex-direction: column;
	min-height: 100%;
	padding: 0 var(--default-grid-baseline, 4px);
}

.cn-tool-page--bleed {
	padding: 0;
}

.cn-tool-page__actions {
	display: flex;
	flex-wrap: wrap;
	gap: calc(var(--default-grid-baseline, 4px) * 2);
	justify-content: flex-end;
}

.cn-tool-page__body {
	flex: 1 1 auto;
	min-height: 0;
}

.cn-tool-page--bleed .cn-tool-page__body {
	display: flex;
	flex-direction: column;
}
</style>
