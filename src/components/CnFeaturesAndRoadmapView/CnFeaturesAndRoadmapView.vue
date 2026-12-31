<template>
	<div class="cn-features-and-roadmap-view" :class="{ 'cn-features-and-roadmap-view--board': isBoardLook && !disabled }">
		<div v-if="disabled" class="cn-features-and-roadmap-view__disabled">
			<NcEmptyContent :name="disabledTitle" :description="disabledDescription">
				<template #icon>
					<LockOutline :size="48" />
				</template>
			</NcEmptyContent>
		</div>
		<CnFeaturesBoard
			v-else-if="isBoardLook"
			:features="features"
			:categories="categories"
			:repo="repo"
			:title="title"
			:appVersion="appVersion"
			:documentationUrl="resolvedDocumentationUrl"
			:suggestUrl="resolvedSuggestUrl"
			:openbuiltUrl="resolvedOpenbuiltUrl"
			:llmSkillsUrl="resolvedLlmSkillsUrl"
			v-bind="boardOptions"
			@support="openSupportDialog" />
		<template v-else>
			<header class="cn-features-and-roadmap-view__header">
				<h2 class="cn-features-and-roadmap-view__title">
					{{ headerTitle }}
				</h2>
				<div class="cn-features-and-roadmap-view__actions">
					<NcButton @click="toggleView">
						<template #icon>
							<TableSearch v-if="nextView === 'capabilities'" :size="20" />
							<RoadVariant v-else-if="nextView === 'roadmap'" :size="20" />
							<FormatListBulleted v-else :size="20" />
						</template>
						{{ toggleLabel }}
					</NcButton>
					<!-- Direct link to the forge's feature-request issue form
					     (team decision 2026-09-04: the in-product suggestion
					     modal is gone — the forge is where the conversation
					     happens, in English). -->
					<NcButton
						v-if="resolvedSuggestUrl"
						variant="primary"
						:href="resolvedSuggestUrl"
						target="_blank">
						<template #icon>
							<Plus :size="20" />
						</template>
						{{ suggestLabel }}
					</NcButton>
				</div>
			</header>

			<NcNoteCard
				v-if="resolvedDocumentationUrl"
				type="info"
				class="cn-features-and-roadmap-view__docs-note">
				{{ docsNoteLeading }}
				<a
					:href="resolvedDocumentationUrl"
					:target="documentationUrlIsExternal ? '_blank' : null"
					:rel="documentationUrlIsExternal ? 'noopener noreferrer' : null">{{ docsNoteLinkLabel }}</a>
				{{ docsNoteTrailing }}
			</NcNoteCard>

			<main class="cn-features-and-roadmap-view__panel">
				<CnFeaturesTab v-if="activeView === 'features'" :features="features" />
				<CnCapabilityTable
					v-else-if="activeView === 'capabilities'"
					:comparison="capabilityComparison" />
				<CnRoadmapTab v-else :repo="repo" v-bind="roadmapTabOptions" />
			</main>
		</template>
		<CnSupportDialog
			v-if="showSupportDialog && !disabled"
			:appName="resolvedAppName"
			:appSlug="resolvedAppSlug"
			:appStoreUrl="resolvedAppStoreUrl"
			:featureRequestUrl="resolvedFeatureRequestUrl"
			:donateUrl="donateUrl"
			:supportUrl="supportUrl"
			:founderName="founderName"
			:founderTitle="founderTitle"
			@close="showSupportDialog = false" />
	</div>
</template>

<script>
/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnFeaturesAndRoadmapView — route-level container for the Features &
 * Roadmap surface. Header carries the view-toggle and the primary
 * Suggest-feature CTA. Body is a card grid (Features OR Roadmap).
 *
 * The right-edge sidebar is hoisted to NcContent level via the same
 * `cnIndexSidebarConfig` provide mechanism CnIndexPage uses for its
 * CnIndexSidebar — that's the only place where Nextcloud's right-edge
 * sidebar slot renders correctly (next to NcAppContent, not inside it).
 * When mounted under CnAppRoot the view publishes
 * `CnFeaturesAndRoadmapSidebar` + props into the holder on mounted()
 * and clears it on beforeUnmount(). Sidebar carries four pitch
 * sections: Suggest, OpenBuilt, LLM, Support. Suggest renders as an
 * anchor to the forge's feature-request issue form (`resolvedSuggestUrl`
 * is always passed); Support emits `@support` (forwarded to a
 * freshly-mounted `CnSupportDialog`).
 *
 * Sidebar link targets are overridable via the `openbuiltUrl` and
 * `llmSkillsUrl` props. Defaults: in-instance `/apps/buildiq` (via
 * `generateUrl`) when buildiq is enabled, else no build link; no AI-skills
 * link unless the host names one (the old docs page does not exist).
 *
 * Spec: features-roadmap-component — Requirement "CnFeaturesAndRoadmapView".
 */
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcEmptyContent, NcNoteCard } from '@nextcloud/vue'
import { markRaw } from 'vue'
import FormatListBulleted from 'vue-material-design-icons/FormatListBulleted.vue'
import LockOutline from 'vue-material-design-icons/LockOutline.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import RoadVariant from 'vue-material-design-icons/RoadVariant.vue'
import TableSearch from 'vue-material-design-icons/TableSearch.vue'
import CnCapabilityTable from '../CnCapabilityTable/CnCapabilityTable.vue'
import CnFeaturesAndRoadmapSidebar from '../CnFeaturesAndRoadmapSidebar/CnFeaturesAndRoadmapSidebar.vue'
import CnFeaturesBoard from '../CnFeaturesBoard/CnFeaturesBoard.vue'
import CnFeaturesTab from '../CnFeaturesTab/CnFeaturesTab.vue'
import CnRoadmapTab from '../CnRoadmapTab/CnRoadmapTab.vue'
import CnSupportDialog from '../CnSupportDialog/CnSupportDialog.vue'
import { normalizeLook } from '../../composables/useLook.js'
import { warnCapabilityComparisonDeprecated } from '../../utils/capabilityComparison.js'
import { buildFeatureRequestUrl, DEFAULT_FORGE } from '../../utils/forge.js'

const DEFAULT_OPENBUILT_PATH = '/apps/buildiq'
const DEFAULT_OPENBUILT_APP = 'buildiq'

/**
 * Whether an app is enabled here, as far as the page can tell: Nextcloud's
 * `OC.appswebroots` lists the enabled apps; without it the answer is unknown.
 *
 * @param {string} appId The app id.
 * @return {boolean|null} True or false when known, null when not.
 */
function appEnabled(appId) {
	const roots = typeof window !== 'undefined' && window.OC && window.OC.appswebroots
	return roots && typeof roots === 'object' ? Object.hasOwn(roots, appId) : null
}
const DEFAULT_DONATE_URL = 'https://github.com/sponsors/ConductionNL'
const DEFAULT_SUPPORT_URL = 'https://www.conduction.nl/support'
const DEFAULT_FOUNDER_NAME = 'Ruben van der Linde'
const DEFAULT_FOUNDER_TITLE = 'a founder of Conduction'

export default {
	name: 'CnFeaturesAndRoadmapView',

	components: {
		NcButton,
		NcEmptyContent,
		NcNoteCard,
		FormatListBulleted,
		LockOutline,
		Plus,
		RoadVariant,
		TableSearch,
		CnCapabilityTable,
		CnFeaturesBoard,
		CnFeaturesTab,
		CnRoadmapTab,
		CnSupportDialog,
	},

	inject: {
		/**
		 * Set to `true` by CnAppRoot so descendants know the host will
		 * mount a hoisted sidebar at NcContent level (see CnAppRoot.vue
		 * `cnHostsIndexSidebar: true`). When `false` (no CnAppRoot
		 * ancestor) the view skips publishing — there's no inline
		 * fallback for this surface.
		 */
		cnHostsIndexSidebar: { default: false },
		/**
		 * Reactive holder published by CnAppRoot that backs the
		 * hoisted-sidebar render in NcContent. Set value to
		 * `{component, props, listeners}` to mount; set to `null` to
		 * unmount. Same holder CnIndexPage uses.
		 */
		cnIndexSidebarConfig: { default: () => ({ value: null }) },
		/** The app's look, provided by CnAppRoot (`nextcloud` or `board`). */
		cnLook: { default: 'nextcloud' },
	},

	props: {
		/**
		 * How the Roadmap tab draws its issues (`config.roadmapLayout`): `grid`
		 * (default) or `columns` (Planned, In development, Available). See CnRoadmapTab.
		 */
		roadmapLayout: {
			type: String,
			default: 'grid',
		},

		/** Labels that put an open issue under In development (`config.roadmapInProgressLabels`). */
		roadmapInProgressLabels: {
			type: Array,
			default: () => [],
		},

		/**
		 * `<owner>/<repo>` of the app's repository on the forge.
		 */
		repo: {
			type: String,
			required: true,
		},

		/**
		 * Target forge the feature-request deep-links are built against
		 * (the Suggest CTA and the support dialog's feature-request URL).
		 * Set `{type: 'github'}` (optionally with `baseUrl`) to switch
		 * forge.
		 *
		 * @type {{type: 'codeberg'|'forgejo'|'gitea'|'github', baseUrl?: string}}
		 */
		forge: {
			type: Object,
			default: () => ({ ...DEFAULT_FORGE }),
		},

		/**
		 * Build-time feature manifest (alphabetical list rendered by CnFeaturesTab).
		 *
		 * @type {Array<{slug: string, title: string, summary: string, docsUrl: string}>}
		 */
		features: {
			type: Array,
			default: () => [],
		},

		/**
		 * Feature category key to caption, in the order the board look shows
		 * the groups. A feature names its group with `category`.
		 *
		 * @type {object}
		 */
		categories: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Board look options, passed to CnFeaturesBoard: `layout` (`cards` or
		 * `rows`), `tabs`, `filter` (`chips` or `segmented`), `statusLabels`, `statusVariants`,
		 * `next`, `issueLabels`, `subtitle`, `notice`, `noticeLink`, `noticeLinks`,
		 * `summaries`, `documentationButton` and `suggestButton`. Ignored in the default look.
		 *
		 * @type {object}
		 */
		board: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Page title in the board look. Empty reads "Features and roadmap".
		 */
		title: {
			type: String,
			default: '',
		},

		/**
		 * The app version, for `{appVersion}` in the board look's subtitle.
		 */
		appVersion: {
			type: String,
			default: '',
		},

		/**
		 * Admin opt-out flag — when true the entire view collapses to a
		 * single "disabled by admin" empty state.
		 */
		disabled: {
			type: Boolean,
			default: false,
		},

		/**
		 * Optional capability comparison. When supplied, the header toggle
		 * gains a third stop that renders `CnCapabilityTable`: a searchable
		 * table of the rows, grouped by feature or by area, with a
		 * provided-by column naming which app or platform delivers each one.
		 *
		 * Shape: `{systems, areas, features?, providers?, capabilities}`. The
		 * rows carry the competitor ratings they already carry, plus the
		 * optional `provider`, `providerHow`, `feature` and
		 * `featureConfidence` fields.
		 *
		 * When null (default) the toggle keeps its two stops and the view
		 * renders exactly as it does for every app that passes nothing.
		 *
		 * Deprecated: publish the comparison on the app's docs site and link to it (as dossiq #3312 and pipelinq #2195 did). Still rendered; removal waits for a major version.
		 * A development build warns once when it is set.
		 *
		 * @deprecated since 2.66.0, publish the comparison on the app's docs site and link to it.
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-the-in-app-capability-comparison-is-deprecated
		 * @type {object|null}
		 */
		capabilityComparison: {
			type: Object,
			default: null,
		},

		/**
		 * Override the OpenBuilt sidebar CTA target. Pass an absolute URL or
		 * a Nextcloud-relative path. When unset, defaults to the in-instance
		 * OpenBuilt route at `/apps/openbuilt` (resolved via `generateUrl`).
		 *
		 * @type {string}
		 */
		openbuiltUrl: {
			type: String,
			default: '',
		},

		/**
		 * Override the LLM-skills sidebar CTA target. Defaults to
		 * `https://docs.conduction.nl/ai-skills`.
		 *
		 * @type {string}
		 */
		llmSkillsUrl: {
			type: String,
			default: '',
		},

		/**
		 * Optional override for the Suggest CTA inside the sidebar. When
		 * set the CTA renders as an anchor pointing at this URL —
		 * appropriate when the app routes feature suggestions through a
		 * public form, a Discord channel, or any non-forge target. When
		 * empty (default) the CTA links the forge's feature-request
		 * issue form derived from `repo` + `forge`.
		 *
		 * @type {string}
		 */
		suggestUrl: {
			type: String,
			default: '',
		},

		/**
		 * Optional URL of the app's public documentation site. When set,
		 * an info banner is rendered above the card grid pointing users at
		 * `<docs>` for full technical + user docs. Per-app — pipelinq
		 * passes `https://pipelinq.conduction.nl`, decidesk passes its
		 * own, etc. When empty (default) no banner renders.
		 *
		 * @type {string}
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/**
		 * Display name of the host app, used as the title of the bundled
		 * `CnSupportDialog` and interpolated into its body copy. When
		 * empty (default) the View derives a humanised label from `repo`
		 * — `ConductionNL/openregister` becomes `Openregister` — which is
		 * fine for stock apps and overridable for camelCased names.
		 *
		 * @type {string}
		 */
		appName: {
			type: String,
			default: '',
		},

		/**
		 * Kebab-case host-app id passed to `CnSupportDialog` (its
		 * localStorage namespace). When empty (default) the View derives
		 * it from `repo` — second segment lower-cased.
		 *
		 * @type {string}
		 */
		appSlug: {
			type: String,
			default: '',
		},

		/**
		 * Nextcloud App Store listing URL for the host app, threaded
		 * through to `CnSupportDialog`. When empty (default) the View
		 * derives `https://apps.nextcloud.com/apps/{appSlug}`.
		 *
		 * @type {string}
		 */
		appStoreUrl: {
			type: String,
			default: '',
		},

		/**
		 * URL the "Suggest a feature" CTA inside `CnSupportDialog` opens.
		 * When empty (default) the View derives
		 * `<forge-base>/{repo}/issues/new` from the `forge` prop. This is
		 * intentionally separate from the prop-of-the-same-name on the
		 * sidebar's Suggest CTA — that one opens the modal-driven flow;
		 * this one is the "open on the forge" fallback used by the support
		 * dialog, which is meant for the casual visitor rather than the
		 * existing suggest-feature loop.
		 *
		 * @type {string}
		 */
		featureRequestUrl: {
			type: String,
			default: '',
		},

		/**
		 * Donate-CTA URL passed to `CnSupportDialog`. Defaults to
		 * ConductionNL's GitHub Sponsors page.
		 *
		 * @type {string}
		 */
		donateUrl: {
			type: String,
			default: DEFAULT_DONATE_URL,
		},

		/**
		 * Business-support CTA URL passed to `CnSupportDialog`. Defaults
		 * to the Conduction contact page.
		 *
		 * @type {string}
		 */
		supportUrl: {
			type: String,
			default: DEFAULT_SUPPORT_URL,
		},

		/**
		 * Name rendered in the handwritten signature of `CnSupportDialog`.
		 * Defaults to Ruben van der Linde.
		 *
		 * @type {string}
		 */
		founderName: {
			type: String,
			default: DEFAULT_FOUNDER_NAME,
		},

		/**
		 * Title shown after the handwritten signature in `CnSupportDialog`
		 * (e.g. "Founder", "Oprichter").
		 *
		 * @type {string}
		 */
		founderTitle: {
			type: String,
			default: DEFAULT_FOUNDER_TITLE,
		},
	},

	data() {
		return {
			activeView: 'features',
			showSupportDialog: false,
		}
	},

	computed: {
		/**
		 * The roadmap options for the board, only those set away from their defaults.
		 *
		 * @return {object}
		 */
		roadmapBoardOptions() {
			return {
				...(this.roadmapLayout && this.roadmapLayout !== 'grid' ? { roadmapLayout: this.roadmapLayout } : {}),
				...(this.roadmapInProgressLabels.length > 0 ? { roadmapInProgressLabels: this.roadmapInProgressLabels } : {}),
			}
		},

		/**
		 * The Roadmap tab's layout options, only those set away from their
		 * defaults, so a page that sets none renders the tab as before.
		 *
		 * @return {object}
		 */
		roadmapTabOptions() {
			return {
				...(this.roadmapLayout && this.roadmapLayout !== 'grid' ? { layout: this.roadmapLayout } : {}),
				...(this.roadmapInProgressLabels.length > 0 ? { inProgressLabels: this.roadmapInProgressLabels } : {}),
			}
		},

		/**
		 * Whether the page is drawn in the board look.
		 *
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * The board options CnFeaturesBoard declares, so an unknown key in the
		 * manifest never lands on its root element as an attribute.
		 *
		 * @return {object}
		 */
		boardOptions() {
			const keys = ['layout', 'tabs', 'filter', 'filterLabel', 'statusLabels', 'statusVariants', 'next', 'issueLabels', 'subtitle', 'notice', 'noticeLink', 'noticeLinks', 'summaries', 'documentationButton', 'suggestButton', 'actionsMenu']
			const options = {}
			for (const key of keys) {
				if (this.board && this.board[key] !== undefined && this.board[key] !== null) {
					options[key] = this.board[key]
				}
			}
			return { ...options, ...this.roadmapBoardOptions }
		},

		/**
		 * The stops the header toggle cycles through. Without a capability
		 * comparison this is the two-stop list every consumer has today, and
		 * the toggle behaves exactly as it did.
		 *
		 * @return {Array<string>} The views, in cycle order.
		 */
		availableViews() {
			return this.capabilityComparison
				? ['features', 'capabilities', 'roadmap']
				: ['features', 'roadmap']
		},

		/**
		 * @return {string} The view the toggle moves to next.
		 */
		nextView() {
			const views = this.availableViews
			const index = views.indexOf(this.activeView)
			return views[(index + 1) % views.length]
		},

		headerTitle() {
			return this.viewTitle(this.activeView)
		},

		toggleLabel() {
			if (this.nextView === 'capabilities') {
				return t('nextcloud-vue', 'Show capabilities')
			}
			return this.nextView === 'roadmap'
				? t('nextcloud-vue', 'Show roadmap')
				: t('nextcloud-vue', 'Show features')
		},

		suggestLabel() {
			return t('nextcloud-vue', 'Suggest feature')
		},

		disabledTitle() {
			return t('nextcloud-vue', 'This feature has been disabled by your administrator')
		},

		disabledDescription() {
			return t('nextcloud-vue', 'Contact your Nextcloud administrator to enable Features & Roadmap on this instance.')
		},

		resolvedOpenbuiltUrl() {
			if (this.openbuiltUrl) {
				return this.openbuiltUrl
			}
			// The page builder is buildiq; a link to an app that is not there is a 404.
			return appEnabled(DEFAULT_OPENBUILT_APP) === false ? '' : generateUrl(DEFAULT_OPENBUILT_PATH)
		},

		resolvedLlmSkillsUrl() {
			return this.llmSkillsUrl || ''
		},

		resolvedDocumentationUrl() {
			return this.documentationUrl || ''
		},

		repoSlug() {
			if (!this.repo || !this.repo.includes('/')) {
				return ''
			}
			return this.repo.split('/')[1].toLowerCase()
		},

		resolvedAppSlug() {
			return this.appSlug || this.repoSlug
		},

		resolvedAppName() {
			if (this.appName) {
				return this.appName
			}
			const slug = this.repoSlug
			if (!slug) {
				return ''
			}
			return slug.charAt(0).toUpperCase() + slug.slice(1)
		},

		resolvedAppStoreUrl() {
			return this.appStoreUrl || (this.resolvedAppSlug
				? `https://apps.nextcloud.com/apps/${this.resolvedAppSlug}`
				: '')
		},

		resolvedFeatureRequestUrl() {
			if (this.featureRequestUrl) {
				return this.featureRequestUrl
			}
			if (!this.repo) {
				return ''
			}
			// The feature-request issue FORM, not the blank new-issue page —
			// the form's structured fields replaced the removed in-product
			// suggestion modal.
			return buildFeatureRequestUrl(this.forge, this.repo)
		},

		/**
		 * The Suggest CTA's target: the host's `suggestUrl` override when
		 * given (a public form, a Discord channel), else the forge's
		 * feature-request issue form.
		 *
		 * @return {string}
		 */
		resolvedSuggestUrl() {
			return this.suggestUrl || this.resolvedFeatureRequestUrl
		},

		documentationUrlIsExternal() {
			return /^https?:\/\//i.test(this.resolvedDocumentationUrl)
		},

		docsNoteLeading() {
			return t('nextcloud-vue', 'Looking for documentation? Visit')
		},

		docsNoteLinkLabel() {
			// Strip protocol for a cleaner inline link label.
			return this.resolvedDocumentationUrl.replace(/^https?:\/\//i, '')
		},

		docsNoteTrailing() {
			return t('nextcloud-vue', 'for all technical and user documentation.')
		},
	},

	watch: {
		// A comparison that goes away leaves the reader on a stop that no
		// longer exists: the panel's v-else-if still matches, so it renders an
		// empty CnCapabilityTable under a "Capabilities" heading until the
		// reader thinks to press the toggle.
		availableViews(views) {
			if (!views.includes(this.activeView)) {
				this.activeView = views[0]
			}
		},
	},

	mounted() {
		this.publishHoistedSidebar()
		if (this.capabilityComparison) {
			warnCapabilityComparisonDeprecated('CnFeaturesAndRoadmapView `capabilityComparison`')
		}
	},

	beforeUnmount() {
		// Clear the holder so the hoisted sidebar disappears when the
		// user navigates away from this route. Mirrors CnIndexPage.
		if (this.cnHostsIndexSidebar && this.cnIndexSidebarConfig) {
			this.cnIndexSidebarConfig.value = null
		}
	},

	methods: {
		/**
		 * @param {string} view One of the `availableViews`.
		 * @return {string} The heading for that view.
		 */
		viewTitle(view) {
			if (view === 'capabilities') {
				return t('nextcloud-vue', 'Capabilities')
			}
			return view === 'roadmap'
				? t('nextcloud-vue', 'Roadmap')
				: t('nextcloud-vue', 'Features')
		},

		toggleView() {
			this.activeView = this.nextView
		},

		openSupportDialog() {
			this.showSupportDialog = true
		},

		/**
		 * Publish the hoisted-sidebar config to `cnIndexSidebarConfig`
		 * (same holder CnIndexPage uses) so CnAppRoot mounts the
		 * CnFeaturesAndRoadmapSidebar at NcContent level. The sidebar
		 * emits `suggest` when the user clicks the Suggest CTA inside
		 * it; the view forwards that to `openSuggestModal()`. No-op
		 * when there's no CnAppRoot ancestor.
		 */
		publishHoistedSidebar() {
			if (!this.cnHostsIndexSidebar || !this.cnIndexSidebarConfig) {
				return
			}
			// The board look has no right-hand column: its links sit in the
			// board's Actions menu.
			if (this.disabled || this.isBoardLook) {
				this.cnIndexSidebarConfig.value = null
				return
			}
			this.cnIndexSidebarConfig.value = {
				// markRaw: see CnIndexPage's publishHoistedSidebar — the holder
				// is deeply reactive and would proxy the component definition.
				component: markRaw(CnFeaturesAndRoadmapSidebar),
				props: {
					openbuiltUrl: this.resolvedOpenbuiltUrl,
					llmSkillsUrl: this.resolvedLlmSkillsUrl,
					// Always a URL now (the removed in-product modal was the
					// only non-link path), so the sidebar CTA always renders
					// as an anchor and its `suggest` emit path stays idle.
					suggestUrl: this.resolvedSuggestUrl,
				},

				listeners: {
					support: () => this.openSupportDialog(),
				},
			}
		},
	},
}
</script>

<style scoped>
.cn-features-and-roadmap-view {
	max-width: 1200px;
	margin: 0 auto;
	padding: 24px 16px;
}

/* The board draws its own page padding; the view adds none around it, so
   the title stands where every other board page puts it (DqFunctionaliteiten). */
.cn-features-and-roadmap-view--board {
	max-width: none;
	margin: 0;
	padding: 0;
}

.cn-features-and-roadmap-view__header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-bottom: 24px;
	flex-wrap: wrap;
	/* Clear the Nextcloud navigation toggle button (44px wide, absolutely
	   positioned at the left edge of .app-content) plus 12px breathing
	   room. Only the HEADER shifts right — the panel below keeps full width. */
	padding-inline-start: 56px;
}

.cn-features-and-roadmap-view__title {
	font-size: 1.4em;
	margin: 0;
	color: var(--color-main-text);
}

.cn-features-and-roadmap-view__actions {
	display: flex;
	gap: 8px;
	align-items: center;
	flex-wrap: wrap;
}

.cn-features-and-roadmap-view__panel {
	min-height: 320px;
}

/* Underline the inline docs URL so it reads as a link inside the note
   body — NcNoteCard's default link styling drops the underline by
   inheriting from the host theme. The link keeps the note's own text
   colour: the primary colour on the info card's dark tint is 3.9:1 in
   dark mode, under the 4.5:1 that WCAG asks for body text. */
.cn-features-and-roadmap-view__docs-note :deep(a) {
	color: inherit;
	text-decoration: underline;
}

.cn-features-and-roadmap-view__docs-note :deep(a:hover) {
	text-decoration: underline;
	opacity: 0.85;
}
</style>
