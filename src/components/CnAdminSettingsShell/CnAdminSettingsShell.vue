<template>
	<div
		class="cn-admin-settings-shell"
		:class="[ownLookClass, sectionColumns ? `cn-admin-settings-shell--columns-${sectionColumns}` : '', { 'cn-admin-settings-shell--plain-notes': plainNotes }]"
		:style="shellStyle">
		<!-- Names a development, test or acceptance environment; cannot be dismissed. Production shows nothing. -->
		<CnEnvironmentBanner v-if="environmentName" :environment="environmentName" />

		<!-- Page title header — the uniform "<App> Settings / Configure your <App> installation" block.
		     Uses NcSettingsSection directly (not CnSettingsSection) so the description subtitle and
		     doc-url icon render — CnSettingsSection repurposes those props and does not forward them. -->
		<NcSettingsSection
			v-if="!isBoard"
			:name="resolvedTitle"
			:description="resolvedDescription"
			:docUrl="docUrl" />

		<!-- The board header: an h1 and its description, then the labelled
		     Documentation button. No documentation icon beside the title, and
		     no buildiq square: an admin settings page is not edited in Buildiq. -->
		<div v-else class="cn-admin-settings-shell__header" data-testid="cn-admin-settings-header">
			<div class="cn-admin-settings-shell__heading">
				<h1 class="cn-admin-settings-shell__title">
					{{ resolvedTitle }}
				</h1>
				<!-- `breadcrumbs`: the board's path line in place of the
				     description ("Beheerinstellingen / Launchpad / Algemeen ·
				     geldt voor de hele organisatie"). -->
				<div v-if="crumbs.length > 0" class="cn-admin-settings-shell__crumbs" data-testid="cn-admin-settings-breadcrumbs">
					<nav class="cn-admin-settings-shell__crumb-list" :aria-label="breadcrumbLabel">
						<template v-for="(crumb, index) in crumbs" :key="index">
							<span v-if="index > 0" aria-hidden="true">/</span>
							<a v-if="crumb.href" :href="crumb.href" class="cn-admin-settings-shell__crumb-link">{{ crumb.label }}</a>
							<span v-else :aria-current="index === crumbs.length - 1 ? 'page' : null">{{ crumb.label }}</span>
						</template>
					</nav>
					<template v-if="breadcrumbNote">
						<span aria-hidden="true">·</span>
						<span>{{ breadcrumbNote }}</span>
					</template>
				</div>
				<p v-else class="cn-admin-settings-shell__description">
					{{ resolvedDescription }}
				</p>
			</div>
			<div class="cn-admin-settings-shell__header-buttons">
				<NcButton
					v-if="docUrl"
					:href="docUrl"
					target="_blank"
					rel="noopener noreferrer"
					data-testid="cn-admin-settings-documentation">
					<template #icon>
						<BookOpenVariant :size="20" />
					</template>
					{{ documentationLabel }}
				</NcButton>
			</div>
		</div>

		<!-- `tabs`: a strip under the header (boards ShInstellingen,
		     LpBeheerAlgemeen). Each tab's panel holds the `tab-<id>` slot; the
		     version card, the credential broker and the default slot below
		     belong to the first tab and show only while it is open. -->
		<CnTabs
			v-if="tabItems.length > 0"
			class="cn-admin-settings-shell__tabs"
			:class="{ 'cn-admin-settings-shell__tabs--bare': openPanelIsEmpty }"
			:look="isBoard ? 'board' : 'nextcloud'"
			:variant="tabsVariant"
			:ariaLabel="resolvedTitle"
			data-testid="cn-admin-settings-tabs"
			@update:activeIndex="onTabIndex">
			<CnTab
				v-for="tab in tabItems"
				:key="tab.id"
				:title="tab.label"
				:count="tab.count"
				:active="tab.id === activeTabId">
				<div class="cn-admin-settings-shell__panel" :data-tab="tab.id">
					<!-- @slot tab-<id> The panel of the tab with that `id` in `tabs`. -->
					<slot v-if="!lazyTabs || tab.id === activeTabId" :name="`tab-${tab.id}`" />
					<!-- `tabs[].tabs`: a second strip inside the tab (board
					     PqBeheerPortaal: Portalen 3 | Auditlog 1284). -->
					<CnTabs
						v-if="tab.tabs.length > 0 && (!lazyTabs || tab.id === activeTabId)"
						class="cn-admin-settings-shell__subtabs"
						:look="isBoard ? 'board' : 'nextcloud'"
						:variant="tabsVariant"
						:ariaLabel="tab.label"
						:data-testid="`cn-admin-settings-subtabs-${tab.id}`"
						@update:activeIndex="onSubTabIndex(tab, $event)">
						<CnTab
							v-for="sub in tab.tabs"
							:key="sub.id"
							:title="sub.label"
							:count="sub.count"
							:active="sub.id === activeSubTabId(tab)">
							<div class="cn-admin-settings-shell__panel" :data-tab="`${tab.id}-${sub.id}`">
								<!-- @slot tab-<id>-<subId> The panel of a tab inside the tab `id`. -->
								<slot v-if="!lazyTabs || sub.id === activeSubTabId(tab)" :name="`tab-${tab.id}-${sub.id}`" />
							</div>
						</CnTab>
					</CnTabs>
				</div>
			</CnTab>
		</CnTabs>

		<!-- `versionCardPosition: "end"`: the app's sections come first, and the
		     version card and the credential broker follow them (board DcBeheer
		     starts with the app's own card). The same slot, rendered once. -->
		<slot v-if="versionCardAtEnd && onFirstTab" />

		<!-- Version information card (version, up-to-date check, re-import, support footer) -->
		<CnVersionInfoCard
			v-if="showVersionCard && onFirstTab"
			:appName="appName"
			:appVersion="resolvedVersion"
			:configuredVersion="resolvedConfiguredVersion"
			:isUpToDate="resolvedIsUpToDate"
			:showUpdateButton="showUpdateButton"
			:updating="updating"
			:title="versionTitle"
			:description="resolvedVersionDescription"
			:wide="versionCardWide"
			:showAppName="showAppName"
			:actionsDivider="actionsDivider"
			:inlineUpToDate="inlineUpToDate"
			:compact="compact"
			@update="onUpdate">
			<template #actions>
				<!-- Canonical "Re-import configuration" action (POST /apps/<appId>/api/settings/load) -->
				<NcButton
					v-if="showReimport"
					:variant="compactCard ? 'secondary' : 'primary'"
					:disabled="reimporting"
					@click="reimport">
					<template #icon>
						<NcLoadingIcon v-if="reimporting" :size="20" />
						<Refresh v-else :size="20" />
					</template>
					{{ reimporting ? importingLabel : reimportLabel }}
				</NcButton>
				<!-- Run the first-time setup wizard on demand (ADR-042). -->
				<NcButton v-if="showSetup" data-testid="cn-admin-run-setup" @click="setupWizardOpen = true">
					<template #icon>
						<AutoFix :size="20" />
					</template>
					{{ setupLabel }}
				</NcButton>
				<!-- "Help us / suggest a feature" — a direct link to the forge's
				     feature-request issue form (team decision 2026-09-04: the
				     in-product suggestion modal is gone; the forge is where
				     the conversation happens, in English). -->
				<NcButton
					v-if="showHelp && helpUrl"
					:href="helpUrl"
					target="_blank">
					<template #icon>
						<HelpCircleOutline :size="20" />
					</template>
					{{ helpLabel }}
				</NcButton>
				<!-- @slot actions Extra action buttons rendered next to the built-in update / re-import buttons in the version card header. -->
				<slot name="actions" />
			</template>

			<template #footer>
				<!-- @slot footer Replaces the default support/SLA footer inside the version card. -->
				<slot name="footer">
					<div v-if="showSupport && !supportAtEnd && !compactCard" class="cn-support-info">
						<h4>{{ supportTitle }}</h4>
						<p>
							{{ supportLine }}
							<a :href="`mailto:${supportEmail}`">{{ supportEmail }}</a>
						</p>
						<p v-if="slaEmail">
							{{ slaLine }}
							<a :href="`mailto:${slaEmail}`">{{ slaEmail }}</a>
						</p>
					</div>
				</slot>
			</template>

			<template #additional-items>
				<!-- The board card: support as one fact row, the SLA address on the same line. -->
				<div v-if="compactCard && showSupport && !supportAtEnd && !$slots.footer" class="cn-version-info__item" data-testid="cn-admin-settings-support-row">
					<span class="cn-version-info__label">{{ supportTitle }}</span>
					<span class="cn-version-info__value">
						<a :href="`mailto:${supportEmail}`">{{ supportEmail }}</a><template v-if="slaEmail">, {{ slaInline }} <a :href="`mailto:${slaEmail}`">{{ slaEmail }}</a></template>
					</span>
				</div>
				<!-- @slot version-items Extra key/value rows appended inside the version card details. -->
				<slot name="version-items" />
			</template>
		</CnVersionInfoCard>

		<!--
			Organisation credential broker (ADR-079 Step 2).

			This is the ONE home for org-wide credentials. It used to live in a
			generic modal on CnAppRoot, rendered from `manifest.adminSettings[]`
			and gated on app ownership — but no app ever declared that array, so
			the surface was unreachable in every app in the fleet. It belongs
			here: an org-wide secret store is app-level configuration, and
			/settings/admin/<app> is authorized by Nextcloud server-side rather
			than by a client-side flag.

			Opt-in, because only an app that actually brokers credentials should
			show it — the manifest `credentials[]` declarations drive the
			informational "apps requesting credentials" list inside.
		-->
		<CnCredentials
			v-if="showOrganisationCredentials && onFirstTab"
			scope="organisation"
			:appId="appId"
			:appName="appName"
			:appCredentials="appCredentials"
			data-testid="cn-admin-organisation-credentials" />

		<!-- @slot default The app's own settings sections, rendered below the version card, or above it with `versionCardPosition: "end"`. With `tabs`, only while the first tab is open. -->
		<slot v-if="!versionCardAtEnd && onFirstTab" />

		<!-- The app's feature toggles (board OrAdminSettings "Functies"); nothing for an app that declares none. -->
		<CnFeatureToggles v-if="showFeatures && onFirstTab && appId" :appId="appId" />

		<!-- `supportPosition: "end"`: the support lines as their own wide card,
		     last on the page (board PqBeheer), not in the version card. -->
		<CnSettingsSection
			v-if="showSupport && supportAtEnd && onFirstTab"
			class="cn-admin-settings-shell__support"
			:name="supportTitle"
			:wide="true"
			data-testid="cn-admin-settings-support">
			<p class="cn-admin-settings-shell__support-line">
				{{ supportLine }}
				<a :href="`mailto:${supportEmail}`">{{ supportEmail }}</a>
			</p>
			<p v-if="slaEmail" class="cn-admin-settings-shell__support-line">
				{{ slaLine }}
				<a :href="`mailto:${slaEmail}`">{{ slaEmail }}</a>
			</p>
		</CnSettingsSection>

		<!-- First-time setup wizard, opened from the admin page (ADR-042). -->
		<CnSetupWizard
			v-if="showSetup && setupWizardOpen"
			:appId="appId"
			:appName="appName"
			:steps="setupSteps"
			@complete="setupWizardOpen = false"
			@close="setupWizardOpen = false" />
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { showError, showSuccess } from '@nextcloud/dialogs'
import { loadState } from '@nextcloud/initial-state'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcLoadingIcon, NcSettingsSection } from '@nextcloud/vue'
import { computed, inject, provide } from 'vue'
import AutoFix from 'vue-material-design-icons/AutoFix.vue'
import BookOpenVariant from 'vue-material-design-icons/BookOpenVariant.vue'
import HelpCircleOutline from 'vue-material-design-icons/HelpCircleOutline.vue'
import Refresh from 'vue-material-design-icons/Refresh.vue'
import CnCredentials from '../CnCredentials/CnCredentials.vue'
import CnEnvironmentBanner from '../CnEnvironmentBanner/CnEnvironmentBanner.vue'
import CnFeatureToggles from '../CnFeatureToggles/CnFeatureToggles.vue'
import CnSetupWizard from '../CnSetupWizard/CnSetupWizard.vue'
import { useEnvironment } from '../../composables/useEnvironment.js'
import { normalizeLook, useLook } from '../../composables/useLook.js'
import { ensureTranslations } from '../../l10n/index.js'
import { BUILT_IN_FORMATTERS } from '../../utils/builtInFormatters.js'
import { buildFeatureRequestUrl } from '../../utils/forge.js'
import { prefixUrl } from '../../utils/headers.js'
import { CnSettingsSection } from '../CnSettingsSection/index.js'
import { CnTab, CnTabs } from '../CnTabs/index.js'
import { CnVersionInfoCard } from '../CnVersionInfoCard/index.js'

/**
 * The tab the address names.
 *
 * @param {string} key The query parameter.
 * @return {string} Its value, or ''.
 */
function readTabFromAddress(key) {
	if (typeof window === 'undefined' || !key) {
		return ''
	}
	return new URLSearchParams(window.location.search).get(key) || ''
}

/**
 * The tab remembered under a storage key, or '' without a key, a value or
 * usable storage (a private window can refuse it).
 *
 * @param {string} key The storage key.
 * @return {string} The remembered tab id.
 */
function readStoredTab(key) {
	if (!key) {
		return ''
	}
	try {
		return window.localStorage.getItem(key) || ''
	} catch {
		return ''
	}
}

/**
 * Remember the open tab under a storage key; nothing without a key or
 * usable storage.
 *
 * @param {string} key The storage key.
 * @param {string} id The tab's id.
 * @return {void}
 */
function storeTab(key, id) {
	if (!key) {
		return
	}
	try {
		window.localStorage.setItem(key, id)
	} catch {
		// Storage refused (private window): the address still holds the tab.
	}
}

/**
 * Put the open tab in the address without a new history entry.
 *
 * @param {string} key The query parameter.
 * @param {string} id The tab's id.
 * @return {void}
 */
function writeTabToAddress(key, id) {
	if (typeof window === 'undefined' || !key || !window.history?.replaceState) {
		return
	}
	const url = new URL(window.location.href)
	url.searchParams.set(key, id)
	window.history.replaceState(window.history.state, '', url.toString())
}

/**
 * The tab the address fragment names (`#<id>`), or '' without one.
 *
 * @return {string} The tab id.
 */
function readTabFromFragment() {
	if (typeof window === 'undefined') {
		return ''
	}
	const hash = window.location.hash || ''
	try {
		return decodeURIComponent(hash.replace(/^#/, ''))
	} catch {
		return hash.replace(/^#/, '')
	}
}

/**
 * Put a tab the reader picked in the address fragment as a new history
 * entry, so Back returns to the tab open before it.
 *
 * @param {string} id The tab's id.
 * @return {void}
 */
function writeTabToFragment(id) {
	if (typeof window === 'undefined' || !window.history?.pushState) {
		return
	}
	const url = new URL(window.location.href)
	url.hash = id
	window.history.pushState(window.history.state, '', url.toString())
}

/**
 * CnAdminSettingsShell — the canonical chrome for a Conduction app's Nextcloud
 * admin settings page.
 *
 * Renders, in fleet-standard order:
 *   1. a page title header ("<App> Settings" / "Configure your <App> installation" + doc-url),
 *   2. a CnVersionInfoCard (version from `loadState`, up-to-date badge, a
 *      "Re-import configuration" button wired to the AppHost endpoint
 *      `POST /apps/<appId>/api/settings/load`, and a support/SLA footer),
 *   3. the app's own settings sections (default slot).
 *
 * Every app's `AdminRoot.vue` collapses to a thin wrapper so the chrome can
 * never drift between apps again.
 *
 * Basic usage
 * ```vue
 * <CnAdminSettingsShell
 *   app-id="shillinq"
 *   app-name="Shillinq"
 *   doc-url="https://shillinq.conduction.nl/docs/intro">
 *   <MyRegisterMapping />
 *   <MyFeatureSettings />
 * </CnAdminSettingsShell>
 * ```
 *
 * Real up-to-date check (when the backend exposes it)
 * ```vue
 * <CnAdminSettingsShell
 *   app-id="opencatalogi" app-name="OpenCatalogi"
 *   :app-version="running" :configured-version="configured"
 *   :is-up-to-date="running === configured" />
 * ```
 */
export default {
	name: 'CnAdminSettingsShell',

	components: {
		CnFeatureToggles,
		CnEnvironmentBanner,
		BookOpenVariant,
		NcSettingsSection,
		CnCredentials,
		CnSettingsSection,
		CnVersionInfoCard,
		CnSetupWizard,
		CnTab,
		CnTabs,
		NcButton,
		NcLoadingIcon,
		Refresh,
		AutoFix,
		HelpCircleOutline,
	},

	props: {
		/**
		 * The environment this instance is: `development`, `test`, `acceptance` or
		 * `production`. Wins over the active organisation's `environment` field.
		 * A non-production environment is named in a banner at the top and the tab
		 * title gets a prefix. Production, an unknown value or no value shows nothing.
		 *
		 * @type {string}
		 */
		environment: {
			type: String,
			default: '',
		},

		/**
		 * Render the organisation credential broker on this admin page
		 * (ADR-079 Step 2). Opt-in: only an app that actually brokers org-wide
		 * secrets should surface it.
		 *
		 * This replaces the generic `manifest.adminSettings[]` modal that used
		 * to live on CnAppRoot. That modal was gated on app OWNERSHIP and on an
		 * array no app in the fleet ever declared, so the broker was
		 * unreachable everywhere. Here it is reachable and the access decision
		 * is Nextcloud's, made server-side for /settings/admin/<app>.
		 */
		showOrganisationCredentials: {
			type: Boolean,
			default: false,
		},

		/**
		 * The app's manifest `credentials[]` declarations, forwarded to the
		 * broker to drive its informational "apps requesting credentials"
		 * list. Only read when `showOrganisationCredentials` is true.
		 */
		appCredentials: {
			type: Array,
			default: () => [],
		},

		/**
		 * The look the shell is drawn in: `board` or `nextcloud`. Empty follows
		 * the `cnLook` that CnAppRoot provides.
		 *
		 * @spec openspec/changes/screens-chrome-parity/specs/settings-board-look/spec.md#requirement-the-admin-settings-shell-takes-the-board-header
		 */
		look: {
			type: String,
			default: '',
		},

		/** The Nextcloud app id (used for the default re-import endpoint + version loadState). */
		appId: {
			type: String,
			required: true,
		},

		/** Human-readable application name shown in the header and version card. */
		appName: {
			type: String,
			required: true,
		},

		/**
		 * Running app version. When empty, read from
		 * `loadState(appId, 'version', 'Unknown')` (provided by AppHost's
		 * GenericAdminSettings::getForm()).
		 */
		appVersion: {
			type: String,
			default: '',
		},

		/** Page title. Defaults to "<appName> Settings". */
		title: {
			type: String,
			default: '',
		},

		/** Page description. Defaults to "Configure your <appName> installation". */
		description: {
			type: String,
			default: '',
		},

		/**
		 * Board look: the path under the title, in place of the description,
		 * as `[{ label, href? }]` ("Beheerinstellingen" linking to the admin
		 * settings, then the app and the section). A crumb without `href` is
		 * text; the last one is the current page.
		 *
		 * @spec openspec/changes/screens-admin-settings-board-header/specs/settings-board-look/spec.md
		 */
		breadcrumbs: {
			type: Array,
			default: () => [],
		},

		/**
		 * Board look: a note after the path, behind a "·" ("geldt voor de
		 * hele organisatie").
		 *
		 * @spec openspec/changes/screens-admin-settings-board-header/specs/settings-board-look/spec.md
		 */
		breadcrumbNote: {
			type: String,
			default: '',
		},

		/** Documentation URL (renders the info icon next to the title). */
		docUrl: {
			type: String,
			default: '',
		},

		/**
		 * A tab strip under the header, as `[{ id, label, count? }]`. Each
		 * tab's panel is the `tab-<id>` slot; the version card, the credential
		 * broker and the default slot show only on the first tab. The open tab
		 * is in the address (`?<tabQueryKey>=<id>`), so a link opens it and a
		 * reload keeps it. The strip is keyboard operable (arrow keys, Home,
		 * End). Empty draws no strip.
		 *
		 * A tab may hold its own strip, `tabs: [{ id, label, count? }]`, drawn
		 * in its panel under the `tab-<id>` slot; each inner panel is the
		 * `tab-<id>-<subId>` slot.
		 *
		 * @type {Array<{id: string, label: string, count?: number, tabs?: Array<{id: string, label: string, count?: number}>}>}
		 * @spec openspec/changes/admin-settings-tabs/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-draw-a-tab-strip
		 */
		tabs: {
			type: Array,
			default: () => [],
		},

		/**
		 * The query parameter that holds the open tab's `id`.
		 *
		 * @spec openspec/changes/admin-settings-tabs/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-draw-a-tab-strip
		 */
		tabQueryKey: {
			type: String,
			default: 'tab',
		},

		/**
		 * Keep the open tab in the address fragment (`#<id>`) instead of a
		 * query parameter, and follow the fragment when it changes (Back,
		 * Forward, a link to `#<id>`). The fleet admin page pattern (hydra
		 * ADR-004 Settings) uses this: a link to a tab stays a plain fragment
		 * that Nextcloud's settings router leaves alone. `tabQueryKey` is
		 * ignored while it is on; `tabStorageKey` still fills in when the
		 * fragment names no tab.
		 *
		 * @spec openspec/changes/admin-settings-tab-in-fragment/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-keep-the-open-tab-in-the-fragment
		 */
		tabInFragment: {
			type: Boolean,
			default: false,
		},

		/**
		 * The query parameter that holds the open tab inside the open tab
		 * (`tabs[].tabs`).
		 *
		 * @spec openspec/changes/admin-shell-sub-tabs/specs/settings-board-look/spec.md#requirement-a-tab-can-hold-its-own-tab-strip
		 */
		subTabQueryKey: {
			type: String,
			default: 'subtab',
		},

		/**
		 * A browser storage key under which the shell remembers the last
		 * opened tab, so the page opens on it again when the address names no
		 * tab. Empty (the default) remembers nothing. The address still wins.
		 *
		 * @spec openspec/changes/admin-shell-remembers-tab/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-remember-the-last-tab
		 */
		tabStorageKey: {
			type: String,
			default: '',
		},

		/**
		 * Mount a tab's `tab-<id>` slot only while that tab is open, and
		 * unmount it when another tab opens, so each visit mounts it afresh
		 * and the page does not load every tab at once. Off (the default),
		 * every panel stays mounted and only the open one shows.
		 *
		 * @spec openspec/changes/admin-settings-lazy-tabs/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-mount-only-the-open-tab
		 */
		lazyTabs: {
			type: Boolean,
			default: false,
		},

		/**
		 * How the `tabs` strip is drawn, as CnTabs' `variant`: `line`, the
		 * folder tabs (the default), or `underline`, plain labels on a rule
		 * with the open one underlined (board LpBeheerAlgemeen).
		 *
		 * @type {'line'|'underline'}
		 * @spec openspec/changes/admin-settings-underline-tabs/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-draw-an-underline-tab-strip
		 */
		tabsVariant: {
			type: String,
			default: 'line',
			validator: (value) => ['line', 'underline'].includes(value),
		},

		/** Whether to render the version card. */
		showVersionCard: {
			type: Boolean,
			default: true,
		},

		/**
		 * Under the board look the version card spans the whole settings grid.
		 * Set to `false` to keep it one card in the grid.
		 *
		 * @spec openspec/changes/board-version-card-full-width/specs/settings-board-look/spec.md#requirement-the-board-version-card-spans-the-settings-grid
		 */
		versionCardWide: {
			type: Boolean,
			default: true,
		},

		/**
		 * Where the version card (and the organisation credential broker) sits:
		 * `start`, above the app's sections (the default), or `end`, after them,
		 * for a page whose board starts with the app's own card. The keyboard
		 * order follows, because the slot moves in the markup.
		 *
		 * @spec openspec/changes/screens-admin-settings-version-card-end/specs/settings-board-look/spec.md#requirement-the-version-card-can-follow-the-apps-sections
		 */
		versionCardPosition: {
			type: String,
			default: 'start',
			validator: (value) => ['start', 'end'].includes(value),
		},

		/**
		 * Board look: how many columns the section cards take, `1` or `2`.
		 * Empty (the default) fits as many 420px columns as the width allows.
		 *
		 * @type {1|2|null}
		 * @spec openspec/changes/version-card-board-compact/specs/settings-board-look/spec.md#requirement-the-admin-page-can-fix-its-columns
		 */
		sectionColumns: {
			type: Number,
			default: null,
			validator: (value) => value === null || [1, 2].includes(value),
		},

		/**
		 * Board look: the version card draws its "Application name" row.
		 * Dossiq's boards pass false.
		 *
		 * @spec openspec/changes/version-card-board-compact/specs/settings-board-look/spec.md#requirement-the-board-version-card-is-compact
		 */
		showAppName: {
			type: Boolean,
			default: true,
		},

		/**
		 * Board look: the version card draws a rule above its buttons.
		 * Dossiq's boards pass false.
		 *
		 * @spec openspec/changes/version-card-board-compact/specs/settings-board-look/spec.md#requirement-the-board-version-card-is-compact
		 */
		actionsDivider: {
			type: Boolean,
			default: true,
		},

		/**
		 * Board look: the version card reads the up-to-date state in its
		 * configured version row instead of a disabled button. Dossiq's boards
		 * pass true.
		 *
		 * @spec openspec/changes/version-card-board-compact/specs/settings-board-look/spec.md#requirement-the-board-version-card-is-compact
		 */
		inlineUpToDate: {
			type: Boolean,
			default: false,
		},

		/**
		 * Board look: the compact version card of dossiq's boards: "About this
		 * <App> installation.", no application name row, the up-to-date state
		 * inline, support as one row, secondary buttons, no rule above them.
		 * The default keeps PqBeheer's card.
		 *
		 * @spec openspec/changes/version-card-board-compact/specs/settings-board-look/spec.md#requirement-the-board-version-card-is-compact
		 */
		compact: {
			type: Boolean,
			default: false,
		},

		/** Version card heading. Empty: the card's own "Version information", translated at render. */
		versionTitle: {
			type: String,
			default: '',
		},

		/** Version card description. Defaults to "Information about the current <appName> installation". */
		versionDescription: {
			type: String,
			default: '',
		},

		/**
		 * Configured version (for apps that track a separate config version).
		 * When omitted, read from `loadState(appId, 'configuredVersion', '')`
		 * (AppHost stamps it on each config import).
		 */
		configuredVersion: {
			type: String,
			default: '',
		},

		/**
		 * Whether the installation is up to date. Drives the badge/button in the
		 * version card. When left null, the shell reads the REAL value from
		 * `loadState(appId, 'isUpToDate', true)` — AppHost's GenericAdminSettings
		 * provides it by comparing the running version to the imported config
		 * version. Pass an explicit boolean to override; do NOT hardcode true.
		 */
		isUpToDate: {
			type: Boolean,
			default: null,
		},

		/** Whether to show the version card's up-to-date / update button. */
		showUpdateButton: {
			type: Boolean,
			default: true,
		},

		/** Whether an app update is in progress (drives the update button spinner). */
		updating: {
			type: Boolean,
			default: false,
		},

		/** Whether to show the "Re-import configuration" action. */
		showReimport: {
			type: Boolean,
			default: true,
		},

		/**
		 * Override the re-import endpoint. Defaults to the canonical AppHost
		 * route `/apps/<appId>/api/settings/load`.
		 */
		reimportUrl: {
			type: String,
			default: '',
		},

		/**
		 * Show the Features section: one switch per feature toggle the app
		 * declares (read from `/apps/<appId>/api/settings`). It renders nothing
		 * for an app that declares none.
		 */
		showFeatures: {
			type: Boolean,
			default: true,
		},

		/** Whether to render the default support footer. */
		showSupport: {
			type: Boolean,
			default: true,
		},

		/**
		 * Where the support lines go: `card`, in the version card's footer (the
		 * default), or `end`, as their own wide card after everything else on
		 * the first tab (board PqBeheer).
		 *
		 * @spec openspec/changes/admin-shell-support-end/specs/settings-board-look/spec.md#requirement-support-can-be-its-own-card-at-the-end
		 */
		supportPosition: {
			type: String,
			default: 'card',
			validator: (value) => ['card', 'end'].includes(value),
		},

		/** Support contact email. */
		supportEmail: {
			type: String,
			default: 'support@conduction.nl',
		},

		/** SLA contact email (set to '' to hide the SLA line). */
		slaEmail: {
			type: String,
			default: 'sales@conduction.nl',
		},

		/** Show a "Run setup wizard" action that opens CnSetupWizard (ADR-042). */
		showSetup: {
			type: Boolean,
			default: false,
		},

		/** The `manifest.setup.steps` array passed to CnSetupWizard. */
		setupSteps: {
			type: Array,
			default: () => [],
		},

		/** Show a "Help us / suggest a feature" link to the forge's feature-request form. */
		showHelp: {
			type: Boolean,
			default: false,
		},

		/** `<owner>/<repo>` GitHub slug the feature-request link targets. */
		helpRepo: {
			type: String,
			default: '',
		},

		/**
		 * Cell formatters by id, as `CnAppRoot`'s `formatters`: a table column
		 * on the admin page names one with `formatter`. Added over the
		 * built-ins and an ancestor's registry.
		 */
		formatters: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The board look's version card title size in px, when the app's board
		 * draws it other than 17px (PqBeheer 19, OcInstellingen 18).
		 */
		versionTitleSize: {
			type: Number,
			default: 0,
		},

		/**
		 * The board look's gap in px between a card's title and its
		 * description, when the app's board draws it other than 4px; the
		 * content follows 10px further (DqBeheerinstellingen 6, so 16).
		 */
		descGap: {
			type: Number,
			default: 0,
		},

		/**
		 * The board look draws the cards' notes without an icon, a warning
		 * on the peach ground with its own edge, as the boards drawn from
		 * NcBeheerInstellingen do (DqBeheerGeavanceerd, DqBeheerinstellingen).
		 */
		plainNotes: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['update', 'reimported', 'reimport-error', 'tab-change', 'sub-tab-change'],

	setup(props) {
		// An admin page can be an entry with no other library surface: its
		// chrome reads in the user's language without the app registering.
		ensureTranslations()
		// The app's own `environment` setting, else the active organisation's.
		const { environment: environmentName } = useEnvironment({ environment: () => props.environment })
		const { look, isBoard } = useLook(props)
		// A shell told `look: "board"` itself draws the board look also on an
		// admin page that no CnAppRoot wraps, as Nextcloud's settings pages are.
		const ownLookClass = computed(() => (normalizeLook(props.look) === 'board' ? 'cn-look-board' : ''))
		// Everything inside the shell, its own version card and the app's
		// sections alike, follows the shell's look without the app providing it.
		provide('cnLook', look)
		// The setup wizard translates its step titles and bodies through
		// `cnTranslate`. On an admin page no CnAppRoot provides it, so the
		// shell hands down the app's own catalog, keyed by its app id.
		const hostTranslate = inject('cnTranslate', null)
		provide('cnTranslate', hostTranslate || ((text, vars) => t(props.appId, text, vars)))
		// No CnAppRoot provides the cell formatters on an admin page either.
		const hostFormatters = inject('cnFormatters', null)
		provide('cnFormatters', { ...BUILT_IN_FORMATTERS, ...(hostFormatters || {}), ...props.formatters })
		return { environmentName, isBoard, ownLookClass }
	},

	data() {
		return {
			reimporting: false,
			setupWizardOpen: false,
			// The open tab's id; empty until a tab is picked or the address names one.
			chosenTabId: this.readTabFromOwnAddress() || readStoredTab(this.tabStorageKey),
			// The tab open when the page was loaded; Back to the address without a fragment returns to it.
			landingTabId: '',
			// The open tab inside each tab, by tab id; the address names the one of the open tab.
			chosenSubTabs: this.initialSubTabs(),
		}
	},

	computed: {
		/**
		 * The board look sizes an app's board sets on the shell
		 * (`versionTitleSize`, `descGap`), as CSS custom properties.
		 *
		 * @return {object|null} The style, or null when none is set.
		 */
		shellStyle() {
			const style = {}
			if (this.versionTitleSize) {
				style['--cn-board-version-title-size'] = `${this.versionTitleSize}px`
			}
			if (this.descGap) {
				style['--cn-board-settings-desc-gap'] = `${this.descGap}px`
			}
			return Object.keys(style).length > 0 ? style : null
		},

		/**
		 * The tabs that have an id and a label.
		 *
		 * @return {Array<{id: string, label: string, count: number|null}>}
		 * @spec openspec/changes/admin-settings-tabs/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-draw-a-tab-strip
		 */
		tabItems() {
			return (Array.isArray(this.tabs) ? this.tabs : [])
				.filter((tab) => tab && typeof tab.id === 'string' && tab.id !== '' && typeof tab.label === 'string' && tab.label !== '')
				.map((tab) => ({ id: tab.id, label: tab.label, count: tab.count ?? null, tabs: this.subTabItems(tab) }))
		},

		/**
		 * The open tab: the one picked or named in the address, else the first.
		 *
		 * @return {string} Its id, or '' without tabs.
		 */
		activeTabId() {
			const ids = this.tabItems.map((tab) => tab.id)
			return ids.includes(this.chosenTabId) ? this.chosenTabId : (ids[0] || '')
		},

		/**
		 * Whether the shell's own content shows: always without tabs, else on
		 * the first tab.
		 *
		 * @return {boolean}
		 */
		onFirstTab() {
			return this.tabItems.length === 0 || this.activeTabId === this.tabItems[0].id
		},

		/**
		 * Whether the open tab has no panel of its own: its content is the
		 * default slot, drawn below the strip (the first tab of DqInstellingenAlgemeen).
		 * The strip then keeps no panel spacing, so the first card stands the
		 * page's section gap below the strip. A tab holding its own strip is
		 * not empty.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/admin-shell-empty-tab-gap/specs/admin-shell-empty-tab-gap/spec.md#requirement-a-tab-without-a-panel-adds-no-space-under-the-strip
		 */
		openPanelIsEmpty() {
			const open = this.tabItems.find((tab) => tab.id === this.activeTabId)
			return !this.$slots[`tab-${this.activeTabId}`] && !(open && open.tabs.length > 0)
		},

		/**
		 * Whether the app's sections come before the version card.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/screens-admin-settings-version-card-end/specs/settings-board-look/spec.md#requirement-the-version-card-can-follow-the-apps-sections
		 */
		versionCardAtEnd() {
			return this.versionCardPosition === 'end'
		},

		/** @return {boolean} Whether the version card is the compact board card. */
		compactCard() {
			return this.isBoard && this.compact
		},

		/** @return {boolean} Whether the support lines are their own card at the end. */
		supportAtEnd() {
			return this.supportPosition === 'end'
		},

		/**
		 * The crumbs that have a label.
		 *
		 * @return {Array<{label: string, href?: string}>}
		 * @spec openspec/changes/screens-admin-settings-board-header/specs/settings-board-look/spec.md
		 */
		crumbs() {
			return (Array.isArray(this.breadcrumbs) ? this.breadcrumbs : [])
				.filter((crumb) => crumb && typeof crumb.label === 'string' && crumb.label !== '')
		},

		/** @return {string} The accessible name of the breadcrumb navigation. */
		breadcrumbLabel() {
			return t('nextcloud-vue', 'Breadcrumb')
		},

		/**
		 * The "Help us" link target: the forge's feature-request issue form
		 * for `helpRepo`, on the fleet-default forge. Empty (hiding the
		 * button) when no repo is configured.
		 *
		 * @return {string}
		 */
		helpUrl() {
			const repo = String(this.helpRepo || '').trim()
			if (!repo) {
				return ''
			}
			return buildFeatureRequestUrl(null, repo)
		},

		/** @return {string} The running version, falling back to AppHost initial state. */
		resolvedVersion() {
			if (this.appVersion) {
				return this.appVersion
			}
			return loadState(this.appId, 'version', 'Unknown')
		},

		/** @return {string} Configured version, falling back to AppHost initial state. */
		resolvedConfiguredVersion() {
			return this.configuredVersion || loadState(this.appId, 'configuredVersion', '')
		},

		/** @return {boolean} Real up-to-date signal: explicit prop wins, else AppHost initial state. */
		resolvedIsUpToDate() {
			if (this.isUpToDate !== null) {
				return this.isUpToDate
			}
			return loadState(this.appId, 'isUpToDate', true)
		},

		/** @return {string} Page title, defaulting to "<appName> Settings". */
		resolvedTitle() {
			return this.title || t('nextcloud-vue', '{app} Settings', { app: this.appName })
		},

		/** @return {string} Page description. */
		resolvedDescription() {
			return this.description || t('nextcloud-vue', 'Configure your {app} installation', { app: this.appName })
		},

		/** @return {string} Version card description. */
		resolvedVersionDescription() {
			if (this.versionDescription) {
				return this.versionDescription
			}
			return this.compactCard
				? t('nextcloud-vue', 'About this {app} installation.', { app: this.appName })
				: t('nextcloud-vue', 'Information about the current {app} installation', { app: this.appName })
		},

		/** @return {string} Re-import endpoint. */
		resolvedReimportUrl() {
			return prefixUrl(this.reimportUrl) || generateUrl('/apps/{appId}/api/settings/load', { appId: this.appId })
		},

		/** @return {string} Re-import button label. */
		reimportLabel() {
			return t('nextcloud-vue', 'Import configuration again')
		},

		/** @return {string} Re-import in-progress label. */
		importingLabel() {
			return t('nextcloud-vue', 'Importing…')
		},

		/** @return {string} Support footer heading. */
		supportTitle() {
			return t('nextcloud-vue', 'Support')
		},

		/** @return {string} Support footer line. */
		supportLine() {
			return t('nextcloud-vue', 'For support, contact us at')
		},

		/** @return {string} The words before the SLA address in the board card's support row. */
		slaInline() {
			return t('nextcloud-vue', 'for an SLA')
		},

		/** @return {string} SLA footer line. */
		slaLine() {
			return t('nextcloud-vue', 'For a Service Level Agreement (SLA), contact')
		},

		/** @return {string} Setup-wizard button label. */
		setupLabel() {
			return t('nextcloud-vue', 'Run setup wizard')
		},

		/** @return {string} Documentation button label (board header). */
		documentationLabel() {
			return t('nextcloud-vue', 'Documentation')
		},

		/** @return {string} Help / suggest-feature button label. */
		helpLabel() {
			return t('nextcloud-vue', 'Help us')
		},
	},

	/**
	 * A page that opens on a tab other than the first (named in the address,
	 * or remembered) tells the app once, as a click would, so a breadcrumb or
	 * title that follows the tab is right from the first paint.
	 *
	 * @spec openspec/changes/admin-shell-remembers-tab/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-remember-the-last-tab
	 */
	mounted() {
		if (this.tabItems.length > 0 && this.activeTabId !== this.tabItems[0].id) {
			this.$emit('tab-change', this.activeTabId)
		}
		this.landingTabId = this.activeTabId
		if (this.tabInFragment && typeof window !== 'undefined') {
			window.addEventListener('hashchange', this.onFragmentChange)
		}
	},

	beforeUnmount() {
		if (typeof window !== 'undefined') {
			window.removeEventListener('hashchange', this.onFragmentChange)
		}
	},

	methods: {
		/**
		 * The tab the address names: the fragment with `tabInFragment`, else
		 * the `tabQueryKey` query parameter.
		 *
		 * @return {string} The tab id, or ''.
		 * @spec openspec/changes/admin-settings-tab-in-fragment/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-keep-the-open-tab-in-the-fragment
		 */
		readTabFromOwnAddress() {
			return this.tabInFragment ? readTabFromFragment() : readTabFromAddress(this.tabQueryKey)
		},

		/**
		 * Open the tab the fragment now names (Back, Forward, a link to
		 * `#<id>`); an empty fragment (Back to the address the page was
		 * loaded on) opens the tab that was open on landing; a fragment that
		 * names no tab leaves the open one.
		 *
		 * @return {void}
		 * @spec openspec/changes/admin-settings-tab-in-fragment/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-keep-the-open-tab-in-the-fragment
		 */
		onFragmentChange() {
			const id = readTabFromFragment() || this.landingTabId || this.tabItems[0]?.id || ''
			if (!id || id === this.chosenTabId || !this.tabItems.some((tab) => tab.id === id)) {
				return
			}
			this.chosenTabId = id
			storeTab(this.tabStorageKey, id)
			this.$emit('tab-change', id)
		},

		/**
		 * The open tab inside the tab the address names, read once from
		 * `?<subTabQueryKey>=`.
		 *
		 * @return {Record<string, string>}
		 */
		initialSubTabs() {
			const sub = readTabFromAddress(this.subTabQueryKey)
			const tab = this.readTabFromOwnAddress() || readStoredTab(this.tabStorageKey)
			return sub && tab ? { [tab]: sub } : {}
		},

		/**
		 * The valid tabs inside a tab, `[{ id, label, count }]`.
		 *
		 * @param {object} tab A declared tab.
		 * @return {Array<{id: string, label: string, count: (number|null)}>}
		 * @spec openspec/changes/admin-shell-sub-tabs/specs/settings-board-look/spec.md#requirement-a-tab-can-hold-its-own-tab-strip
		 */
		subTabItems(tab) {
			return (Array.isArray(tab.tabs) ? tab.tabs : [])
				.filter((sub) => sub && typeof sub.id === 'string' && sub.id !== '' && typeof sub.label === 'string' && sub.label !== '')
				.map((sub) => ({ id: sub.id, label: sub.label, count: sub.count ?? null }))
		},

		/**
		 * The open tab inside a tab: the one picked, or named in the address
		 * while its tab is open, else the first.
		 *
		 * @param {object} tab A resolved tab.
		 * @return {string}
		 */
		activeSubTabId(tab) {
			const ids = tab.tabs.map((sub) => sub.id)
			const chosen = this.chosenSubTabs[tab.id]
			return ids.includes(chosen) ? chosen : (ids[0] || '')
		},

		/**
		 * Open another tab inside a tab; the address keeps it (`?<subTabQueryKey>=<id>`).
		 *
		 * @param {object} tab The resolved tab.
		 * @param {number} index The index of the tab opened inside it.
		 * @return {void}
		 * @spec openspec/changes/admin-shell-sub-tabs/specs/settings-board-look/spec.md#requirement-a-tab-can-hold-its-own-tab-strip
		 */
		onSubTabIndex(tab, index) {
			const sub = tab.tabs[index]
			if (!sub || sub.id === this.activeSubTabId(tab)) {
				return
			}
			this.chosenSubTabs = { ...this.chosenSubTabs, [tab.id]: sub.id }
			writeTabToAddress(this.subTabQueryKey, sub.id)
			/**
			 * @event sub-tab-change Emitted when the reader opens a tab inside a tab. Payload: `{ tab, subTab }` ids.
			 */
			this.$emit('sub-tab-change', { tab: tab.id, subTab: sub.id })
		},

		/**
		 * A tab was picked in the strip: remember it, put it in the address
		 * (a new entry in the fragment, so Back returns to the previous tab;
		 * replacing the entry in the query, so Back leaves the page) and tell
		 * the app.
		 *
		 * @param {number} index The picked tab's index.
		 * @return {void}
		 * @spec openspec/changes/admin-settings-tabs/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-draw-a-tab-strip
		 */
		onTabIndex(index) {
			const tab = this.tabItems[index]
			if (!tab || tab.id === this.chosenTabId) {
				return
			}
			this.chosenTabId = tab.id
			if (this.tabInFragment) {
				writeTabToFragment(tab.id)
			} else {
				writeTabToAddress(this.tabQueryKey, tab.id)
			}
			storeTab(this.tabStorageKey, tab.id)
			/**
			 * @event tab-change Emitted when the reader opens another tab. Payload: its `id`.
			 */
			this.$emit('tab-change', tab.id)
		},

		/** Forward the version card's update-button click to the parent. */
		onUpdate() {
			/**
			 * @event update Emitted when the version card's update button is clicked.
			 */
			this.$emit('update')
		},

		/**
		 * Re-import the app's OpenRegister configuration via the canonical
		 * AppHost endpoint, then emit the result so the parent can refresh.
		 *
		 * @return {Promise<void>}
		 */
		async reimport() {
			if (this.reimporting) {
				return
			}
			this.reimporting = true
			try {
				const response = await axios.post(this.resolvedReimportUrl)
				const data = response?.data ?? {}
				// AppHost returns { success, message, ... }; a bare 2xx also counts.
				if (data.success === false) {
					throw new Error(data.message || t('nextcloud-vue', 'Re-import failed'))
				}
				showSuccess(data.message || t('nextcloud-vue', 'Configuration re-imported successfully'))
				/**
				 * @event reimported Emitted after a successful configuration re-import.
				 * @type {object} The AppHost response payload.
				 */
				this.$emit('reimported', data)
			} catch (error) {
				const message = error?.response?.data?.message || error?.message || t('nextcloud-vue', 'Re-import failed')
				showError(message)
				/**
				 * @event reimport-error Emitted when a configuration re-import fails.
				 * @type {Error} The error that caused the failure.
				 */
				this.$emit('reimport-error', error)
			} finally {
				this.reimporting = false
			}
		},
	},
}
</script>

<style scoped>
.cn-admin-settings-shell {
	max-width: 900px;
}

/* The board look lifts the width and lays the header and cards on a grid (look-board.css). */

/* A tab without a panel of its own: the cards below the strip carry the gap. */
.cn-admin-settings-shell__tabs--bare > :deep(.cn-tabs__content) {
	padding-top: 0;
}

.cn-support-info {
	margin-top: 16px;
	padding-top: 16px;
	border-top: 1px solid var(--color-border);
}

.cn-support-info h4 {
	margin: 0 0 8px 0;
	font-size: 14px;
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-support-info p {
	margin: 4px 0;
	color: var(--color-text-maxcontrast);
	font-size: 14px;
}

/* The support addresses sit in running text: underlined, so they are not told
   apart by colour alone (WCAG 1.4.1, axe link-in-text-block). */
.cn-support-info a,
.cn-version-info__value a,
.cn-admin-settings-shell__support-line a {
	color: var(--color-primary-element);
	text-decoration: underline;
}
</style>
