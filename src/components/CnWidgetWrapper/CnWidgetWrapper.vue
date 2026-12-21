<!--
  CnWidgetWrapper — Container shell around a dashboard widget.

  Provides header (icon + title), scrollable content area, and optional
  footer with action buttons. Applies style configuration for borders,
  backgrounds, and padding. The built-in overflow Actions menu (Refresh /
  Documentation / Request a feature) is delegated to the shared
  CnActionsMenu so widgets and page surfaces stay in lockstep.
-->
<template>
	<div
		class="cn-widget-wrapper"
		:class="{
			'cn-widget-wrapper--borderless': noBorder,
			'cn-widget-wrapper--flush': noPadding,
			'cn-widget-wrapper--chromeless': chromeless,
			'cn-widget-wrapper--nc-dashboard': chrome === 'nc-dashboard',
			'cn-widget-wrapper--high-contrast': highContrast,
			'cn-widget-wrapper--side-title': titleTone === 'side',
			'cn-widget-wrapper--collapsed': isCollapsed,
			'cn-widget-wrapper--single-row': singleRow,
			'cn-widget-wrapper--interactive': isInteractive,
			'cn-widget-wrapper--needs-action': needsAction,
		}"
		:data-cn-high-contrast="highContrast ? 'true' : undefined"
		:aria-busy="loading ? 'true' : undefined"
		:style="wrapperStyles">
		<!-- Header.
		     Rendered when a title earns it, or when controls that are actually
		     on screen need a home. Three conditions rather than one, and each of
		     the three is a bug this component has already shipped: gating on the
		     title alone took the Save button for an inline edit away along with
		     the doubled title; reading `showActions`, which defaults to true,
		     handed a header to every headerless KPI tile; and reading the
		     `actions` slot's mere PRESENCE gave a chromeless panel a 59px band
		     holding nothing, because `CnObjectDataWidget` provides that template
		     always and fills it only while an edit is unsaved.
		     `headerIsWorthIt()` carries the reasoning. -->
		<div v-if="headerIsWorthIt()"
			class="cn-widget-wrapper__header"
			:class="{ 'cn-widget-wrapper__header--actions-only': !titleVisible, 'cn-widget-wrapper__header--wrap': headerWrap }"
			:style="[headerStyles, titleIconStyle]">
			<!-- Title icon — left: rendered before the title group. Moved
			     INSIDE header-left so the header's `space-between` cannot pull
			     it away from the title it belongs to; header-left's `gap` is
			     what now separates icon from title (they used to touch). -->
			<div v-if="titleVisible" class="cn-widget-wrapper__header-left">
				<div v-if="$slots['title-icon'] && titleIconPosition === 'left'"
					class="cn-widget-wrapper__title-icon">
					<slot name="title-icon" />
				</div>
				<img
					v-if="iconUrl"
					:src="iconUrl"
					:alt="resolvedTitle"
					class="cn-widget-wrapper__icon">
				<span
					v-else-if="iconClass"
					:class="iconClass"
					class="cn-widget-wrapper__icon" />
				<!-- An eyebrow (`eyebrow`) is a muted line above the title:
				     "Saldo per week" above "Prognose 13 weken". -->
				<!-- A subtitle (`subtitle`) is a muted line under the title:
				     "Dit kwartaal, beslist binnen de termijn". -->
				<div v-if="resolvedEyebrow || resolvedSubtitle || headerLinkUnderTitle" class="cn-widget-wrapper__title-stack">
					<span v-if="resolvedEyebrow" class="cn-widget-wrapper__eyebrow" data-testid="cn-widget-wrapper-eyebrow">{{ resolvedEyebrow }}</span>
					<component :is="titleTag" :id="titleId" class="cn-widget-wrapper__title">
						{{ resolvedTitle }}
					</component>
					<span v-if="resolvedSubtitle" class="cn-widget-wrapper__subtitle" data-testid="cn-widget-wrapper-subtitle">{{ resolvedSubtitle }}</span>
					<!-- `headerLink.placement: "title"`: the link under the title
					     instead of among the actions (DqDashboard "Alles bekijken"). -->
					<component
						:is="headerLinkTag"
						v-if="headerLinkUnderTitle"
						class="cn-widget-wrapper__header-link cn-widget-wrapper__header-link--under-title"
						data-testid="cn-widget-wrapper-header-link"
						v-bind="headerLinkAttrs">
						{{ headerLinkLabel }}
					</component>
				</div>
				<component :is="titleTag"
					v-else
					:id="titleId"
					class="cn-widget-wrapper__title">
					{{ resolvedTitle }}
				</component>
				<!-- @slot title-meta Rendered inside the header's left group,
				     after the title and before the spacer. Use for small
				     contextual chips (e.g. a date-range badge on chart
				     widgets). Kept inside header-left so the chip sits next
				     to the title rather than floating right next to the
				     actions menu. -->
				<div v-if="$slots['title-meta']" class="cn-widget-wrapper__title-meta">
					<slot name="title-meta" />
				</div>
			</div>
			<!-- `showActions` gates the overflow MENU, not the slot beside it.
			     It used to gate both, so a caller who switched the menu off
			     also lost the Save button for an inline edit, silently. -->
			<div v-if="actionsAreVisible()" class="cn-widget-wrapper__actions">
				<!-- One text link in the header (`headerLink`): "All deadlines",
				     "To the board". A route is a router link, an href a plain
				     anchor. Sits before the slot and the overflow menu. -->
				<!-- `headerLink.lead`: plain text right before the link
				     ("Ruud Hofstede is teamleider · "). -->
				<span
					v-if="headerLinkInActions && headerLinkLead"
					class="cn-widget-wrapper__header-link-lead"
					data-testid="cn-widget-wrapper-header-link-lead">{{ headerLinkLead }}</span>
				<component
					:is="headerLinkTag"
					v-if="headerLinkInActions"
					class="cn-widget-wrapper__header-link"
					data-testid="cn-widget-wrapper-header-link"
					v-bind="headerLinkAttrs">
					{{ headerLinkLabel }}
				</component>
				<!-- The widget's manifest `headerActions`, provided by the
				     detail host and drawn by the outermost card only. -->
				<CnWidgetHeaderActionButtons v-if="declaredHeaderActions.length > 0" :actions="declaredHeaderActions" />
				<!-- @slot actions Custom action buttons rendered before the
				     built-in overflow menu. -->
				<slot name="actions" />
				<!-- `collapsible`: a chevron that folds the card to its header.
				     The host keeps the state (`collapsed`) and hears the toggle. -->
				<button
					v-if="collapsible"
					type="button"
					class="cn-widget-wrapper__collapse"
					data-testid="cn-widget-wrapper-collapse"
					:aria-expanded="collapsed ? 'false' : 'true'"
					:aria-controls="contentId"
					:aria-label="collapsed ? resolvedExpandLabel : resolvedCollapseLabel"
					:title="collapsed ? resolvedExpandLabel : resolvedCollapseLabel"
					@click="onToggleCollapse">
					<ChevronDown v-if="collapsed" :size="20" />
					<ChevronUp v-else :size="20" />
				</button>
				<CnActionsMenu
					v-if="showActions"
					:showRefresh="effectiveShowRefresh"
					:showRequestFeature="effectiveShowRequestFeature"
					:showReportBug="showReportBug"
					:showDocumentation="showDocumentation"
					:documentationUrl="documentationUrl"
					:docsAnchor="docsAnchor"
					:reportBugUrl="reportBugUrl"
					:documentationLabel="documentationLabel"
					:refreshLabel="refreshLabel"
					:requestFeatureLabel="requestFeatureLabel"
					:actionsMenuLabel="effectiveActionsMenuLabel"
					:refreshing="refreshing"
					:widgetId="resolvedWidgetId"
					:title="displayTitle"
					:surface="`widget:${resolvedWidgetId}`"
					:specRef="specRef"
					refreshChannel="cn:widget:refresh"
					testidBase="cn-widget-wrapper"
					:showConfigure="showConfigure"
					:showHide="showHide"
					@refresh="onActionsRefresh"
					@requestFeature="onActionsRequestFeature"
					@configure="onActionsConfigure"
					@hide="onActionsHide">
					<!-- @slot action-items Additional NcActionButton-family
					     items rendered inside the overflow menu, after the
					     built-in Refresh / Documentation / Request-a-feature
					     group. -->
					<!-- The widget's own actions (manifest `menuActions`, resolved
					     by the host) lead the menu, followed by one separator. -->
					<template v-if="resolvedMenuActions.length" #primary-items>
						<NcActionButton
							v-for="entry in resolvedMenuActions"
							:key="entry.key"
							:data-testid="`cn-widget-wrapper-menu-action-${entry.key}`"
							:closeAfterClick="true"
							@click="entry.run()">
							<template v-if="entry.icon" #icon>
								<CnIcon :name="entry.icon" :size="20" />
							</template>
							{{ entry.label }}
						</NcActionButton>
						<NcActionSeparator />
					</template>
					<template v-if="hasActionItemsSlot" #action-items>
						<slot name="action-items" />
					</template>
				</CnActionsMenu>
			</div>
			<!-- Title icon — right: rendered after actions, far right -->
			<div v-if="$slots['title-icon'] && titleIconPosition === 'right'"
				class="cn-widget-wrapper__title-icon">
				<slot name="title-icon" />
			</div>
		</div>

		<!-- Headerless meta (e.g. a KPI date chip on a flush card). When the
		     header is hidden but a `title-meta` chip is provided, float it in the
		     top-right corner over the content instead of dropping it — so a
		     compact flush KPI tile can carry a date-range chip without growing a
		     full header bar. -->
		<div
			v-if="!titleVisible && $slots['title-meta']"
			class="cn-widget-wrapper__floating-meta">
			<slot name="title-meta" />
		</div>

		<!-- Content -->
		<!--
		  The content area is `overflow: auto`, so it can become a scrollable
		  region. WCAG 2.1.1 (Keyboard) requires scrollable regions to be
		  keyboard-focusable so keyboard-only users can scroll them, and 4.1.2
		  requires an accessible name. We expose it as a labelled region and
		  give it tabindex="0". When the header (and its title) is hidden we
		  fall back to an explicit aria-label from the widget title so the
		  region is never anonymous.
		-->
		<div
			v-show="!isCollapsed"
			:id="contentId"
			class="cn-widget-wrapper__content"
			:class="{ 'cn-widget-wrapper__content--loading': loading }"
			:style="loading ? loadingMinHeight : null"
			tabindex="0"
			role="region"
			:aria-labelledby="titleVisible ? titleId : null"
			:aria-label="titleVisible ? null : resolvedTitle">
			<!-- While the widget loads its first content (`loading`), its declared
			     placeholder lies over the content area. The slot stays mounted
			     underneath under `visibility: hidden` (out of sight and out of
			     the accessibility tree, still laid out), because the renderer in
			     it is what fetches: an unmounted renderer never finishes loading
			     (widget-placeholder-shape D6). No status of its own: the page
			     announces loading once (D8). -->
			<div v-if="loading" class="cn-widget-wrapper__placeholder" data-testid="cn-widget-wrapper-placeholder">
				<CnWidgetPlaceholder :shape="resolvedPlaceholder.shape" :count="resolvedPlaceholder.count" />
			</div>
			<!-- @slot notice The card's state banners, above the body (R1).
			     Defaults to the `notices` prop, else the notices the detail
			     host provides for the widget. -->
			<div v-if="$slots.notice || cardNotices.list.length > 0" class="cn-widget-wrapper__notices">
				<slot name="notice">
					<CnCardNotices
						:notices="cardNotices.list"
						:objectData="cardNotices.object"
						:objectId="cardNotices.objectId"
						@noticeAction="(entry, notice) => $emit('notice-action', entry, notice)"
						@noticeDismiss="onNoticeDismiss" />
				</slot>
			</div>
			<slot />
		</div>

		<!-- `headerLink.placement: "footer"`: the link at the foot of the card,
		     under a rule (LpDemo "Mail openen", LpVandaag "Agenda openen"). -->
		<div v-if="!isCollapsed && headerLinkInFooter" class="cn-widget-wrapper__link-footer">
			<component
				:is="headerLinkTag"
				class="cn-widget-wrapper__header-link cn-widget-wrapper__header-link--footer"
				data-testid="cn-widget-wrapper-header-link"
				v-bind="headerLinkAttrs">
				{{ headerLinkLabel }}
			</component>
		</div>

		<!-- Footer -->
		<div v-if="!isCollapsed && ($slots.footer || (buttons && buttons.length > 0))" class="cn-widget-wrapper__footer">
			<slot name="footer">
				<a
					v-for="button in buttons"
					:key="button.link"
					:href="button.link"
					class="cn-widget-wrapper__footer-link">
					{{ button.text }}
				</a>
			</slot>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionSeparator } from '@nextcloud/vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import ChevronUp from 'vue-material-design-icons/ChevronUp.vue'
import CnCardNotices from '../CnCardNotices/CnCardNotices.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import CnWidgetHeaderActionButtons from './CnWidgetHeaderActionButtons.vue'
import { normalizeLook } from '../../composables/useLook.js'
import { WIDGET_NOTICES } from '../../utils/cardNotices.js'
import { headerLinkTarget } from '../../utils/contentHeaderLink.js'
import { DEFAULT_HEADING_LEVEL, HEADING_LEVEL, headingTag, resolveHeadingLevel } from '../../utils/headingLevel.js'
import { normalizeWidgetPlaceholder } from '../../utils/resolveWidgetPlaceholder.js'
import { slotRenders } from '../../utils/slotContent.js'
import { WIDGET_HEADER_ACTIONS } from '../../utils/widgetHeaderActions.js'
import { readWidgetReaderLanguage, resolveWidgetText, WIDGET_READER_LANGUAGE } from '../../utils/widgetText.js'
import { CnActionsMenu } from '../CnActionsMenu/index.js'
import { CnIcon } from '../CnIcon/index.js'

/**
 * CnWidgetWrapper — Widget container with header, content, and footer.
 *
 * ```vue
 * <CnWidgetWrapper title="My Cases" :icon-url="casesIconUrl">
 *   <MyCasesChart :data="chartData" />
 * </CnWidgetWrapper>
 * ```
 *
 * With NC widget object
 * ```vue
 * <CnWidgetWrapper
 *   :title="widget.title"
 *   :icon-url="widget.iconUrl"
 *   :icon-class="widget.iconClass"
 *   :documentation-url="widget.documentationUrl"
 *   :buttons="widget.buttons">
 *   <CnWidgetRenderer :widget="widget" />
 * </CnWidgetWrapper>
 * ```
 */
/**
 * Semantic variant → CSS colour token for the widget header icon. Tokens
 * only — the nldesign app themes by overriding the Nextcloud variables, so a
 * literal hex here would ignore government theming entirely (ADR-062 / NL
 * Design System).
 *
 * @type {Record<string, string>}
 */
const TITLE_ICON_VARIANT_COLORS = {
	primary: 'var(--color-primary-element)',
	success: 'var(--color-success)',
	warning: 'var(--color-warning)',
	error: 'var(--color-element-error, var(--color-error))',
	info: 'var(--color-info, var(--color-primary-element))',
	neutral: 'var(--color-text-maxcontrast)',
}

/**
 * The `--cn-*` custom properties of a styleConfig.cssVars map: the wrapper's
 * own `--cn-widget-*` and the hooks of the widget inside it (e.g.
 * `--cn-links-widget-badge-background`). Other names, non-scalar values and
 * values that load a resource are dropped.
 *
 * @param {object} vars name to value
 * @return {object} style bindings
 */
function widgetCssVars(vars) {
	const out = {}
	if (!vars || typeof vars !== 'object' || Array.isArray(vars)) {
		return out
	}
	for (const [name, value] of Object.entries(vars)) {
		if (!/^--cn-[a-z0-9-]+$/.test(name)) {
			continue
		}
		if (typeof value !== 'string' && typeof value !== 'number') {
			continue
		}
		const text = String(value).trim()
		if (text === '' || /url\(|expression\(|[;{}]/i.test(text)) {
			continue
		}
		out[name] = text
	}
	return out
}

export default {
	name: 'CnWidgetWrapper',

	components: {
		ChevronDown,
		ChevronUp,
		CnActionsMenu,
		CnCardNotices,
		CnIcon,
		NcActionButton,
		NcActionSeparator,
		CnWidgetHeaderActionButtons,
		CnWidgetPlaceholder,
	},

	/**
	 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-card-draws-its-notices-at-the-top
	 */
	provide() {
		return {
			/**
			 * Whether this card draws a title row, so a widget inside it can
			 * leave out a heading of its own (nc-widget-header).
			 *
			 * @return {boolean}
			 */
			cnWidgetTitled: () => this.titleVisible && Boolean(this.displayTitle),
			// A card inside this one does not draw the widget's header actions again.
			[WIDGET_HEADER_ACTIONS]: null,
			// Nor its notices.
			[WIDGET_NOTICES]: null,
			// A titled card is a heading; a card inside it is one level deeper.
			[HEADING_LEVEL]: () => resolveHeadingLevel(this.cnHeadingLevel) + (this.titleVisible ? 1 : 0),
			/**
			 * Lets the widget inside hand its see-all link to this card, which
			 * draws it centred in the footer; an explicit `headerLink` wins.
			 *
			 * @param {object|null} link `{ label, route?, params?, query?, href? }`, or null to drop it
			 * @return {void}
			 */
			cnWidgetFooterLink: (link) => {
				this.providedFooterLink = link && typeof link === 'object' && link.label ? link : null
			},

			/**
			 * Lets the widget inside hand actions to this card's ⋯ menu (an
			 * object list's Add with `content.addPlacement: "menu"`), listed
			 * after the manifest `menuActions`.
			 *
			 * @param {Array<object>|null} list `[{ key, label, icon?, run }]`, or null to drop them
			 * @return {void}
			 */
			cnWidgetMenuActions: (list) => {
				this.providedMenuActions = Array.isArray(list) ? list : []
			},
		}
	},

	inject: {
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored widget title is run through it so the card
		 * heading follows the user's language. Defaults to an identity
		 * function so an untranslated key renders as itself.
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * The widget's manifest `headerActions`, resolved and provided by
		 * the detail host (a ref or an array of `{ key, label, icon,
		 * variant, run }`). Null inside another card.
		 */
		cnWidgetHeaderActions: { from: WIDGET_HEADER_ACTIONS, default: null },
		/**
		 * The widget's notices, provided by the detail host (a ref of
		 * `{ list, object, objectId, dismiss }`). Null inside another card.
		 */
		cnWidgetNotices: { from: WIDGET_NOTICES, default: null },
		/** The title's heading level, from the page or the card around this one (utils/headingLevel.js). */
		cnHeadingLevel: { from: HEADING_LEVEL, default: DEFAULT_HEADING_LEVEL },
		/** The app's look; the outline level applies in the board look only, the Nextcloud look keeps h3. */
		cnLook: { default: 'nextcloud' },
		/** The reader's language and the dashboard's primary language, from the host. */
		cnWidgetReaderLanguage: { from: WIDGET_READER_LANGUAGE, default: null },
	},

	props: {
		/** Widget title: a plain string or a language map `{ nl, en }`. */
		title: {
			type: [String, Object],
			default: () => t('nextcloud-vue', 'Widget'),
		},

		/**
		 * A short muted line above the title ("Saldo per week" above
		 * "Prognose 13 weken"), through the host translate. Empty draws none.
		 */
		eyebrow: {
			type: String,
			default: '',
		},

		/**
		 * A muted line under the title, such as the period a chart covers.
		 * Run through the host translate function. Empty draws none.
		 *
		 * @spec openspec/specs/page-header/spec.md#requirement-a-dashboard-widget-card-can-carry-a-line-under-its-title
		 */
		subtitle: {
			type: String,
			default: '',
		},

		/**
		 * Let the header actions drop under a title block that fills the
		 * row, instead of squeezing it (widget `headerWrap`).
		 */
		headerWrap: {
			type: Boolean,
			default: false,
		},

		/**
		 * Lay the card out as one row: the title group, then the body, then the
		 * header actions (header link, menu) at the end. For a strip such as a
		 * team bar: title, presence line, initials, link (widget `singleRow`).
		 */
		singleRow: {
			type: Boolean,
			default: false,
		},

		/** Whether to show the header with title */
		showTitle: {
			type: Boolean,
			default: true,
		},

		/**
		 * Chrome variant for the wrapper card.
		 * - `'default'` — the library's own card chrome (opaque background,
		 *   1px border, compact header).
		 * - `'nc-dashboard'` — matches the native Nextcloud Dashboard panel
		 *   using the same design tokens: translucent background
		 *   (`--color-main-background-blur`; no backdrop blur of its own,
		 *   `--cn-widget-backdrop-filter` adds one),
		 *   `--border-radius-container-large` corners, no border/shadow, a 16px
		 *   header with a 20px/700 title and 32px leading icon, and content
		 *   inset 16px on the sides + bottom. `styleConfig` overrides still
		 *   layer on top so a user can customise any token.
		 *
		 * @type {'default'|'nc-dashboard'}
		 */
		chrome: {
			type: String,
			default: 'default',
			validator: (v) => ['default', 'nc-dashboard'].includes(v),
		},

		/**
		 * The card holds something that needs the reader's action (a task past
		 * due, unread mail). Adds `cn-widget-wrapper--needs-action`, the hook a
		 * theme draws its attention mark on (the Conduction look's orange
		 * hex). Purely visual: say the reason in the card's own content too.
		 */
		needsAction: {
			type: Boolean,
			default: false,
		},

		/**
		 * Remove border and background — makes the wrapper transparent.
		 * Useful for widgets that are self-contained cards (e.g. CnStatsBlock).
		 */
		borderless: {
			type: Boolean,
			default: false,
		},

		/**
		 * Remove content padding — allows content to go edge-to-edge.
		 * Useful for list-style widgets where items should span the full width.
		 */
		flush: {
			type: Boolean,
			default: false,
		},

		/**
		 * Draw NO card of this widget's own: no border, no background, no
		 * content padding, no title row and no header divider. For a surface
		 * that already supplies the card and the heading — a tab panel being
		 * the case that matters, where a nested card repeats both.
		 *
		 * The wrapper ELEMENT still renders. That is the contract, not an
		 * oversight: `CnObjectDataWidget` measures its overflow against
		 * `.cn-widget-wrapper__content` (`closest()` plus a ResizeObserver on
		 * that node), `src/css/table.css` gives a table inside it its
		 * edge-to-edge treatment, and `src/css/detail-page.css` and
		 * `dashboard.css` size their content areas through it. Dropping the
		 * node would take all of that out silently — `closest()` returning
		 * null reads as "nothing overflows", never as an error.
		 *
		 * Controls in the `actions` slot are NOT chrome and keep their header:
		 * the Save button that commits an inline edit lives there, and a panel
		 * that hides it is silently unsaveable.
		 *
		 * `chromeless` is what an integration provider already asks for through
		 * `CnDetailWidgetHost` (`bareWidget`), so this is the same word for the
		 * same thing on every path into the wrapper.
		 */
		chromeless: {
			type: Boolean,
			default: false,
		},

		/** Icon URL (image) */
		iconUrl: {
			type: String,
			default: null,
		},

		/** Icon CSS class (e.g., Nextcloud icon class) */
		iconClass: {
			type: String,
			default: null,
		},

		/**
		 * Position of the title-icon slot in the header.
		 * 'left' places it before the title; 'right' places it after the actions.
		 */
		titleIconPosition: {
			type: String,
			default: 'right',
			validator: (v) => ['left', 'right'].includes(v),
		},

		/**
		 * Explicit CSS colour for the header icon. Overrides `titleIconVariant`.
		 * Must be a CSS custom property or a theme token — never a literal hex
		 * (NL Design System: the nldesign app re-themes by overriding the
		 * Nextcloud variables, and a hardcoded colour ignores that).
		 *
		 * @type {string}
		 */
		titleIconColor: {
			type: String,
			default: null,
		},

		/**
		 * Semantic colour for the header icon. Every widget's icon is
		 * coloured — `primary` (the theme colour) is the default, and a
		 * widget whose subject already carries a semantic meaning names it
		 * here so the icon says so at a glance (a Depublished list is
		 * `error`, a Concepts list `warning`, a Published list `success`).
		 *
		 * @type {'primary'|'success'|'warning'|'error'|'info'|'neutral'}
		 */
		titleIconVariant: {
			type: String,
			default: 'primary',
			validator: (v) => ['primary', 'success', 'warning', 'error', 'info', 'neutral'].includes(v),
		},

		/** Footer action buttons: [{ text, link }] */
		buttons: {
			type: Array,
			default: () => [],
		},

		/**
		 * The title's tone: `side` titles the card as a side card in the
		 * board look (a 15px muted heading), for a card in a page's right
		 * column. Manifest: `titleTone` on the widget definition.
		 *
		 * @spec openspec/specs/widget-side-title-tone/spec.md#requirement-a-widget-can-be-titled-as-a-side-card
		 */
		titleTone: {
			type: String,
			default: '',
		},

		/**
		 * Resolved header buttons, `[{ key, label, icon, variant, run }]`,
		 * from a host that draws several cards and cannot provide them per
		 * card (CnDashboardPage). A detail host's provided list wins.
		 *
		 * @spec openspec/specs/dashboard-widget-header-actions/spec.md#requirement-a-dashboard-card-draws-its-widgets-header-actions
		 */
		headerActions: {
			type: Array,
			default: () => [],
		},

		/**
		 * The widget's own actions for the top of its ⋯ menu, resolved by the
		 * host from the manifest `menuActions` (`resolveWidgetHeaderActions(widget,
		 * context, 'menuActions')`): `[{ key, label, icon, run }]`. Drawn first,
		 * followed by one separator; an empty list draws neither.
		 *
		 * @type {Array<{key: string, label: string, icon: string, run: () => unknown}>}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
		 */
		menuActions: {
			type: Array,
			default: () => [],
		},

		/**
		 * The card's state banners, drawn at the top of the body (R1): each a
		 * `notice` content (`{ variant, role?, layout?, title?, text,
		 * actions?, dismissible?, visibleWhen? }`). A detail host's provided
		 * notices come after these.
		 *
		 * @type {Array<object>}
		 */
		notices: {
			type: Array,
			default: () => [],
		},

		/**
		 * One text link in the header's actions group, before the overflow
		 * menu: `{ label, route?, params?, query?, href?, lead? }`; `lead` is
		 * plain text drawn right before the link. A `route` is a
		 * named router link (needs a router), an `href` a plain anchor. The
		 * label goes through the host translate function. Null (the
		 * default) draws nothing. Manifest: `headerLink` on the widget
		 * definition or its layout entry.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-widget-header-carries-a-text-link
		 * @type {{label: string, route?: string, params?: object, query?: object, href?: string, lead?: string}|null}
		 */
		headerLink: {
			type: Object,
			default: null,
		},

		/**
		 * Whether the header's overflow action menu (Refresh / Documentation /
		 * Request-a-feature + any `#action-items`) renders. Shown by default;
		 * set `false` for compact surfaces — e.g. a KPI tile whose only header
		 * affordance is a date chip — to drop the menu and free header width.
		 */
		showActions: {
			type: Boolean,
			default: true,
		},

		/**
		 * Style configuration for the wrapper.
		 *
		 * `cssVars` sets `--cn-*` custom properties on this one widget (other
		 * names are ignored): the wrapper's `--cn-widget-*` and the hooks of the
		 * widget inside it, e.g. `{ '--cn-widget-accent-color': 'var(--color-error)' }`
		 * or `{ '--cn-links-widget-badge-background': 'var(--color-warning)' }`.
		 *
		 * @type {{ backgroundColor: string, borderStyle: string, borderWidth: number, borderColor: string, borderRadius: number, padding: { top: number, right: number, bottom: number, left: number }, cssVars: {[name: string]: (string|number)} }}
		 */
		styleConfig: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Hide the built-in Refresh item from the overflow action menu.
		 * The Refresh item is shown by default — set this when the widget
		 * has no refreshable data source (e.g. a static tile). Alias for
		 * the inverse `:show-refresh="false"`; either form opts out.
		 */
		hideRefresh: {
			type: Boolean,
			default: false,
		},

		/**
		 * Hide the built-in Request-a-feature item from the overflow
		 * action menu. Shown by default; set when the consuming app has
		 * no public issue tracker to link out to. Alias for the inverse
		 * `:show-request-feature="false"`; either form opts out.
		 */
		hideRequestFeature: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether to show the built-in Refresh item. Tri-state:
		 * - `true` / `false` — force the action on or off.
		 * - `null` (the default) — **auto**: show the action only when a
		 *   parent has attached an `@refresh` listener (i.e. something will
		 *   actually handle the refresh). This keeps widgets that can't
		 *   refresh — e.g. a prop-driven `CnObjectDataWidget` — from showing
		 *   a dead button. Widgets that refresh themselves via the
		 *   `cn:widget:refresh` event bus (with no `@refresh` listener)
		 *   should set `:show-refresh="true"` explicitly.
		 *
		 * `hideRefresh` (or `:show-refresh="false"`) always wins.
		 *
		 * @type {boolean|null}
		 */
		showRefresh: {
			type: Boolean,
			default: null,
		},

		/**
		 * Inverse of `hideRequestFeature`. Defaults to `true` so the
		 * action renders. Set `:show-request-feature="false"` to hide it.
		 * Either flag hides the action.
		 *
		 * @type {boolean}
		 */
		showRequestFeature: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the ⋯ menu offers "Customize widget" (emits `configure`).
		 * Off by default; CnDashboardPage turns it on for its widgets.
		 *
		 * @type {boolean}
		 */
		showConfigure: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether the ⋯ menu offers "Hide widget" (emits `hide`). Off by
		 * default; CnDashboardPage turns it on for its widgets.
		 *
		 * @type {boolean}
		 */
		showHide: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether the built-in "Report a bug" item renders. On by default —
		 * the trio Request a feature / Report a bug / Documentation is the
		 * contract for every widget; this exists for the rare surface that
		 * must suppress one deliberately.
		 *
		 * @type {boolean}
		 */
		showReportBug: {
			type: Boolean,
			default: true,
		},

		/**
		 * Whether the built-in "Documentation" item renders. On by default,
		 * for the same reason as `showReportBug`. The item's target is
		 * resolved by the shared menu (see `docsAnchor`), so leaving it on
		 * costs the host nothing.
		 *
		 * @type {boolean}
		 */
		showDocumentation: {
			type: Boolean,
			default: true,
		},

		/**
		 * Explicit documentation link for this widget, opened in a new tab.
		 * Usually unnecessary: leave it empty and set `docsAnchor` instead,
		 * so the link is built from the app-wide documentation base and
		 * lands on this widget's own section.
		 *
		 * @type {string}
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/**
		 * Optional pre-translated label for the Documentation action.
		 * Defaults to the lib's translation of "Documentation".
		 */
		documentationLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Documentation'),
		},

		/**
		 * Widget id for the built-in default Refresh / Request-a-feature
		 * handlers (B2). Forwarded as the `surface: "widget:<id>"` value
		 * on the Actions menu (the English headline fallback for its forge
		 * deep-links) AND as the `widgetId` field on the
		 * `cn:widget:refresh` event-bus payload. When unset, the wrapper
		 * falls back to a slugified `displayTitle`, which works but is
		 * less stable than an explicit id.
		 *
		 * @type {string}
		 */
		widgetId: {
			type: String,
			default: '',
		},

		/**
		 * This widget's own section in the app's documentation, appended to
		 * the app-wide documentation base URL (provided by CnAppRoot) to build
		 * the Actions menu's Documentation deep-link. A bare slug becomes a
		 * `#fragment`. Supply it per widget type — without it the item still
		 * renders, but lands on the docs homepage rather than this widget.
		 *
		 * @type {string}
		 */
		docsAnchor: {
			type: String,
			default: '',
		},

		/**
		 * Explicit "Report a bug" target for the Actions menu. Empty (the
		 * default) builds a new-issue deep-link on the app's own forge.
		 *
		 * @type {string}
		 */
		reportBugUrl: {
			type: String,
			default: '',
		},

		/**
		 * Declares that this widget wants a high contrast treatment. The flag
		 * reaches the theme as `data-cn-high-contrast` and a `--high-contrast`
		 * class; the component picks no colour of its own (ADR-003). A theme
		 * that says nothing about the flag renders the widget unchanged.
		 *
		 * @type {boolean}
		 */
		highContrast: {
			type: Boolean,
			default: false,
		},

		/**
		 * Optional `specRef` slug, forwarded to the Actions menu. Accepted
		 * for backward compatibility with the removed in-product suggestion
		 * modal; the forge issue form asks for its own context.
		 *
		 * @type {string}
		 */
		specRef: {
			type: String,
			default: '',
		},

		/**
		 * Whether a refresh is currently in flight. When bound by the host
		 * (e.g. `:refreshing="loading"` around its refetch), the Refresh
		 * item is disabled and shows a loading spinner for exactly as long
		 * as this stays true — so the spinner reflects the real refresh time.
		 *
		 * @type {boolean}
		 */
		refreshing: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether the widget is loading its first content. While true the
		 * wrapper draws the `placeholder` shape over its content area, keeps
		 * the slot mounted but hidden, and carries `aria-busy="true"`. A
		 * refresh after the first load is not a load: use `refreshing`.
		 *
		 * @type {boolean}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/tasks.md#task-5
		 */
		loading: {
			type: Boolean,
			default: false,
		},

		/**
		 * The shape to wait in while `loading`: `rows`, `lines`, `block`,
		 * `tiles`, `counter` or `heading`, or `{ shape, count }`. A host passes
		 * what `resolveWidgetPlaceholder()` returns; an invalid value waits in
		 * rows.
		 *
		 * @type {string|object}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/tasks.md#task-5
		 */
		placeholder: {
			type: [String, Object],
			default: 'rows',
		},

		/**
		 * Optional pre-translated label for the Refresh action. Defaults
		 * to the lib's translation of "Refresh" so callers usually don't
		 * need to set this.
		 */
		refreshLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Refresh'),
		},

		/**
		 * Optional pre-translated label for the Request-a-feature action.
		 * Defaults to the lib's translation of "Request a feature".
		 */
		requestFeatureLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Request a feature'),
		},

		/**
		 * Draws the shared hover and focus edge on the card: for a widget
		 * whose rows or body act. A card with a header link, a clickable stat
		 * card or linked table rows gets it without this prop.
		 */
		interactive: {
			type: Boolean,
			default: false,
		},

		/**
		 * Pre-translated aria-label / tooltip for the overflow menu
		 * trigger. Empty (the default) reads "Actions for {title}", or
		 * "Actions" for a card without a title.
		 */
		actionsMenuLabel: {
			type: String,
			default: '',
		},

		/**
		 * Translate function. Falls back to the injected `cnTranslate`,
		 * which itself defaults to an identity function.
		 *
		 * @type {((key: string) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},

		/**
		 * Draw a chevron in the header that folds the card to its header
		 * (widget definition `collapsible: true`). The host owns the state:
		 * it passes `collapsed` and hears `toggle-collapse`.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-can-fold-to-its-header
		 * @type {boolean}
		 */
		collapsible: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether a `collapsible` card is folded: only its header shows.
		 * Ignored without `collapsible`.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-can-fold-to-its-header
		 * @type {boolean}
		 */
		collapsed: {
			type: Boolean,
			default: false,
		},

		/** Pre-translated label of the chevron on an open card. */
		collapseLabel: {
			type: String,
			default: '',
		},

		/** Pre-translated label of the chevron on a folded card. */
		expandLabel: {
			type: String,
			default: '',
		},
	},

	emits: ['refresh', 'request-feature', 'configure', 'hide', 'notice-action', 'notice-dismiss', 'toggle-collapse'],

	data() {
		return {
			titleIdSuffix: '',
			// The see-all link a widget inside hands up (`cnWidgetFooterLink`).
			providedFooterLink: null,
			// The menu actions a widget inside hands up (`cnWidgetMenuActions`).
			providedMenuActions: [],
		}
	},

	computed: {
		/**
		 * The `placeholder` prop as `{ shape, count }`; an invalid value is rows.
		 *
		 * @return {{shape: string, count: (number|null)}}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/tasks.md#task-5
		 */
		resolvedPlaceholder() {
			const declared = normalizeWidgetPlaceholder(this.placeholder) ?? { shape: 'rows' }
			return { shape: declared.shape, count: declared.count ?? null }
		},

		/**
		 * While loading, the content area is at least as tall as the rows or
		 * lines its placeholder draws (the declared count, else one), so a card
		 * that sizes to its content shows them instead of collapsing to nothing.
		 *
		 * @return {object|null} A `min-height` style, or null for the other shapes.
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-row-variants/tasks.md#task-6
		 */
		loadingMinHeight() {
			const { shape, count } = this.resolvedPlaceholder
			const pitch = ['rows', 'dated', 'marked', 'timed'].includes(shape) ? 44 : (shape === 'lines' ? 24 : 0)
			if (pitch === 0) {
				return null
			}
			// N items 12 px apart, plus the placeholder's 16 px padding on both ends.
			return { minHeight: `${(count || 1) * pitch - 12 + 32}px` }
		},

		/**
		 * The provided header actions, unwrapped.
		 *
		 * @return {Array<object>} The buttons, or none.
		 * @spec openspec/specs/widget-header-actions/spec.md#requirement-the-card-that-titles-a-widget-draws-its-header-actions
		 */
		/**
		 * The notices this card draws: its own, then the detail host's.
		 *
		 * @return {{list: Array<object>, object: object|null, objectId: string|number}} The notices and the record they read.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-card-draws-its-notices-at-the-top
		 */
		cardNotices() {
			const provided = this.cnWidgetNotices
			const host = provided && typeof provided === 'object' && 'value' in provided ? provided.value : provided
			const own = Array.isArray(this.notices) ? this.notices : []
			const hosted = host && Array.isArray(host.list) ? host.list : []
			return { list: [...own, ...hosted], object: (host && host.object) || null, objectId: (host && host.objectId) || '' }
		},

		declaredHeaderActions() {
			const provided = this.cnWidgetHeaderActions
			const list = provided && typeof provided === 'object' && 'value' in provided ? provided.value : provided
			if (Array.isArray(list) && list.length > 0) {
				return list
			}
			return Array.isArray(this.headerActions) ? this.headerActions : []
		},

		/**
		 * The menu actions that can run: a label and a run function each.
		 *
		 * @return {Array<object>}
		 */
		resolvedMenuActions() {
			return [...(Array.isArray(this.menuActions) ? this.menuActions : []), ...this.providedMenuActions]
				.filter((entry) => entry && typeof entry.label === 'string' && entry.label !== '' && typeof entry.run === 'function')
		},

		/**
		 * The title as text: a language map resolves to the reader's language.
		 *
		 * @return {string}
		 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-one-resolver-for-every-renderer-req-twt-005
		 */
		titleText() {
			const { language, primary } = readWidgetReaderLanguage(this.cnWidgetReaderLanguage)
			return resolveWidgetText(this.title, language, primary)
		},

		displayTitle() {
			return this.titleText || 'Widget'
		},

		/**
		 * The header's icon colour, published as ONE custom property on the
		 * header rather than an inline `color` repeated on each icon element.
		 * Everything under the header — the icon-class span, the `title-icon`
		 * slot's content, an SVG inside it — inherits from that single
		 * declaration, so the icon and any decoration around it cannot end up
		 * different colours.
		 *
		 * `titleIconColor` wins when the host set one; otherwise the
		 * `titleIconVariant` token does, which is why EVERY widget icon is
		 * coloured and not just the ones an app remembered to configure. Every
		 * value is a CSS variable, so the nldesign app's overrides re-theme
		 * them for free (NL Design System).
		 *
		 * @return {object} A style object declaring `--cn-widget-icon-color`.
		 */
		titleIconStyle() {
			return {
				'--cn-widget-icon-color': this.titleIconColor
					|| TITLE_ICON_VARIANT_COLORS[this.titleIconVariant]
					|| TITLE_ICON_VARIANT_COLORS.primary,
			}
		},

		/**
		 * Effective translate function: the explicit `translate` prop when
		 * given, else the injected `cnTranslate` (identity by default).
		 *
		 * @return {(key: string) => string}
		 */
		effectiveTranslate() {
			return this.translate ?? this.cnTranslate
		},

		/**
		 * The header link's tag: `router-link` for a route (when a router is
		 * mounted), `a` for an href, '' when there is no usable link.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-widget-header-carries-a-text-link
		 * @return {string}
		 */
		/**
		 * The link the card draws: its own `headerLink`, else the see-all link
		 * the widget inside handed up, which goes to the footer.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
		 * @return {object|null}
		 */
		effectiveHeaderLink() {
			if (this.headerLink) {
				return this.headerLink
			}
			return this.providedFooterLink ? { ...this.providedFooterLink, placement: 'footer' } : null
		},

		headerLinkTag() {
			return headerLinkTarget(this.effectiveHeaderLink, Boolean(this.$router)).tag
		},

		/**
		 * The header link's attributes for its tag.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-widget-header-carries-a-text-link
		 * @return {object}
		 */
		headerLinkAttrs() {
			return headerLinkTarget(this.effectiveHeaderLink, Boolean(this.$router)).attrs
		},

		/**
		 * The header link's text, through the host translate function.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-widget-header-carries-a-text-link
		 * @return {string}
		 */
		headerLinkLabel() {
			const label = this.effectiveHeaderLink && this.effectiveHeaderLink.label
			return label ? this.effectiveTranslate(label) : ''
		},

		/**
		 * The plain text before the header link (`headerLink.lead`) through
		 * the host translate, or ''.
		 *
		 * @return {string}
		 */
		headerLinkLead() {
			const lead = this.effectiveHeaderLink && this.effectiveHeaderLink.lead
			return typeof lead === 'string' && lead.trim() !== '' ? this.effectiveTranslate(lead) : ''
		},

		/**
		 * The eyebrow through the host translate, or ''.
		 *
		 * @return {string}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-card-can-carry-a-line-above-its-title
		 */
		resolvedEyebrow() {
			return this.eyebrow ? this.effectiveTranslate(this.eyebrow) : ''
		},

		/**
		 * The subtitle run through the host translate function.
		 *
		 * @return {string}
		 */
		resolvedSubtitle() {
			return this.subtitle ? this.effectiveTranslate(this.subtitle) : ''
		},

		/**
		 * Whether the header link sits under the title (`placement: "title"`)
		 * rather than among the header's actions.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/header-link-under-title/spec.md#requirement-a-header-link-can-sit-under-the-title
		 */
		headerLinkUnderTitle() {
			return Boolean(this.headerLinkTag) && this.effectiveHeaderLink?.placement === 'title'
		},

		/**
		 * Whether the header link sits centred at the foot of the card, under a
		 * rule: `placement: "footer"`, and the default for a link without a
		 * placement, so the header's right corner holds only the menu.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/header-link-in-footer/spec.md#requirement-a-header-link-can-sit-in-the-card-footer
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
		 */
		headerLinkInFooter() {
			return Boolean(this.headerLinkTag) && !this.headerLinkUnderTitle && !this.headerLinkInActions
		},

		/**
		 * Whether the header link sits among the header's actions, before the
		 * menu: when it asks for it (`placement: "actions"`), or when it has no
		 * placement but a `lead` text, because then it is a line of header
		 * prose ("Ruud is teamleider · weekstart"), not a see-all link.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
		 */
		headerLinkInActions() {
			const placement = this.effectiveHeaderLink?.placement
			return Boolean(this.headerLinkTag) && (placement === 'actions' || (!placement && Boolean(this.headerLinkLead)))
		},

		/**
		 * Label of the overflow menu trigger: the caller's, else "Actions for
		 * {title}", else "Actions".
		 *
		 * @return {string}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
		 */
		/**
		 * Whether the card draws the shared hover edge itself; content that
		 * acts (a clickable stat card, linked rows) is matched in the stylesheet.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-one-hover-and-focus-for-every-widget
		 */
		isInteractive() {
			return this.interactive || Boolean(this.headerLinkTag)
		},

		effectiveActionsMenuLabel() {
			if (this.actionsMenuLabel) {
				return this.actionsMenuLabel
			}
			return this.title
				? t('nextcloud-vue', 'Actions for {name}', { name: this.resolvedTitle })
				: t('nextcloud-vue', 'Actions')
		},

		/**
		 * The RENDERED widget title — `displayTitle` run through the host
		 * translate function. Kept separate from `displayTitle` on purpose:
		 * `resolvedWidgetId` slugifies the raw title, so identifiers (DOM
		 * ids, refresh channels, action payloads) stay locale-independent
		 * while only the visible/AT-facing text localises.
		 *
		 * @return {string}
		 */
		resolvedTitle() {
			return this.titleText ? this.effectiveTranslate(this.titleText) : this.displayTitle
		},

		/**
		 * DOM id for the header title heading, used as the `aria-labelledby`
		 * target of the scrollable content region so the region gets an
		 * accessible name from the widget title (WCAG 4.1.2). Derived from
		 * `resolvedWidgetId`; a wrapper whose id is already taken on the page
		 * adds its instance uid (see `mounted`).
		 *
		 * @return {string}
		 */
		titleId() {
			return `cn-widget-wrapper-title-${this.resolvedWidgetId}${this.titleIdSuffix}`
		},

		/**
		 * The content region's id, which the collapse chevron controls.
		 *
		 * @return {string}
		 */
		contentId() {
			return `cn-widget-wrapper-content-${this.resolvedWidgetId}${this.titleIdSuffix}`
		},

		/**
		 * Whether the card is folded to its header right now.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-can-fold-to-its-header
		 * @return {boolean}
		 */
		isCollapsed() {
			return this.collapsible && this.collapsed
		},

		/** @return {string} The chevron's label on an open card. */
		resolvedCollapseLabel() {
			return this.collapseLabel || t('nextcloud-vue', 'Collapse {title}', { title: this.resolvedTitle })
		},

		/** @return {string} The chevron's label on a folded card. */
		resolvedExpandLabel() {
			return this.expandLabel || t('nextcloud-vue', 'Expand {title}', { title: this.resolvedTitle })
		},

		/**
		 * Effective Refresh visibility. `hideRefresh: true` (or
		 * `:show-refresh="false"`) always hides it. When `showRefresh` is
		 * left unset (`null`), auto-detect: show the action only when a
		 * parent attached an `@refresh` listener — otherwise the refresh
		 * would do nothing. `hideRefresh` remains a back-compat alias.
		 *
		 * @return {boolean}
		 */
		effectiveShowRefresh() {
			if (this.hideRefresh) {
				return false
			}
			if (this.showRefresh !== null) {
				return this.showRefresh
			}
			// `$.vnode.props`, not `$attrs`: `refresh` is a declared emit, and
			// Vue keeps declared emits out of `$attrs`.
			return Boolean(this.$.vnode.props?.onRefresh)
		},

		/**
		 * Effective Request-a-feature visibility — same OR-of-opt-outs
		 * pattern as `effectiveShowRefresh`.
		 *
		 * @return {boolean}
		 */
		effectiveShowRequestFeature() {
			return this.showRequestFeature && !this.hideRequestFeature
		},

		/**
		 * Stable id used in event-bus payloads and the
		 * `surface: "widget:<id>"` field on the auto-mounted feature
		 * modal. Prefers the explicit `widgetId` prop; falls back to a
		 * slugified `displayTitle` so widgets without an explicit id
		 * still get a usable identifier.
		 *
		 * @return {string}
		 */
		resolvedWidgetId() {
			if (this.widgetId) {
				return this.widgetId
			}
			return this.displayTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
		},

		/**
		 * Whether the caller supplied an `action-items` slot. Forwarded
		 * conditionally so the shared CnActionsMenu doesn't treat an
		 * always-present pass-through template as content (which would
		 * keep the overflow menu visible even when every built-in is
		 * opted out).
		 *
		 * @return {boolean}
		 */
		hasActionItemsSlot() {
			return Boolean(this.$slots['action-items']) || Boolean(this.$slots && this.$slots['action-items'])
		},

		/**
		 * Whether the caller put controls in the `actions` slot.
		 *
		 * Gates the header together with `showTitle`, so a surface that wants no
		 * title still keeps controls that have nowhere else to go — the Save
		 * button `CnObjectDataWidget` renders there being the case that matters.
		 *
		 * Deliberately NOT `showActions`: that prop defaults to true and governs
		 * the overflow menu, so reading it here would give a header to every
		 * headerless KPI tile that never had one.
		 *
		 * @return {boolean} true when the slot is filled.
		 */
		hasActionsSlot() {
			return Boolean(this.$slots.actions)
		},

		/**
		 * Whether the card outline is drawn. `chromeless` implies `borderless`
		 * so a caller names the intent once instead of remembering the three
		 * props it decomposes into.
		 *
		 * @return {boolean} true when border and background are suppressed.
		 */
		noBorder() {
			return this.borderless || this.chromeless
		},

		/**
		 * Whether the content area goes edge to edge. `chromeless` implies
		 * `flush` for the same reason as `noBorder`.
		 *
		 * @return {boolean} true when content padding is suppressed.
		 */
		noPadding() {
			return this.flush || this.chromeless
		},

		/**
		 * Whether the title row renders. `chromeless` overrides `showTitle`,
		 * which defaults to true: a surface that already names the widget must
		 * not have to also remember to turn the title off.
		 *
		 * Read everywhere the template used to read `showTitle` directly,
		 * including the two ARIA bindings on the content region — a hidden
		 * title cannot be the region's `aria-labelledby` target.
		 *
		 * @return {boolean} true when the header's title group renders.
		 */
		titleVisible() {
			return this.showTitle && !this.chromeless
		},

		/**
		 * The title's tag: h2 directly under a page's h1, deeper when nested.
		 * The class carries the look, so the tag never changes it.
		 *
		 * @return {string}
		 */
		titleTag() {
			return normalizeLook(this.cnLook) === 'board' ? headingTag(this.cnHeadingLevel) : 'h3'
		},

		wrapperStyles() {
			const styles = {}

			if (this.styleConfig.backgroundColor) {
				styles.backgroundColor = this.styleConfig.backgroundColor
			}

			if (this.styleConfig.borderStyle && this.styleConfig.borderStyle !== 'none') {
				styles.border = `${this.styleConfig.borderWidth || 1}px ${this.styleConfig.borderStyle} ${this.styleConfig.borderColor || 'var(--color-border)'}`
			}

			if (this.styleConfig.borderRadius !== undefined) {
				styles.borderRadius = `${this.styleConfig.borderRadius}px`
			}

			if (this.styleConfig.padding) {
				const p = this.styleConfig.padding
				styles.padding = `${p.top || 0}px ${p.right || 0}px ${p.bottom || 0}px ${p.left || 0}px`
			}

			Object.assign(styles, widgetCssVars(this.styleConfig.cssVars))

			return styles
		},

		/**
		 * Inline styles for the header bar, derived from
		 * `styleConfig.headerStyle.{backgroundColor, textColor}`. Lets a host
		 * give individual widgets a custom header colour without a per-app CSS
		 * workaround. Empty object when no header style is configured.
		 *
		 * @return {object} the header style bindings.
		 */
		headerStyles() {
			const hs = this.styleConfig.headerStyle
			if (!hs || typeof hs !== 'object') {
				return {}
			}
			const styles = {}
			if (hs.backgroundColor) {
				styles.backgroundColor = hs.backgroundColor
			}
			if (hs.textColor) {
				styles.color = hs.textColor
			}
			return styles
		},
	},

	mounted() {
		// Widgets sharing a widget id (object-data cards default to the object
		// type) would share the title id and name every region after the first.
		const id = `cn-widget-wrapper-title-${this.resolvedWidgetId}`
		if (typeof document !== 'undefined' && document.querySelectorAll(`[id="${id}"]`).length > 1) {
			this.titleIdSuffix = `-${this.$.uid}`
		}
	},

	methods: {
		/**
		 * A notice was closed: tell the host (it drops a runtime notice) and
		 * the parent.
		 *
		 * @param {object} notice The closed notice.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-card-draws-its-notices-at-the-top
		 */
		onNoticeDismiss(notice) {
			const provided = this.cnWidgetNotices
			const host = provided && typeof provided === 'object' && 'value' in provided ? provided.value : provided
			if (host && typeof host.dismiss === 'function') {
				host.dismiss(notice)
			}
			this.$emit('notice-dismiss', notice)
		},

		/**
		 * Whether the `actions` slot renders anything a reader can see.
		 *
		 * `CnObjectDataWidget` always PROVIDES the template and fills it only
		 * while an edit is unsaved, so the slot has to be called and its vnodes
		 * inspected. Reading `$slots.actions` as a boolean counts the template
		 * itself as content, which is what gave a titleless tab panel a 59px
		 * band holding nothing but a second Actions menu.
		 *
		 * A method rather than a computed on purpose. The answer changes when the
		 * PARENT's state changes, and a computed reading `$slots` does not
		 * re-track that; a method re-runs on every render, and a slot whose
		 * content depends on parent state already forces this component to
		 * re-render.
		 *
		 * @return {boolean} True when the slot yields visible content.
		 */
		actionsSlotRenders() {
			return slotRenders(this.$slots.actions)
		},

		/**
		 * Whether the header band is worth the vertical space it costs.
		 *
		 * A VISIBLE title always earns it, which `chromeless` rules out. Otherwise
		 * it is earned by controls that are actually on screen: content in the
		 * `actions` slot, or the overflow menu when a caller both asked for it and
		 * provided the slot it sits beside.
		 *
		 * That last clause looks redundant and is not. `showActions` defaults to
		 * TRUE, so reading it alone hands a header to every headerless KPI tile
		 * in the fleet, which is what the floating title-meta test caught when
		 * this was first written the short way.
		 *
		 * @return {boolean} True when the header should render.
		 */
		headerIsWorthIt() {
			if (this.titleVisible || this.collapsible) {
				return true
			}
			if (this.actionsSlotRenders() || this.declaredHeaderActions.length > 0) {
				return true
			}
			return this.showActions && this.hasActionsSlot
		},

		/**
		 * Whether the actions group holds anything.
		 *
		 * The overflow menu and the slot beside it are separate conditions now.
		 * `showActions` used to gate both, so a caller who only wanted the menu
		 * gone also lost the button that commits an inline edit.
		 *
		 * @return {boolean} True when the group would hold a visible control.
		 */
		actionsAreVisible() {
			return this.showActions || this.collapsible || this.actionsSlotRenders() || this.headerLinkInActions || this.declaredHeaderActions.length > 0
		},

		/**
		 * The chevron was clicked: tell the host the state it asks for.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-can-fold-to-its-header
		 * @return {void}
		 */
		onToggleCollapse() {
			/**
			 * @event toggle-collapse The collapse chevron was clicked. Payload: the
			 * state asked for (`true` = fold the card).
			 * @type {boolean}
			 */
			this.$emit('toggle-collapse', !this.collapsed)
		},

		/**
		 * Re-emit the shared CnActionsMenu `@refresh` to the host, passing
		 * the synthetic event through unchanged so a host listener can
		 * still `preventDefault()` the built-in default (event-bus emit on
		 * `cn:widget:refresh`).
		 *
		 * @param {{ widgetId: string, title: string }} payload Action payload.
		 * @param {{ defaultPrevented: boolean, preventDefault: () => void }} ev Synthetic event.
		 * @return {void}
		 */
		onActionsRefresh(payload, ev) {
			/**
			 * @event refresh User clicked the Refresh item in the overflow
			 * action menu. Payload: `{ widgetId, title }`. Handlers may call
			 * the second arg's `preventDefault()` to suppress the built-in
			 * default (event-bus emit on `cn:widget:refresh`).
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('refresh', payload, ev)
		},

		/**
		 * Re-emit the shared CnActionsMenu `@request-feature` to the host,
		 * passing the synthetic event through so a host listener can
		 * `preventDefault()` the built-in default (opening the forge's
		 * feature-request issue form).
		 *
		 * @param {{ widgetId: string, title: string }} payload Action payload.
		 * @param {{ defaultPrevented: boolean, preventDefault: () => void }} ev Synthetic event.
		 * @return {void}
		 */
		onActionsRequestFeature(payload, ev) {
			/**
			 * @event request-feature User clicked the Request a feature
			 * item. Payload: `{ widgetId, title }`. Handlers may call the
			 * second arg's `preventDefault()` to suppress the built-in
			 * default (opening the forge's feature-request issue form).
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('request-feature', payload, ev)
		},

		/**
		 * Forward the menu's Customize widget choice.
		 *
		 * @param {{ widgetId: string, title: string }} payload The widget.
		 * @return {void}
		 */
		onActionsConfigure(payload) {
			/**
			 * @event configure User chose Customize widget in the ⋯ menu.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('configure', payload)
		},

		/**
		 * Forward the menu's Hide widget choice.
		 *
		 * @param {{ widgetId: string, title: string }} payload The widget.
		 * @return {void}
		 */
		onActionsHide(payload) {
			/**
			 * @event hide User chose Hide widget in the ⋯ menu.
			 * @type {{ widgetId: string, title: string }}
			 */
			this.$emit('hide', payload)
		},
	},
}
</script>

<style scoped>
.cn-widget-wrapper {
	position: relative;
	height: 100%;
	display: flex;
	flex-direction: column;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	/* NC design system: every content card is rounded — same token as
	   CnDetailCard so detail pages read as ONE card family (ADR-062).
	   A theme squares every card family at once through --cn-surface-radius;
	   one placement through --cn-widget-radius. */
	border-radius: var(--cn-widget-radius, var(--cn-surface-radius, var(--border-radius-large, 8px)));
	overflow: hidden;
}

/* Headerless date chip — floated over the top-right of a flush card. */
.cn-widget-wrapper__floating-meta {
	position: absolute;
	top: 8px;
	inset-inline-end: 10px;
	z-index: 2;
}

.cn-widget-wrapper__content {
	flex: 1;
	overflow: auto;
	min-height: 0;
	padding: 16px;
}

/* Loading (widget-placeholder-shape D6): the placeholder lies over the content
   area and the content keeps its place underneath, mounted but hidden, so the
   frame does not change size when the content arrives. */
.cn-widget-wrapper__content--loading {
	position: relative;
	overflow: hidden;
}

.cn-widget-wrapper__content--loading > :deep(:not(.cn-widget-wrapper__placeholder)) {
	visibility: hidden;
}

.cn-widget-wrapper__placeholder {
	position: absolute;
	inset: 0;
	z-index: 1;
	box-sizing: border-box;
	padding: 16px;
	background: inherit;
}

/* The state banners sit above the body; in a flush card they keep the
   card's inset so they do not touch its edge. */
.cn-widget-wrapper__notices {
	margin-bottom: 12px;
}

.cn-widget-wrapper--flush .cn-widget-wrapper__notices,
.cn-widget-wrapper__content:has(> .cn-table-container) > .cn-widget-wrapper__notices,
.cn-widget-wrapper__content:has(> .cn-widget-object-table) > .cn-widget-wrapper__notices {
	margin: 0 var(--cn-card-notice-inset, 16px) 8px;
}

/* A TABLE GOES EDGE TO EDGE. ALWAYS.
   A table drawn inside 16px of padding renders a border inside a border — two
   rectangles a few pixels apart, which reads as a mistake because it is one.
   The wrapper already has a `flush` prop that zeroes this padding, but a prop
   is something an app has to remember on every table it ever adds, and the
   apps did not: the padding was visible in pipelinq's table widgets.
   So it is structural instead. `:has()` keys on the table component's own root
   class, which means a table is flush by construction and no caller can
   reintroduce the gap by forgetting a prop. */
.cn-widget-wrapper__content:has(> .cn-table-container),
.cn-widget-wrapper__content:has(> .cn-widget-object-table) {
	padding: 0;
}

/* A LIST GOES EDGE TO EDGE TOO (widget-lines-1220).
   The card owns the two dividers, under the header and above the footer, and
   both run border to border. A list inside the card sits against the card's
   sides: no gutter between the list and the border, so its row separators run
   border to border and its scrollbar sits at the border. The rows keep their
   own inset instead. Keyed on the list widgets' root classes, like the table
   rule above, so no caller has to remember a prop; a list outside a card (a
   full page) keeps its own spacing. */
.cn-widget-wrapper__content:has(> .cn-nc-widget-widget),
.cn-widget-wrapper__content:has(> .cn-tasks-widget--list),
.cn-widget-wrapper__content:has(> .cn-calendar-widget) {
	padding: 0;
}

.cn-widget-wrapper__content > :deep(.cn-nc-widget-widget .cn-nc-widget-widget__body),
.cn-widget-wrapper__content > :deep(.cn-nc-widget-widget .cn-nc-widget-widget__native) {
	padding-inline: 0;
}

.cn-widget-wrapper__content > :deep(.cn-nc-widget-widget .cn-nc-widget-widget__body--vertical) {
	gap: 0;
}

.cn-widget-wrapper__content > :deep(.cn-nc-widget-widget .cn-nc-widget-widget__item--vertical) {
	padding: 8px 16px;
	border-radius: 0;
	border-top: 1px solid var(--color-border);
}

.cn-widget-wrapper__content > :deep(.cn-nc-widget-widget .cn-nc-widget-widget__item--vertical:first-child) {
	border-top: none;
}

/* One line under the card title: the header's bottom border is the separator,
   so the first table row draws no top border of its own (it was an inset
   second line); row separators between the rest run the full table width. */
.cn-widget-wrapper__content :deep(.cn-data-table tbody tr:first-child > td) {
	border-top: 0;
}

.cn-widget-wrapper__content :deep(.cn-data-table) {
	border-collapse: collapse;
}

.cn-widget-wrapper__content > :deep(.cn-nc-widget-widget .cn-nc-widget-widget__state) {
	padding-inline: 16px;
}

.cn-widget-wrapper__content > :deep(.cn-tasks-widget--list .cn-tasks-widget__row) {
	padding-inline: 16px;
}

.cn-widget-wrapper__content > :deep(.cn-tasks-widget--list .cn-tasks-widget__empty),
.cn-widget-wrapper__content > :deep(.cn-tasks-widget--list .cn-tasks-widget__error),
.cn-widget-wrapper__content > :deep(.cn-tasks-widget--list .cn-tasks-widget__more) {
	padding: 8px 16px;
}

/* The calendar's own title band would draw a second line under the card's
   header; inside a card the card's divider is the only one. */
.cn-widget-wrapper__content > :deep(.cn-calendar-widget .cn-calendar-widget__header) {
	border-bottom: none;
}

.cn-widget-wrapper__content > :deep(.cn-calendar-widget .cn-calendar-widget__body) {
	padding-inline: 0;
}

.cn-widget-wrapper__content > :deep(.cn-calendar-widget .cn-calendar-widget__list-row),
.cn-widget-wrapper__content > :deep(.cn-calendar-widget .cn-calendar-widget__agenda-header) {
	padding-inline: 16px;
}

/* Keyboard focus ring for the now-focusable scrollable content region. */
.cn-widget-wrapper__content:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: -2px;
}

.cn-widget-wrapper--borderless {
	border: none;
	background: transparent;
}

.cn-widget-wrapper--borderless .cn-widget-wrapper__content {
	padding: 0;
}

.cn-widget-wrapper--flush .cn-widget-wrapper__content {
	padding: 0;
}

/* A form or a search list keeps its padding, the reverse of the table rule
   above. A dashboard renders every widget `flush`, and without this their
   fields touch the card's edges. Borderless and chromeless cards, and the
   Nextcloud dashboard variant, keep their own padding. */
.cn-widget-wrapper--flush:not(.cn-widget-wrapper--borderless, .cn-widget-wrapper--nc-dashboard) > .cn-widget-wrapper__content:has(> .cn-form-widget),
.cn-widget-wrapper--flush:not(.cn-widget-wrapper--borderless, .cn-widget-wrapper--nc-dashboard) > .cn-widget-wrapper__content:has(> .cn-kb-search-widget) {
	padding: 16px;
}

/* `chromeless` — border and background are already gone through borderless,
   and the content padding through flush. What is left on the root is the
   corner radius, which still clips: with `overflow: hidden` above, a child
   that paints its own background (a table header) gets rounded corners inside
   a square panel, which is the last visible piece of a card that is supposed
   to be absent. `CnDetailCard.cn-detail-card--chromeless` zeroes the same
   thing for the same reason. */
.cn-widget-wrapper--chromeless {
	border-radius: 0;
}

/*
 * `chrome="nc-dashboard"` — reproduce the native Nextcloud Dashboard panel
 * (apps/dashboard) exactly, using the same design tokens so an un-customised
 * widget is pixel-identical to a core dashboard panel. `styleConfig` inline
 * overrides (wrapperStyles / headerStyles) still win over these class rules,
 * so users can override any token. Combined selector raises specificity above
 * the base `.cn-widget-wrapper` rules it supersedes.
 */
.cn-widget-wrapper__header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	/* The header is `space-between`, so without an explicit gap a right-hand
	   title-icon sits flush against whatever precedes it. The left-hand icon's
	   spacing comes from header-left's own gap. */
	gap: 8px;
	padding: 12px 16px;
	border-bottom: 1px solid var(--color-border);
	flex-shrink: 0;
}

.cn-widget-wrapper__header--wrap {
	flex-wrap: wrap;
}

/* `singleRow`: header left group, body and header actions as one wrapping row.
   The header box dissolves (display: contents) so its children join the row;
   the card padding replaces the header band and the content padding. Theme
   hooks: --cn-widget-single-row-padding, --cn-widget-single-row-gap,
   --cn-widget-single-row-body-offset (extra space before the body) and
   --cn-widget-single-row-title-grow (1: the title group takes the free
   space so the body sits by the actions; 0: the body follows the title
   group and the actions take the free space). */
.cn-widget-wrapper--single-row {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--cn-widget-single-row-gap, 16px);
	padding: var(--cn-widget-single-row-padding, 18px 22px);
}

.cn-widget-wrapper--single-row > .cn-widget-wrapper__header {
	display: contents;
}

.cn-widget-wrapper--single-row > .cn-widget-wrapper__content {
	order: 1;
	flex: 0 1 auto;
	min-width: 0;
	padding: 0;
	overflow: visible;
	margin-inline-start: var(--cn-widget-single-row-body-offset, 0);
}

.cn-widget-wrapper--single-row > .cn-widget-wrapper__header > .cn-widget-wrapper__actions {
	order: 2;
	align-items: center;
	margin-inline-start: auto;
}

/* Actions with no title beside them. `header-left` is not rendered at all in
   this mode, and the header is `space-between`, so a single child would sit
   flush LEFT where every other surface puts its actions on the right. */
.cn-widget-wrapper__header--actions-only {
	justify-content: flex-end;
}

/* `chromeless` — the surface around this widget already drew the card, so
   nothing here may draw a second one. Border, background and content padding
   are already gone (chromeless implies borderless + flush); what is left is
   the header, which still renders when there are controls to hold. Its bottom
   rule is the card's own divider and reads as a second card edge inside the
   panel, and its 16px side inset leaves those controls hanging off the grid
   that now starts at the panel's edge. Both go.

   Placed AFTER the rules it overrides, which is what stylelint's
   no-descending-specificity asks for. The cascade did not need it (this
   selector is more specific either way), a reader does: an override written
   above the thing it overrides has to be read twice. */
.cn-widget-wrapper--chromeless .cn-widget-wrapper__header {
	border-bottom: none;
	padding-inline: 0;
}

.cn-widget-wrapper__header-left {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
	/* Grow so the title hugs the (optional) title-icon on the left instead
	   of centering between icon and actions (header is space-between). */
	flex: 1 1 auto;
}

/* singleRow: whether the title group takes the row's free space (see the
   single-row block above). Placed after the base rule for stylelint. */
.cn-widget-wrapper--single-row > .cn-widget-wrapper__header > .cn-widget-wrapper__header-left {
	flex-grow: var(--cn-widget-single-row-title-grow, 1);
}

.cn-widget-wrapper__icon {
	width: 24px;
	height: 24px;
	flex-shrink: 0;
	color: var(--cn-widget-icon-color, var(--color-primary-element));
}

.cn-widget-wrapper__title-stack {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-widget-wrapper__subtitle {
	font-size: 13px;
	line-height: 1.3;
	color: var(--color-text-maxcontrast);
}

.cn-widget-wrapper__eyebrow {
	font-size: 13px;
	line-height: 1.3;
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-widget-wrapper__title {
	font-weight: 600;
	font-size: 14px;
	margin: 0;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

/* No backdrop blur of its own: the content area behind the panels is already
   blurred, and a blurred panel on a blurred area is re-blurred on every
   repaint (a pointer move over a dashboard of six panels cost 100 ms or more
   a frame). `--cn-widget-backdrop-filter` brings it back. */
.cn-widget-wrapper.cn-widget-wrapper--nc-dashboard {
	background: var(--color-main-background-blur, var(--color-main-background));
	-webkit-backdrop-filter: var(--cn-widget-backdrop-filter, none);
	backdrop-filter: var(--cn-widget-backdrop-filter, none);
	border: none;
	border-radius: var(--cn-widget-radius, var(--cn-surface-radius, var(--border-radius-container-large, 16px)));
}

.cn-widget-wrapper--nc-dashboard .cn-widget-wrapper__header {
	padding: 16px;
	border-bottom: none;
}

.cn-widget-wrapper--nc-dashboard .cn-widget-wrapper__header-left {
	gap: 16px;
}

.cn-widget-wrapper--nc-dashboard .cn-widget-wrapper__icon {
	width: 32px;
	height: 32px;
	background-size: 32px;
}

.cn-widget-wrapper--nc-dashboard .cn-widget-wrapper__title {
	font-size: 20px;
	font-weight: 700;
	line-height: 24px;
}

.cn-widget-wrapper--nc-dashboard .cn-widget-wrapper__content {
	padding: 0 16px 16px;
}

.cn-widget-wrapper__title-meta {
	display: flex;
	align-items: center;
	gap: 4px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
	flex-shrink: 0;
}

.cn-widget-wrapper__actions {
	display: flex;
	gap: 4px;
	flex-shrink: 0;
}

/* The header's text link (`headerLink`). Theme hooks: --cn-widget-header-link-size
   and --cn-widget-header-link-weight. */
.cn-widget-wrapper__collapse {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: var(--default-clickable-area, 34px);
	min-height: var(--default-clickable-area, 34px);
	padding: 0;
	margin: 0;
	border: none;
	border-radius: var(--border-radius-element, var(--border-radius-large));
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
}

.cn-widget-wrapper__collapse:hover,
.cn-widget-wrapper__collapse:focus-visible {
	background: var(--color-background-hover);
}

/* A folded card is its header alone: no gap left where the body was. */
.cn-widget-wrapper--collapsed {
	height: auto;
}

.cn-widget-wrapper__header-link {
	align-self: center;
	padding: 0 calc(1 * var(--default-grid-baseline));
	color: var(--color-primary-element);
	font-size: var(--cn-widget-header-link-size, 14px);
	font-weight: var(--cn-widget-header-link-weight, 600);
	text-decoration: none;
	white-space: nowrap;
}

/* `headerLink.lead`: the plain text right before the header link. */
.cn-widget-wrapper__header-link-lead {
	align-self: center;
	color: var(--color-main-text);
	font-size: var(--cn-widget-header-link-size, 14px);
	white-space: nowrap;
}

/* Under the title it starts at the title's edge and reads as a link. */
.cn-widget-wrapper__header-link--under-title {
	align-self: flex-start;
	padding: 0;
	text-decoration: underline;
}

.cn-widget-wrapper__header-link:hover,
.cn-widget-wrapper__header-link:focus-visible {
	text-decoration: underline;
}

.cn-widget-wrapper__header-link:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
	border-radius: var(--border-radius-small, 4px);
}

/* Every widget's header icon is coloured — `--cn-widget-icon-color` is set on
   the header from titleIconStyle, and defaults to the theme colour if a
   wrapper is ever rendered without it. Material-design-icon components paint
   with `fill: currentColor`, so this reaches them; the :deep rule below makes
   it reach a raw <svg> in the slot too. */
.cn-widget-wrapper__title-icon {
	display: flex;
	align-items: center;
	flex-shrink: 0;
	/* COLOURED BY DEFAULT. `--cn-widget-icon-color` is set on the header from
	   titleIconStyle; the theme colour is the fallback for a wrapper rendered
	   without it. Before this, the prop defaulted to null and the icon inherited
	   body text colour, which is why every widget header looked the same. */
	color: var(--cn-widget-icon-color, var(--color-primary-element));

	/* SPACE BETWEEN THE ICON AND THE TITLE.
	   This element is a sibling of `__header-left` inside a space-between
	   header, so it never received that element's `gap: 8px` — the icon sat
	   flush against the title text. Matching the header-left gap rather than
	   inventing a value keeps the two icon positions spaced identically. */
	margin-inline-end: 8px;
}

/* Right-positioned title icons sit AFTER the actions, so the margin belongs on
   the other side or it pushes the icon off the header's right edge. */
.cn-widget-wrapper__title-icon:last-child {
	margin-inline-end: 0;
	margin-inline-start: 8px;
}

/* Material-design-icon components paint with `fill: currentColor`, so the
   colour above reaches them; this makes it reach a raw <svg> in the slot too. */
.cn-widget-wrapper__title-icon :deep(svg) {
	fill: currentcolor;
}

/* One hover and focus edge for every widget that acts: list widgets, links
   and KPI cards alike (widget-chrome). The content that acts is matched here
   so a stat card or a linked table needs no prop. */
.cn-widget-wrapper {
	transition: border-color 160ms ease, box-shadow 160ms ease;
}

.cn-widget-wrapper--interactive:hover,
.cn-widget-wrapper--interactive:focus-within,
.cn-widget-wrapper:has(.cn-kpi-card--clickable):hover,
.cn-widget-wrapper:has(.cn-kpi-card--clickable):focus-within,
.cn-widget-wrapper:has(.cn-table-row--linked):hover,
.cn-widget-wrapper:has(.cn-table-row--linked):focus-within {
	border-color: var(--color-primary-element);
	box-shadow: 0 2px 8px var(--color-box-shadow);
}

@media (prefers-reduced-motion: reduce) {
	.cn-widget-wrapper {
		transition: none;
	}
}

/* The header link at the foot of the card: centred under a rule that runs
   border to border, like the one under the header, a 40px target with a
   hover ground (widget-lines-1220). */
.cn-widget-wrapper__link-footer {
	display: flex;
	flex-shrink: 0;
	justify-content: center;
	margin: 0;
	padding: 4px 16px 8px;
	border-top: 1px solid var(--color-border);
}

.cn-widget-wrapper__header-link--footer {
	display: inline-flex;
	align-items: center;
	align-self: auto;
	min-height: 40px;
	padding: 0 12px;
	border-radius: var(--border-radius-element, 8px);
	font-weight: 600;
}

.cn-widget-wrapper__header-link--footer:hover,
.cn-widget-wrapper__header-link--footer:focus-visible {
	background-color: var(--color-background-hover);
}

.cn-widget-wrapper__footer {
	display: flex;
	justify-content: flex-end;
	gap: 8px;
	padding: 8px 16px;
	border-top: 1px solid var(--color-border);
	flex-shrink: 0;
}

.cn-widget-wrapper__footer-link {
	font-size: 13px;
	color: var(--color-primary-element);
	text-decoration: none;
}

.cn-widget-wrapper__footer-link:hover {
	text-decoration: underline;
}
</style>
