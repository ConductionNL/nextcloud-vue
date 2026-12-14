<!--
  CnEditPagesModal — edit the app's pages (ADR-041 / ADR-004).

  Mutates the working manifest copy ONLY: add, remove, reorder, relabel,
  re-type, re-parent and re-route the manifest's `pages[]`. Renders the pages as
  a compact TREE (CnPageTreeNode) — each page is a one-line row with an edit cog
  that reveals its Title / Type / Parent / Route, plus reorder, delete and
  add-sub-page — mirroring the menu editor. The hierarchy comes from each page's
  `parent` (a parent page's id), so an index and its detail nest together and
  the detail's route builds up from the index's. Isolated NcDialog file per
  ADR-004.
-->
<template>
	<CnDialog size="normal" :name="t('nextcloud-vue', 'Edit pages')" @closing="$emit('close')">
		<NcEmptyContent
			v-if="!pages.length"
			:name="t('nextcloud-vue', 'No pages yet')"
			:description="t('nextcloud-vue', 'Add a page to get started.')" />

		<CnPageTreeNode v-else
			:list="pages"
			:menu="working && Array.isArray(working.menu) ? working.menu : null"
			:maxDepth="1" />

		<template #actions>
			<!-- Shell footer order (REQ-DG-025): the add action is tertiary, at the start. -->
			<div class="cn-dialog__tertiary">
				<NcButton variant="secondary" @click="add">
					<template #icon>
						<Plus :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Add page') }}
				</NcButton>
			</div>
			<NcButton variant="primary" :disabled="saving" @click="onDone">
				<template #icon>
					<NcLoadingIcon v-if="saving" :size="20" :name="t('nextcloud-vue', 'Loading …')" />
					<ContentSaveOutline v-else :size="20" />
				</template>
				{{ saving ? t('nextcloud-vue', 'Saving…') : t('nextcloud-vue', 'Done') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcEmptyContent, NcLoadingIcon } from '@nextcloud/vue'
import ContentSaveOutline from 'vue-material-design-icons/ContentSaveOutline.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnPageTreeNode from '../components/CnPageTreeNode/CnPageTreeNode.vue'
import manifestModalDoneMixin from '../mixins/manifestModalDoneMixin.js'

export default {
	name: 'CnEditPagesModal',

	components: { CnDialog, NcButton, NcEmptyContent, NcLoadingIcon, Plus, ContentSaveOutline, CnPageTreeNode },

	mixins: [manifestModalDoneMixin],

	inject: {
		/** Re-fetch the pages editor's registers/schemas; null when the host has no loader. */
		cnRefreshDataSources: { default: null },
	},

	props: {
		/**
		 * The working manifest copy whose `pages[]` is edited in place. Never the
		 * base — the editor holds the base separately.
		 *
		 * @type {object|null}
		 */
		working: {
			type: Object,
			default: null,
		},
	},

	emits: ['close'],

	computed: {
		/**
		 * The working manifest's pages array (always an array). Reading it
		 * changes nothing: the `working` watcher gives the working copy its
		 * array first (nextcloud-vue#597).
		 *
		 * @return {Array<object>} The pages.
		 */
		pages() {
			return this.working && Array.isArray(this.working.pages) ? this.working.pages : []
		},
	},

	watch: {
		/**
		 * Give the working copy a `pages` array before the editor reads it, so
		 * the tree edits one list in place. The working manifest is ours to
		 * mutate by design, never the base; this used to happen inside the
		 * `pages` computed, a side effect in a getter (nextcloud-vue#597).
		 */
		working: {
			immediate: true,
			handler() {
				if (this.working && !Array.isArray(this.working.pages)) {
					// eslint-disable-next-line vue/no-mutating-props
					this.working.pages = []
				}
			},
		},
	},

	// The modal is `v-if`-mounted, so mount == open: refreshing here picks up
	// any register/schema created since the app booted, with no page reload.
	mounted() {
		if (typeof this.cnRefreshDataSources === 'function') {
			this.cnRefreshDataSources()
		}
	},

	methods: {
		t,
		/** Append a new blank top-level page with a unique stable id. */
		add() {
			let n = this.pages.length + 1
			const ids = new Set(this.pages.map((p) => p && p.id))
			while (ids.has(`page-${n}`)) {
				n++
			}
			const id = `page-${n}`
			this.pages.push({ id, route: `/${id}`, type: 'custom', title: '', config: {} })
		},
	},
}
</script>

<!-- No style block: NcDialog owns the padding, the title (via `name`) and the
     actions row, so the wrapper, heading and footer rules the NcModal markup
     needed are all gone. An empty `<style scoped>` would still bake a
     data-v-* scope id into the built JS with no matching CSS rule, which
     the check:css-entry gate rejects. -->
