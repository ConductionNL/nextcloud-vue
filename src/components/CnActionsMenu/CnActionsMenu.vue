<!--
  CnActionsMenu — Shared "…" overflow Actions menu.

  Renders the canonical action set that appears on every Conduction
  surface — Refresh, then the mandatory trio Request a feature / Report a
  bug / Documentation — inside a single NcActions overflow. Request a
  feature and Report a bug open CnIssueReportDialog first: the user writes
  a description, picks which data to include, reads a redacted preview and
  the warning that the report is public on the forge, then continues to the
  prefilled issue form.
  Used by CnWidgetWrapper (widgets) and the page-level headers of
  CnDetailPage / CnDashboardPage so the three surfaces stay in lockstep.

  The trio is not optional and not conditional on configuration: each item
  resolves its own target (a forge new-issue deep-link for the bug report,
  `cnDocumentationBaseUrl` + the surface's `docsAnchor` for the docs link),
  so a host that passes no URLs still renders all three. That is the point
  — the items used to be per-host markup, and OpenRegister's widgets shipped
  without the Documentation entry while OpenCatalogi's were inconsistent.
-->
<template>
	<!-- Root <template v-if> (Vue 3 native fragment, renders no DOM node — was
	     vue-frag <Fragment>) so NcActions stays in its host's flex/grid flow. -->
	<template v-if="hasOverflowMenu">
		<NcActions
			ref="actions"
			:forceMenu="true"
			:forceName="true"
			:menuName="iconOnly ? undefined : actionsMenuLabel"
			:aria-label="iconOnly ? actionsMenuLabel : undefined"
			:variant="variant || undefined"
			:placement="placement"
			:open="menuOpen"
			:data-testid="`${testidBase}-actions`"
			@update:open="menuOpen = $event">
			<template #icon>
				<ChevronDown v-if="trailingChevron && !iconOnly" :size="14" />
				<DotsHorizontal v-else :size="20" />
			</template>
			<!-- @slot lead-items Items rendered at the very top of the menu, above Refresh: the tabs a board strip lists here instead of drawing them (CnTabsWidget). The caller owns any separator after them. -->
			<slot name="lead-items" />
			<!-- @slot primary-items The surface's OWN actions — a page's
			     manifest `headerActions`, say — rendered first, above
			     Refresh (REQ-WCH-002: a widget's own actions lead the menu). They sit here rather than in `#action-items` because a
			     case's Add party belongs above Report a bug, not under it.
			     The caller owns the trailing NcActionSeparator: only the
			     caller knows whether its v-for produced any items, and a
			     separator rendered here would strand itself when it did
			     not. -->
			<slot name="primary-items" />
			<!-- Stays open while refreshing; onRefreshClick closes the menu once the refresh settles. -->
			<NcActionButton
				v-if="showRefresh"
				:data-testid="`${testidBase}-action-refresh`"
				:disabled="refreshBusy"
				:closeAfterClick="false"
				@click="onRefreshClick">
				<template #icon>
					<NcLoadingIcon v-if="refreshBusy" :size="20" />
					<Refresh v-else :size="20" />
				</template>
				{{ refreshLabel }}
			</NcActionButton>
			<NcActionButton
				v-if="showConfigure"
				:data-testid="`${testidBase}-action-configure`"
				:closeAfterClick="true"
				@click="onConfigureClick">
				<template #icon>
					<TuneVariant :size="20" />
				</template>
				{{ configureLabel }}
			</NcActionButton>
			<NcActionButton
				v-if="showHide"
				:data-testid="`${testidBase}-action-hide`"
				:closeAfterClick="true"
				@click="onHideClick">
				<template #icon>
					<EyeOffOutline :size="20" />
				</template>
				{{ hideLabel }}
			</NcActionButton>
			<!-- One separator between the surface group and the help items, only
			     when both sides have an item, so no separator strands itself. -->
			<NcActionSeparator v-if="hasSurfaceGroup && hasHelpItems" />
			<!-- The canonical trio — Documentation / Request a feature /
			     Report a bug — renders on EVERY surface. None of the three
			     is conditional on a URL being configured any more: each
			     resolves its own target (see resolvedDocumentationUrl /
			     resolvedReportBugUrl), so a host that forgets to pass one
			     still gets a working item instead of a silently missing one.
			     `showRequestFeature` / `showReportBug` / `showDocumentation`
			     exist only for the rare surface that must suppress one
			     deliberately; they all default to true. -->
			<NcActionLink
				v-if="showDocumentation && resolvedDocumentationUrl"
				:href="resolvedDocumentationUrl"
				target="_blank"
				:data-testid="`${testidBase}-action-documentation`"
				:closeAfterClick="true">
				<template #icon>
					<BookOpenVariant :size="20" />
				</template>
				{{ documentationLabel }}
			</NcActionLink>
			<!-- Request a feature and Report a bug open CnIssueReportDialog
			     first: the user writes, picks the data, reads the preview and
			     the public-report warning before the forge form opens. -->
			<NcActionButton
				v-if="showRequestFeature"
				:data-testid="`${testidBase}-action-request-feature`"
				:closeAfterClick="true"
				@click="onRequestFeatureClick">
				<template #icon>
					<LightbulbOutline :size="20" />
				</template>
				{{ requestFeatureLabel }}
			</NcActionButton>
			<NcActionLink
				v-if="showReportBug && reportBugUrl"
				:href="reportBugUrl"
				target="_blank"
				:data-testid="`${testidBase}-action-report-bug`"
				:closeAfterClick="true">
				<template #icon>
					<BugOutline :size="20" />
				</template>
				{{ reportBugLabel }}
			</NcActionLink>
			<NcActionButton
				v-else-if="showReportBug && resolvedReportBugUrl"
				:data-testid="`${testidBase}-action-report-bug`"
				:closeAfterClick="true"
				@click="onReportBugClick">
				<template #icon>
					<BugOutline :size="20" />
				</template>
				{{ reportBugLabel }}
			</NcActionButton>
			<!-- @slot action-items Additional NcActionButton-family items
			     rendered inside the overflow menu, after the built-in
			     Refresh + Request-a-feature / Report-a-bug / Documentation
			     group. -->
			<slot name="action-items" />
		</NcActions>
		<CnIssueReportDialog
			v-if="issueDialog"
			:kind="issueDialog.kind"
			:forge="cnFeatureRequestForge"
			:repo="issueDialog.repo"
			:headline="issueDialog.headline"
			:page="issueDialog.page"
			@close="onIssueDialogClose" />
	</template>
</template>

<script>
import { emit as emitOnBus } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionLink, NcActions, NcActionSeparator, NcLoadingIcon } from '@nextcloud/vue'
import BookOpenVariant from 'vue-material-design-icons/BookOpenVariant.vue'
import BugOutline from 'vue-material-design-icons/BugOutline.vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import DotsHorizontal from 'vue-material-design-icons/DotsHorizontal.vue'
import EyeOffOutline from 'vue-material-design-icons/EyeOffOutline.vue'
import LightbulbOutline from 'vue-material-design-icons/LightbulbOutline.vue'
import Refresh from 'vue-material-design-icons/Refresh.vue'
import TuneVariant from 'vue-material-design-icons/TuneVariant.vue'
import CnIssueReportDialog from '../../dialogs/CnIssueReportDialog.vue'
import { buildBugReportUrl, buildFeatureRequestUrl, DEFAULT_FORGE } from '../../utils/forge.js'
import { sanitizePath } from '../../utils/redact.js'
import { stripTrailingSlashes } from '../../utils/trailingSlashes.js'

/**
 * The fleet's per-app documentation site, derived from the app id. Used only
 * when no `documentationUrl` prop and no `cnDocumentationBaseUrl` inject are
 * available, so that the Documentation item is never absent — an app that
 * hosts its docs anywhere else provides the base instead.
 *
 * @param {string} appId Consuming app's slug.
 * @return {string} Documentation base URL, or '' when the app id is unknown.
 */
function defaultDocsBase(appId) {
	const id = String(appId || '').trim()
	if (!id) {
		return ''
	}
	return `https://${id}.conduction.nl/docs/`
}

/**
 * Resolve a documentation deep-link from a base URL and a per-widget
 * anchor. An anchor already starting with `#`, `/` or a `scheme://` is
 * used as written (respectively appended, resolved against the base's
 * origin, or taken whole); a bare slug becomes a `#fragment`, which is
 * how a docs page addresses one section of itself.
 *
 * @param {string} base Documentation base URL.
 * @param {string} anchor Per-widget anchor / path fragment.
 * @return {string} The resolved URL, or '' when there is no base to build on.
 */
export function resolveDocsUrl(base, anchor) {
	const a = String(anchor || '').trim()
	if (a.includes('://')) {
		return a
	}
	const b = String(base || '').trim()
	if (!b) {
		return ''
	}
	if (!a) {
		return b
	}
	if (a.startsWith('#')) {
		return `${b.replace(/#.*$/, '')}${a}`
	}
	if (a.startsWith('/')) {
		try {
			return new URL(a, b).toString()
		} catch {
			return `${stripTrailingSlashes(b)}${a}`
		}
	}
	return `${stripTrailingSlashes(b.replace(/#.*$/, ''))}#${a}`
}

/**
 * Build a synthetic event object handed to host listeners alongside the
 * action payload. Mirrors the Vue 3 / DOM Event API enough to let a host
 * call `event.preventDefault()` to suppress the menu's built-in default
 * handler. Because Vue's `$emit` is synchronous, the same object also
 * propagates up through wrapping components (e.g. CnWidgetWrapper
 * re-emitting `@refresh`), so a host listener on the outer component can
 * still suppress the default.
 *
 * `waitUntil(promise)` lets a listener keep the Refresh item spinning, and the
 * menu open, until that promise settles.
 *
 * @param {(promise: Promise<unknown>) => void} [waitUntil] Collector for refresh work.
 * @return {{defaultPrevented: boolean, preventDefault: () => void, waitUntil: (promise: Promise<unknown>) => void}}
 */
function createSyntheticEvent(waitUntil = () => {}) {
	const ev = {
		defaultPrevented: false,
		preventDefault() {
			this.defaultPrevented = true
		},
		waitUntil,
	}
	return ev
}

/** Shortest time the Refresh spinner shows, so a fast refresh is still visible. */
const MIN_REFRESH_SPIN_MS = 400

/** Longest the Refresh item waits on `waitUntil` work; axios has no default timeout. */
const MAX_REFRESH_WAIT_MS = 15000

/**
 * CnActionsMenu — the shared built-in overflow Actions menu.
 *
 * Renders Refresh plus the mandatory trio Request a feature / Report a bug /
 * Documentation. The trio is unconditional: the bug link is built from the
 * app's forge repo and the docs link from the app-wide documentation base
 * plus this surface's `docsAnchor`, so no host can ship a menu missing one.
 * Pass `docsAnchor` per widget type — that is what makes Documentation open
 * that widget's own section instead of the docs homepage.
 *
 * ```vue
 * <CnActionsMenu
 *   :widget-id="resolvedWidgetId"
 *   :title="displayTitle"
 *   :surface="`widget:${resolvedWidgetId}`"
 *   docs-anchor="open-cases"
 *   testid-base="cn-widget-wrapper"
 *   @refresh="(p, e) => $emit('refresh', p, e)"
 *   @request-feature="(p, e) => $emit('request-feature', p, e)">
 *   <template #action-items><slot name="action-items" /></template>
 * </CnActionsMenu>
 * ```
 */
export default {
	name: 'CnActionsMenu',

	components: {
		NcActions,
		NcActionButton,
		NcActionLink,
		NcActionSeparator,
		NcLoadingIcon,
		ChevronDown,
		DotsHorizontal,
		Refresh,
		TuneVariant,
		EyeOffOutline,
		LightbulbOutline,
		BookOpenVariant,
		BugOutline,
		CnIssueReportDialog,
	},

	inject: {
		/**
		 * Consuming app's slug (e.g. "pipelinq"). Provided by CnAppRoot.
		 * Defaults to empty string when no CnAppRoot ancestor exists.
		 */
		cnAppId: { default: () => '' },
		/**
		 * Repo slug both forge deep-links target (e.g.
		 * `ConductionNL/pipelinq`) — the Request-a-feature and Report-a-bug
		 * new-issue forms. Provided by CnAppRoot from the manifest's
		 * `nav.featureRequestRepo` field (with fallback to
		 * `ConductionNL/<appId>`). Empty when no ancestor — the default
		 * handler warns and skips opening rather than open a broken link.
		 */
		cnFeatureRequestRepo: { default: () => '' },
		/**
		 * Forge config (`{type, baseUrl}`) both new-issue deep-links are
		 * built against. Provided by CnAppRoot from `manifest.nav.forge`.
		 * Defaults to DEFAULT_FORGE when no CnAppRoot ancestor exists —
		 * a third hardcoded Codeberg default lived here, so a menu mounted
		 * standalone contradicted both the fleet default and the app it was
		 * reporting for.
		 */
		cnFeatureRequestForge: { default: () => ({ ...DEFAULT_FORGE }) },
		/**
		 * Resolver for a widget's manifest title — the AUTHORED English
		 * source string — provided by CnDashboardPage as
		 * `(widgetId) => string`. The `title` prop this component receives
		 * has already been through the host translate function
		 * — CnDashboardPage's getWidgetTitle is the display chokepoint — and
		 * may also be a user-typed customTitle in the user's own language, so
		 * it is the wrong thing to put in a bug-report title. Returns '' when
		 * no dashboard ancestor provides it (a standalone widget, a detail
		 * page) or the widget def carries no title, and the link falls back
		 * to the surface slug.
		 */
		cnWidgetTitleSource: { default: () => () => '' },
		/**
		 * Resolver for a widget's manifest type, `(widgetId) => string`,
		 * provided by CnDashboardPage. A bug report names it.
		 */
		cnWidgetTypeSource: { default: () => () => '' },
		/** The app manifest, whose `version` a report falls back on. */
		cnManifest: { default: null },
		/**
		 * App-wide documentation base URL (e.g.
		 * `https://pipelinq.conduction.nl/docs`), provided by CnAppRoot from
		 * `manifest.nav.documentationUrl`. Every widget's Documentation item
		 * is built from this base plus the widget's own `docsAnchor`, so the
		 * link lands on that widget's section rather than the docs homepage.
		 * Empty when no ancestor provides one — the host's explicit
		 * `documentationUrl` prop then has to carry the whole URL.
		 */
		cnDocumentationBaseUrl: { default: () => '' },
	},

	inheritAttrs: false,

	props: {
		/**
		 * Whether the Refresh item renders. The parent surface is
		 * responsible for any opt-out aliasing (e.g. CnWidgetWrapper's
		 * `hideRefresh`) and passes the resolved boolean here.
		 *
		 * @type {boolean}
		 */
		showRefresh: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the Request-a-feature item renders.
		 *
		 * @type {boolean}
		 */
		showRequestFeature: {
			type: Boolean,
			default: true,
		},

		/**
		 * Explicit documentation link target, opened in a new tab. Wins over
		 * the `cnDocumentationBaseUrl` + `docsAnchor` pair. Leave empty (the
		 * default) to let the menu build the per-widget deep-link itself.
		 *
		 * @type {string}
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/**
		 * This surface's own section in the app's documentation, appended to
		 * the app-wide `cnDocumentationBaseUrl`. A bare slug (`open-cases`)
		 * becomes a `#fragment`; a value starting with `/` is resolved as a
		 * path; a full `scheme://` URL is used as written. Supplying it is
		 * what makes the Documentation item land on THIS widget's section
		 * rather than the docs homepage.
		 *
		 * @type {string}
		 */
		docsAnchor: {
			type: String,
			default: '',
		},

		/**
		 * Whether the Documentation item renders. Defaults to true — the
		 * canonical trio is meant to be present on every surface; set false
		 * only where a docs link genuinely cannot exist.
		 *
		 * @type {boolean}
		 */
		showDocumentation: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the "Report a bug" item renders.
		 *
		 * @type {boolean}
		 */
		showReportBug: {
			type: Boolean,
			default: true,
		},

		/**
		 * Explicit "Report a bug" target. Empty (the default) builds a
		 * new-issue deep-link on the app's forge from the injected
		 * `cnFeatureRequestRepo` + `cnFeatureRequestForge`, pre-filled with
		 * the surface's title.
		 *
		 * @type {string}
		 */
		reportBugUrl: {
			type: String,
			default: '',
		},

		/** Pre-translated label for the Report-a-bug action. */
		reportBugLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Report a bug'),
		},

		/**
		 * Pre-translated label for the Documentation item. Defaults to the
		 * lib's translation of "Documentation".
		 */
		documentationLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Documentation'),
		},

		/**
		 * Stable id forwarded on the `@refresh` / `@request-feature`
		 * payloads (as `widgetId`) and on the `cn:widget:refresh`
		 * event-bus payload. The parent resolves it (explicit id or
		 * slugified title).
		 *
		 * @type {string}
		 */
		widgetId: {
			type: String,
			default: '',
		},

		/**
		 * Human-readable title carried on action payloads.
		 */
		title: {
			type: String,
			default: '',
		},

		/**
		 * Stable `surface` slug naming where the menu sits (e.g.
		 * `widget:<id>`, `detail:<id>`, `dashboard:<id>`). Used as the
		 * English headline fallback for both new-issue deep-links when no
		 * authored title can be recovered.
		 *
		 * @type {string}
		 */
		surface: {
			type: String,
			default: '',
		},

		/**
		 * Optional `specRef` slug. Accepted for backward compatibility with
		 * hosts that bound it for the removed in-product suggestion modal;
		 * no longer forwarded anywhere (the forge issue form asks for its
		 * own context).
		 *
		 * @type {string}
		 */
		specRef: { // eslint-disable-line vue/no-unused-properties -- published prop kept so hosts that still bind it do not leak it into $attrs
			type: String,
			default: '',
		},

		/**
		 * Whether a refresh is currently in flight. While true, the Refresh
		 * item is disabled and shows a loading spinner for exactly as long as
		 * this stays true — so the spinner reflects the real refresh time.
		 *
		 * @type {boolean}
		 */
		refreshing: {
			type: Boolean,
			default: false,
		},

		/**
		 * Event-bus channel the default Refresh handler emits on when no
		 * host listener suppresses it. Widgets use `cn:widget:refresh`;
		 * page surfaces pass `cn:page:refresh`.
		 */
		refreshChannel: {
			type: String,
			default: 'cn:widget:refresh',
		},

		/**
		 * Whether the "Customize widget" item renders, under Refresh. Off by
		 * default; CnDashboardPage turns it on for its widgets and answers the
		 * `configure` event by opening the widget form.
		 *
		 * @type {boolean}
		 */
		showConfigure: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether the "Hide widget" item renders, under "Customize widget". Off
		 * by default; CnDashboardPage turns it on and answers `hide` by hiding
		 * the layout entry.
		 *
		 * @type {boolean}
		 */
		showHide: {
			type: Boolean,
			default: false,
		},

		/** Pre-translated label for the Customize widget action. */
		configureLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Customize widget'),
		},

		/** Pre-translated label for the Hide widget action. */
		hideLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Hide widget'),
		},

		/** Pre-translated label for the Refresh action. */
		refreshLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Refresh'),
		},

		/** Pre-translated label for the Request-a-feature action. */
		requestFeatureLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Request a feature'),
		},

		/**
		 * Draw a 14px chevron after the label instead of the dots before it:
		 * the board's "Meer" menu in a detail header (DqZaak). The board look
		 * puts the icon after the label; the Nextcloud look keeps it first.
		 */
		trailingChevron: {
			type: Boolean,
			default: false,
		},

		/**
		 * Draw the trigger as its icon alone, with the label as its
		 * accessible name and tooltip: a tab strip that is short of room
		 * gives the label's width back to its tabs (CnTabsWidget).
		 *
		 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-the-actions-menu-beside-a-full-strip-gives-up-its-label
		 */
		iconOnly: {
			type: Boolean,
			default: false,
		},

		/**
		 * Where the menu opens against its trigger: NcActions' `bottom`
		 * (centred under it), or `bottom-end`, the board's "Meer" menu, whose
		 * right edge lines up with the trigger's (DqZaakMeer).
		 */
		placement: {
			type: String,
			default: 'bottom',
		},

		/** Pre-translated aria-label / tooltip for the overflow trigger. */
		actionsMenuLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Actions'),
		},

		/**
		 * How the trigger button is drawn: `tertiary` (NcActions' own default,
		 * used when empty), `secondary` for a header that wants a bordered
		 * button, as the board look's "More".
		 *
		 * @type {''|'primary'|'secondary'|'tertiary'|'tertiary-no-background'}
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-detail-header-buttons-follow-one-order
		 */
		variant: {
			type: String,
			default: '',
		},

		/**
		 * Tell the menu that `#primary-items` has content. Only needed by a
		 * host that switches every built-in item off: the menu decides whether
		 * to render at all in a computed, and a slot that fills in later (a
		 * page's actions arrive after mount) is not something a computed
		 * notices. With any built-in item showing, the menu renders anyway
		 * and this changes nothing.
		 */
		hasPrimaryItems: {
			type: Boolean,
			default: false,
		},

		/**
		 * Prefix for the `data-testid`s emitted on the menu container and
		 * its items: `<base>-actions` (container), `<base>-action-refresh`,
		 * `<base>-action-request-feature`, `<base>-action-report-bug`,
		 * `<base>-action-documentation`.
		 * Lets each host keep its own stable testids.
		 */
		testidBase: {
			type: String,
			default: 'cn-actions-menu',
		},
	},

	emits: ['refresh', 'request-feature', 'configure', 'hide'],

	data() {
		return {
			/** Whether the overflow menu is open. */
			menuOpen: false,
			/** Whether a refresh this menu started is still settling. */
			refreshPending: false,
			/** Close the menu once the host's `refreshing` falls back to false. */
			closeWhenIdle: false,
			/** The open issue report dialog's props, null while closed. */
			issueDialog: null,
		}
	},

	computed: {
		/** Whether the Refresh item spins: the host's flag or our own pending refresh. */
		refreshBusy() {
			return this.refreshing || this.refreshPending
		},

		/**
		 * Whether the group above the help items (Refresh, Customize widget,
		 * Hide widget) shows anything.
		 *
		 * @return {boolean}
		 */
		hasSurfaceGroup() {
			return this.showRefresh || this.showConfigure || this.showHide
		},

		/**
		 * Whether any of Documentation / Request a feature / Report a bug shows.
		 *
		 * @return {boolean}
		 */
		hasHelpItems() {
			return Boolean((this.showDocumentation && this.resolvedDocumentationUrl)
				|| this.showRequestFeature
				|| (this.showReportBug && this.resolvedReportBugUrl))
		},

		/**
		 * Whether the overflow `…` menu renders at all. True when at least
		 * one built-in item is visible OR the caller provided an
		 * `action-items` slot.
		 *
		 * @return {boolean}
		 */
		hasOverflowMenu() {
			if (this.hasSurfaceGroup) {
				return true
			}
			if (this.showDocumentation && this.resolvedDocumentationUrl) {
				return true
			}
			if (this.showReportBug && this.resolvedReportBugUrl) {
				return true
			}
			if (this.showRequestFeature) {
				return true
			}
			if (this.hasPrimaryItems || this.$slots['primary-items'] || this.$slots['lead-items']) {
				return true
			}
			return Boolean(this.$slots['action-items']) || Boolean(this.$slots && this.$slots['action-items'])
		},

		/**
		 * The Documentation item's target: the explicit `documentationUrl`
		 * when given, otherwise the app-wide base deep-linked with this
		 * surface's `docsAnchor`.
		 *
		 * @return {string}
		 */
		resolvedDocumentationUrl() {
			if (this.documentationUrl) {
				return this.docsAnchor
					? resolveDocsUrl(this.documentationUrl, this.docsAnchor)
					: this.documentationUrl
			}
			if (this.cnDocumentationBaseUrl) {
				return resolveDocsUrl(this.cnDocumentationBaseUrl, this.docsAnchor)
			}
			// Last resort so the item is never simply MISSING — an absent
			// Documentation entry is the defect this menu exists to prevent.
			// The fleet's convention is one docs site per app id; an app that
			// hosts its docs elsewhere sets `cnDocumentationBaseUrl` on
			// CnAppRoot, and the warning below says so.
			return resolveDocsUrl(defaultDocsBase(this.cnAppId), this.docsAnchor)
		},

		/**
		 * This surface's title AS AUTHORED, for anything that must not be
		 * localized. Asks the injected dashboard resolver for the widget's
		 * manifest source string; '' when nothing can supply one.
		 *
		 * @return {string}
		 */
		sourceTitle() {
			const resolve = this.cnWidgetTitleSource
			if (typeof resolve !== 'function' || !this.widgetId) {
				return ''
			}
			try {
				return String(resolve(this.widgetId) || '').trim()
			} catch {
				// A host resolver that throws must not take the menu with it —
				// the link degrades to the surface slug.
				return ''
			}
		},

		/**
		 * The Report-a-bug target: the explicit `reportBugUrl` when given,
		 * otherwise a new-issue deep-link on the app's forge, pre-filled with
		 * a title naming the surface the report came from.
		 *
		 * @return {string}
		 */
		resolvedReportBugUrl() {
			if (this.reportBugUrl) {
				return this.reportBugUrl
			}
			const repo = String(this.cnFeatureRequestRepo || '').trim()
			if (!repo) {
				return ''
			}
			// buildBugReportUrl owns both the host (one resolveForge for the
			// whole suggestion flow) and the bug-report issue FORM. This was
			// hand-rolled here against a local copy of the forge host map that
			// defaulted to Codeberg, so a menu mounted without a CnAppRoot sent
			// bug reports to a different host than the Request-a-feature item
			// directly above it — and it linked the BLANK issue form, so every
			// in-product report arrived with no steps, no expected/actual and
			// no severity.
			//
			// The headline must be ENGLISH: the `title` prop is already
			// translated (CnDashboardPage's getWidgetTitle is the display
			// chokepoint), so a report from a French UI read "[BUG] Activité
			// récente" and one from a Russian UI was in Cyrillic — unreadable
			// to a maintainer, even though the English msgid was sitting in the
			// manifest. `cnWidgetTitleSource` hands back that manifest string,
			// skipping any user-typed customTitle for the same reason.
			//
			// With no dashboard ancestor to ask, fall back to the surface slug
			// rather than the translated prop: a slug is English by
			// construction, and "always English" is the point. The localized
			// title is deliberately not carried in the URL at all — see
			// buildBugReportUrl for why it was dropped.
			return buildBugReportUrl(this.cnFeatureRequestForge, repo, {
				title: this.sourceTitle,
				surface: this.surface || this.widgetId,
			})
		},

		/**
		 * The Request-a-feature target: the forge's feature-request issue
		 * FORM, built exactly like resolvedReportBugUrl — same repo, same
		 * forge, same English-headline rules (see that computed for why the
		 * headline is never the translated title). Empty when no repo can
		 * be resolved, in which case the click handler warns and does
		 * nothing rather than open a broken link.
		 *
		 * @return {string}
		 */
		resolvedRequestFeatureUrl() {
			const repo = String(this.cnFeatureRequestRepo || '').trim()
			if (!repo) {
				return ''
			}
			return buildFeatureRequestUrl(this.cnFeatureRequestForge, repo, {
				title: this.sourceTitle,
				surface: this.surface || this.widgetId,
			})
		},
	},

	watch: {
		refreshing(busy) {
			if (!busy && this.closeWhenIdle) {
				this.closeWhenIdle = false
				this.menuOpen = false
			}
		},
	},

	methods: {
		/**
		 * Refresh click — emits `@refresh`, then runs the built-in default
		 * (emit on `refreshChannel`) unless a host called
		 * `event.preventDefault()` on the second handler arg. The item spins
		 * and the menu stays open until every promise handed to `waitUntil`
		 * (on the event or the bus payload) settles, or 15 s pass, and the
		 * host's `refreshing` is false; then the menu closes.
		 *
		 * @return {Promise<void>}
		 */
		async onRefreshClick() {
			if (this.refreshBusy) {
				return
			}
			const work = []
			const waitUntil = (promise) => {
				work.push(Promise.resolve(promise))
			}
			const ev = createSyntheticEvent(waitUntil)
			this.refreshPending = true
			const startedAt = Date.now()
			/**
			 * @event refresh User clicked the Refresh item. Payload:
			 * `{ widgetId, title }`. Handlers may call the second arg's
			 * `preventDefault()` to suppress the built-in default (event-bus
			 * emit on `refreshChannel`), and its `waitUntil(promise)` to keep
			 * the item spinning until that work settles.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('refresh', { widgetId: this.widgetId, title: this.title }, ev)
			if (!ev.defaultPrevented) {
				emitOnBus(this.refreshChannel, {
					widgetId: this.widgetId,
					title: this.title,
					waitUntil,
				})
			}
			let ceiling
			await Promise.race([
				Promise.allSettled(work),
				new Promise((resolve) => {
					ceiling = setTimeout(resolve, MAX_REFRESH_WAIT_MS)
				}),
			])
			clearTimeout(ceiling)
			const hold = MIN_REFRESH_SPIN_MS - (Date.now() - startedAt)
			if (hold > 0) {
				await new Promise((resolve) => setTimeout(resolve, hold))
			}
			this.refreshPending = false
			if (this.refreshing) {
				this.closeWhenIdle = true
			} else {
				this.menuOpen = false
			}
		},

		/**
		 * Customize-widget click.
		 *
		 * @return {void}
		 */
		onConfigureClick() {
			/**
			 * @event configure User chose Customize widget. The host opens the
			 * widget's settings form. Payload: `{ widgetId, title }`.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('configure', { widgetId: this.widgetId, title: this.title })
		},

		/**
		 * Hide-widget click.
		 *
		 * @return {void}
		 */
		onHideClick() {
			/**
			 * @event hide User chose Hide widget. The host hides the widget
			 * and saves its layout. Payload: `{ widgetId, title }`.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('hide', { widgetId: this.widgetId, title: this.title })
		},

		/**
		 * Request-a-feature click: emits `@request-feature`, then opens the
		 * issue report dialog unless a host called `event.preventDefault()`.
		 * With no `cnFeatureRequestRepo` this only warns.
		 *
		 * @return {void}
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-report-a-bug-and-request-a-feature-open-a-dialog-first
		 */
		onRequestFeatureClick() {
			const ev = createSyntheticEvent()
			/**
			 * @event request-feature User clicked the Request a feature
			 * item. Payload: `{ widgetId, title }`. Handlers may call the
			 * second arg's `preventDefault()` to suppress the built-in
			 * default (opening the issue report dialog).
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('request-feature', { widgetId: this.widgetId, title: this.title }, ev)
			if (ev.defaultPrevented) {
				return
			}
			if (!this.resolvedRequestFeatureUrl) {
				// eslint-disable-next-line no-console
				console.warn('[CnActionsMenu] Cannot open the feature-request form: missing cnFeatureRequestRepo inject (mount under CnAppRoot or bind a custom @request-feature listener).')
				return
			}
			this.openIssueDialog('feature')
		},

		/**
		 * Report-a-bug click: opens the issue report dialog.
		 *
		 * @return {void}
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-report-a-bug-and-request-a-feature-open-a-dialog-first
		 */
		onReportBugClick() {
			this.openIssueDialog('bug')
		},

		/**
		 * Open CnIssueReportDialog for a bug report or a feature request,
		 * with where the menu sits: app, page path without ids or query
		 * values, and the widget.
		 *
		 * @param {string} kind `bug` or `feature`.
		 * @return {void}
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-report-a-bug-and-request-a-feature-open-a-dialog-first
		 */
		openIssueDialog(kind) {
			const repo = String(this.cnFeatureRequestRepo || '').trim()
			if (!repo) {
				return
			}
			let widgetType = ''
			if (this.widgetId && typeof this.cnWidgetTypeSource === 'function') {
				try {
					widgetType = String(this.cnWidgetTypeSource(this.widgetId) || '')
				} catch {
					widgetType = ''
				}
			}
			const manifest = this.cnManifest
			this.issueDialog = {
				kind,
				repo,
				headline: this.sourceTitle || this.surface || this.widgetId,
				page: {
					appId: String(this.cnAppId || ''),
					appVersion: String((manifest && manifest.version) || ''),
					route: this.currentRoutePath(),
					widgetType,
					widgetTitle: this.sourceTitle,
					surface: this.surface || this.widgetId,
				},
			}
		},

		/**
		 * The page the menu sits on, without ids, tokens or query values: the
		 * route's name and path pattern when a router is present, else the
		 * browser path with its ids replaced.
		 *
		 * @return {string} For example `case-detail (/cases/:id)`.
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-report-a-bug-and-request-a-feature-open-a-dialog-first
		 */
		currentRoutePath() {
			const route = this.$route
			const matched = route && Array.isArray(route.matched) ? route.matched[route.matched.length - 1] : null
			if (matched && typeof matched.path === 'string' && matched.path !== '') {
				return route.name ? `${String(route.name)} (${matched.path})` : matched.path
			}
			return typeof window !== 'undefined' && window.location ? sanitizePath(window.location.pathname) : ''
		},

		/**
		 * Close the issue report dialog and give focus back to the menu trigger.
		 *
		 * @return {void}
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-report-a-bug-and-request-a-feature-open-a-dialog-first
		 */
		onIssueDialogClose() {
			this.issueDialog = null
			this.$nextTick(() => {
				const root = this.$refs.actions && this.$refs.actions.$el
				const trigger = root && typeof root.querySelector === 'function' ? root.querySelector('button') : null
				if (trigger && typeof trigger.focus === 'function') {
					trigger.focus()
				}
			})
		},
	},
}
</script>
