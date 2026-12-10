<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- Board LpRemoveWidget: which widget leaves which page, that it is a
	     change in the draft and how to get it back; Cancel and Remove
	     (primary, red). A tile and a container get their own sentence. -->
	<CnDialog
		v-if="open"
		class="cn-remove-widget-dialog"
		:name="dialogTitle"
		:kicker="pageName"
		width="confirm"
		defaultWidth="confirm"
		size="small"
		variant="danger"
		data-testid="cn-remove-widget-dialog"
		@closing="$emit('close')">
		<p class="cn-dialog__sentence" data-testid="cn-remove-widget-what">
			<span
				v-for="(part, index) in whatParts"
				:key="index"
				:class="{ 'cn-remove-widget-dialog__name': part.name }">{{ part.text }}</span>
		</p>
		<ul
			v-if="kind === 'container' && children.length > 0"
			class="cn-remove-widget-dialog__children"
			data-testid="cn-remove-widget-children">
			<li v-for="(child, index) in children" :key="index">
				{{ child }}
			</li>
		</ul>
		<p class="cn-remove-widget-dialog__draft" data-testid="cn-remove-widget-draft">
			{{ draftSentence }}
		</p>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-remove-widget-cancel" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton variant="error" data-testid="cn-remove-widget-confirm" @click="onConfirm">
				<template #icon>
					<DeleteOutline :size="20" />
				</template>
				{{ confirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { n, translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import DeleteOutline from 'vue-material-design-icons/DeleteOutline.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnRemoveWidgetDialog — the one "Remove widget?" question of every
 * Conduction widget builder (hydra change shared-page-editor-kit, board
 * LpRemoveWidget). It names the widget and the page, says that the removal is
 * a change in the draft and how to get it back, and for a container how many
 * widgets go with it.
 *
 * The dialog does no work: it emits `confirm`, the editor removes the
 * placement from its draft.
 *
 * ```vue
 * <CnRemoveWidgetDialog
 *   :open="removing !== null"
 *   :widget-name="removing.title"
 *   :page-name="dashboard.name"
 *   :kind="removing.type === 'container' ? 'container' : 'widget'"
 *   :child-count="removing.children.length"
 *   @confirm="removePlacement(removing.id)"
 *   @close="removing = null" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): shared dialogs
 */
export default {
	name: 'CnRemoveWidgetDialog',

	components: { CnDialog, DeleteOutline, NcButton },

	props: {
		/** Whether the question is shown. */
		open: { type: Boolean, default: false },
		/** The widget's shown name, such as its title. */
		widgetName: { type: String, default: '' },
		/** The page it leaves, such as the dashboard's name. */
		pageName: { type: String, default: '' },
		/** What is removed: `widget`, `tile` or `container`. */
		kind: {
			type: String,
			default: 'widget',
			validator: (value) => ['widget', 'tile', 'container'].includes(value),
		},

		/** For a container: how many widgets it holds; they go with it. `children` counts when longer. */
		childCount: { type: Number, default: 0 },
		/**
		 * For a container: the names of what it holds, listed under the question.
		 *
		 * @type {string[]}
		 */
		children: { type: Array, default: () => [] },
		/** For a container: what it holds, `widget` or `tile`, for the wording. */
		childKind: {
			type: String,
			default: 'widget',
			validator: (value) => ['widget', 'tile'].includes(value),
		},

		/** Whether the page has a draft that Cancel in the edit bar can undo. Off: the removal is saved at once. */
		draft: { type: Boolean, default: true },
		/** Where a saved version can be brought back, such as "Dashboard settings, tab Versions". Empty: not said. */
		restoreHint: { type: String, default: '' },
	},

	emits: ['confirm', 'close'],

	computed: {
		dialogTitle() {
			if (this.kind === 'tile') {
				return t('nextcloud-vue', 'Remove tile?')
			}
			if (this.kind === 'container') {
				return t('nextcloud-vue', 'Remove container?')
			}
			return t('nextcloud-vue', 'Remove widget?')
		},

		shownName() {
			return this.widgetName || t('nextcloud-vue', 'this widget')
		},

		count() {
			return Math.max(Number(this.childCount) || 0, this.children.length)
		},

		whatSentence() {
			const vars = { name: this.shownName, page: this.pageName, count: this.count }
			if (this.kind === 'container') {
				if (this.count === 0) {
					return t('nextcloud-vue', 'The container {name} is empty.', vars)
				}
				return this.childKind === 'tile'
					? n('nextcloud-vue', 'The container {name} holds {count} tile. It goes with it.', 'The container {name} holds {count} tiles. They go with it.', this.count, vars)
					: n('nextcloud-vue', 'The container {name} holds {count} widget. It goes with it.', 'The container {name} holds {count} widgets. They go with it.', this.count, vars)
			}
			if (this.kind === 'tile') {
				return this.pageName
					? t('nextcloud-vue', 'The tile {name} leaves {page}. The app itself stays reachable from the app menu.', vars)
					: t('nextcloud-vue', 'The tile {name} leaves this page. The app itself stays reachable from the app menu.', vars)
			}
			return this.pageName
				? t('nextcloud-vue', 'The widget {name} leaves {page}, with its own settings.', vars)
				: t('nextcloud-vue', 'The widget {name} leaves this page, with its own settings.', vars)
		},

		/**
		 * The what-sentence in parts, the widget's name marked so it shows in
		 * bold (board LpRemoveWidget). The text is the same as `whatSentence`.
		 *
		 * @return {Array<{text: string, name: boolean}>}
		 */
		whatParts() {
			const sentence = this.whatSentence
			const name = String(this.shownName ?? '')
			const at = name === '' ? -1 : sentence.indexOf(name)
			if (at < 0) {
				return [{ text: sentence, name: false }]
			}
			return [
				{ text: sentence.slice(0, at), name: false },
				{ text: name, name: true },
				{ text: sentence.slice(at + name.length), name: false },
			].filter((part) => part.text !== '')
		},

		draftSentence() {
			if (this.kind === 'container' && this.count > 0) {
				return t('nextcloud-vue', 'Want to keep them? Drag them out of the container first.')
			}
			if (!this.draft) {
				return t('nextcloud-vue', 'This is saved at once.')
			}
			if (this.restoreHint) {
				return t('nextcloud-vue', 'This is a change in your draft. Until you save, Cancel in the edit bar brings it back; after that, use {where}.', { where: this.restoreHint })
			}
			return t('nextcloud-vue', 'This is a change in your draft. Until you save, Cancel in the edit bar brings it back.')
		},

		confirmLabel() {
			if (this.kind === 'container' && this.count > 0) {
				return this.childKind === 'tile'
					? n('nextcloud-vue', 'Remove with {count} tile', 'Remove with {count} tiles', this.count, { count: this.count })
					: n('nextcloud-vue', 'Remove with {count} widget', 'Remove with {count} widgets', this.count, { count: this.count })
			}
			return t('nextcloud-vue', 'Remove')
		},
	},

	methods: {
		t,
		onConfirm() {
			/**
			 * @event confirm The user chose Remove.
			 */
			this.$emit('confirm')
		},
	},
}
</script>

<style scoped>
.cn-remove-widget-dialog__name {
	font-weight: 600;
}

.cn-remove-widget-dialog__children {
	margin: 8px 0;
	padding-inline-start: 20px;
	list-style: disc;
}

.cn-remove-widget-dialog__draft {
	margin-top: 8px;
	color: var(--color-text-maxcontrast);
}
</style>
