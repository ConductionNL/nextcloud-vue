<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- The question before a page's draft goes live (portaliq
	     page-public-on-purpose, shared by every widget builder). -->
	<CnDialog
		v-if="open"
		class="cn-publish-page-dialog"
		:name="t('nextcloud-vue', 'Publish this page?')"
		:kicker="pageName"
		width="confirm"
		defaultWidth="confirm"
		size="small"
		data-testid="cn-publish-page-dialog"
		@closing="choose(false)">
		<p class="cn-dialog__sentence" data-testid="cn-publish-page-lead">
			{{ lead }}
		</p>
		<p v-if="address" class="cn-publish-page-dialog__address">
			{{ t('nextcloud-vue', 'Its address:') }}
			<a
				:href="address"
				target="_blank"
				rel="noopener"
				data-testid="cn-publish-page-address">{{ address }}</a>
		</p>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-publish-page-cancel" @click="choose(false)">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton variant="primary" data-testid="cn-publish-page-confirm" @click="choose(true)">
				{{ t('nextcloud-vue', 'Publish') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnPublishPageDialog — the question before a page's draft goes live, in
 * every Conduction widget builder (hydra change shared-page-editor-kit,
 * shared dialogs). A public page says that anyone can read it without
 * signing in, and where; an internal page says who sees the new version.
 * It emits `close` with `true` to publish and `false` to leave the page as
 * it is.
 *
 * ```vue
 * <CnPublishPageDialog :open="asking" public :address="pageUrl" @close="onPublishAnswer" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): shared dialogs
 */
export default {
	name: 'CnPublishPageDialog',

	components: { CnDialog, NcButton },

	props: {
		/** Whether the question is shown. */
		open: { type: Boolean, default: false },
		/** The page, shown above the title. */
		pageName: { type: String, default: '' },
		/** Whether the published page is readable without signing in. */
		public: { type: Boolean, default: false },
		/** The address the page is served at; shown as a link when set. */
		address: { type: String, default: '' },
	},

	emits: ['close'],

	computed: {
		lead() {
			return this.public
				? t('nextcloud-vue', 'Anyone can read this page, without signing in.')
				: t('nextcloud-vue', 'Everyone who can open this page sees the new version.')
		},
	},

	methods: {
		t,
		choose(publish) {
			/**
			 * @event close The answer: `true` publishes, `false` leaves the page as it is.
			 * @type {boolean}
			 */
			this.$emit('close', publish)
		},
	},
}
</script>

<style scoped>
.cn-publish-page-dialog__address {
	margin-block-start: var(--default-grid-baseline, 4px);
	overflow-wrap: anywhere;
}
</style>
