<template>
	<div class="cn-tabs" :class="[{ 'cn-tabs--card': card, 'cn-tabs--segmented': variant === 'segmented', 'cn-tabs--underline': variant === 'underline', 'cn-tabs--board': boardStrip, 'cn-tabs--fit': fitting }, boardClass]">
		<div ref="bar" class="cn-tabs__bar">
			<div
				ref="strip"
				class="cn-tabs__strip"
				:class="{ 'cn-tabs__strip--more-start': moreStart, 'cn-tabs__strip--more-end': moreEnd }">
				<div
					ref="nav"
					class="cn-tabs__nav"
					:class="{ 'cn-tabs__nav--justified': justified }"
					role="tablist"
					:aria-label="ariaLabel || null"
					@keydown="onNavKeydown"
					@wheel="onNavWheel"
					@scroll="measureOverflow">
					<button
						v-for="tab in stripTabs"
						:id="tab.tabId"
						:key="tab.uid"
						ref="navButtons"
						type="button"
						role="tab"
						class="cn-tabs__nav-item"
						:class="{ 'cn-tabs__nav-item--active': isActive(tab.uid) }"
						:aria-selected="isActive(tab.uid) ? 'true' : 'false'"
						:aria-controls="tab.panelId"
						:tabindex="isActive(tab.uid) ? 0 : -1"
						:disabled="tab.disabled || null"
						@click="tab.onActivate()">
						<!-- The space before the count is load-bearing: it keeps
						     the tab's accessible name "Documents 5" rather than
						     "Documents5". The margin separates the two for the eye
						     only, so keep both tags on one line. -->
						<component :is="tab.titleRender" /> <span
							v-if="hasCount(tab)"
							class="cn-tabs__count"
							:aria-hidden="tab.countLabel ? 'true' : null"
							data-testid="cn-tabs-count">{{ tab.count }}</span><span
								v-if="hasCount(tab) && tab.countLabel"
								class="hidden-visually"
								data-testid="cn-tabs-count-label">{{ tab.countLabel }}</span>
					</button>
					<!-- The last tab when not every tab fits: "More", or the hidden
					     section it was given. A real tab, so the arrow keys reach
					     it; its chevron (and Enter on "More") opens the menu. -->
					<button
						v-if="fitMenuShown"
						:id="moreCarried ? moreCarried.tabId : moreTabId"
						ref="moreTab"
						type="button"
						role="tab"
						class="cn-tabs__nav-item cn-tabs__nav-item--more"
						:class="{ 'cn-tabs__nav-item--active': moreIsOpen }"
						:aria-selected="moreIsOpen ? 'true' : 'false'"
						:aria-controls="moreCarried ? moreCarried.panelId : null"
						aria-haspopup="menu"
						:aria-expanded="fitMenuOpen ? 'true' : 'false'"
						:tabindex="moreIsOpen ? 0 : -1"
						data-testid="cn-tabs-fit-more"
						@click="onMoreClick">
						<template v-if="moreCarried">
							<component :is="moreCarried.titleRender" /> <span
								v-if="hasCount(moreCarried)"
								class="cn-tabs__count"
								data-testid="cn-tabs-count">{{ moreCarried.count }}</span>
						</template>
						<template v-else>
							{{ moreLabel }}
						</template>
						<span
							class="cn-tabs__more-chevron"
							data-testid="cn-tabs-fit-more-chevron"
							@click.stop="toggleFitMenu"><ChevronDown :size="16" /></span>
					</button>
				</div>
				<!-- Mouse-only affordances: keyboard users already have the arrow
				     keys, and the tabs themselves stay in the accessibility tree. -->
				<button
					v-if="moreStart"
					type="button"
					class="cn-tabs__scroll cn-tabs__scroll--start"
					aria-hidden="true"
					tabindex="-1"
					@click="scrollStrip(-1)">
					<ChevronLeft :size="20" />
				</button>
				<button
					v-if="moreEnd"
					type="button"
					class="cn-tabs__scroll cn-tabs__scroll--end"
					aria-hidden="true"
					tabindex="-1"
					@click="scrollStrip(1)">
					<ChevronRight :size="20" />
				</button>
				<!-- The hidden sections' menu, under the "More" tab. Fixed, so a
				     card that clips its overflow does not cut it off. -->
				<ul
					v-if="fitMenuOpen && fitMenuTabs.length > 0"
					ref="fitMenu"
					role="menu"
					class="cn-tabs__fit-menu"
					:aria-labelledby="moreCarried ? moreCarried.tabId : moreTabId"
					:style="fitMenuStyle"
					data-testid="cn-tabs-fit-menu"
					@keydown="onFitMenuKeydown">
					<li v-for="tab in fitMenuTabs" :key="tab.uid" role="none">
						<button
							type="button"
							role="menuitem"
							class="cn-tabs__fit-menu-item"
							:disabled="tab.disabled || null"
							tabindex="-1"
							data-testid="cn-tabs-fit-more-item"
							@click="onFitPick(tab)">
							<span class="cn-tabs__fit-menu-label">{{ tab.label }}</span>
							<span v-if="hasCount(tab)" class="cn-tabs__count">{{ tab.count }}</span>
						</button>
					</li>
				</ul>
			</div>
			<!-- The tabs that did not make the strip. OUTSIDE the tablist, like
			     `#nav-end`: a menu button nested in it would be announced as
			     one more tab. A tab picked here joins the strip while it is
			     selected, so the open panel always has a real tab to be
			     labelled by. -->
			<div v-if="overflowTabs.length > 0" class="cn-tabs__more">
				<NcActions
					:forceMenu="true"
					:forceName="true"
					:menuName="moreLabel"
					:aria-label="moreAriaLabel"
					variant="tertiary"
					data-testid="cn-tabs-more">
					<template #icon>
						<ChevronDown :size="20" />
					</template>
					<NcActionButton
						v-for="tab in overflowTabs"
						:key="tab.uid"
						:disabled="tab.disabled || null"
						:closeAfterClick="true"
						data-testid="cn-tabs-more-item"
						@click="onOverflowPick(tab)">
						<template #icon>
							<span class="cn-tabs__more-spacer" />
						</template>
						{{ overflowLabel(tab) }}
					</NcActionButton>
				</NcActions>
			</div>
			<div
				v-if="$slots['nav-end']"
				ref="navEnd"
				class="cn-tabs__nav-end"
				:class="{ 'cn-tabs__nav-end--compact': navEndCompact }">
				<!-- @slot nav-end Rendered at the right-hand end of the tab bar, deliberately OUTSIDE the `role="tablist"` element. A widget Actions menu belongs beside the strip, not inside it: anything nested in the tablist is announced as one of the tabs, so a screen-reader user counting six tabs would hear seven. -->
				<!-- @binding {number} active-index Index of the currently selected tab. -->
				<!-- @binding {boolean} compact True while the tabs would not all fit beside the slot's content at full size: draw its controls as icons alone. -->
				<slot name="nav-end" :activeIndex="activeIndex" :compact="navEndCompact" />
			</div>
		</div>
		<div class="cn-tabs__content" :class="contentClass">
			<!-- @slot The CnTab children. Anything else is rendered into the panel area untouched. -->
			<slot />
		</div>
	</div>
</template>

<script>
/**
 * CnTabs — a generic tab strip.
 *
 * Neither `@nextcloud/vue@9` nor this library previously shipped one: the only
 * tab component in either is `NcAppSidebarTab`, which is meaningless outside an
 * `NcAppSidebar`. Apps that needed a plain tab strip in a page, a dialog or a
 * detail view were on `bootstrap-vue@2` — a Vue-2-only package with no Vue 3
 * release (`bootstrap-vue-next` is a different package with a different API) —
 * and pulling a second UI framework in alongside `@nextcloud/vue` cuts against
 * the fleet rule that apps render with Nextcloud components. So zaakafhandelapp
 * wrote a local `Tabs`/`Tab` pair for eight views and opencatalogi and
 * openregister flagged the same gap. This is that pair, lifted and hardened.
 *
 * ```vue
 * <CnTabs aria-label="Case details" justified>
 *   <CnTab title="Documents">…</CnTab>
 *   <CnTab title="Tasks" :active="showTasks" @click="onTasks">…</CnTab>
 *   <CnTab>
 *     <template #title><CnIcon name="close" /> Draft</template>
 *     …
 *   </CnTab>
 * </CnTabs>
 * ```
 *
 * ## Putting controls beside the strip
 *
 * `#nav-end` fills the right-hand end of the tab bar. `CnTabsWidget` uses it to
 * carry the active child's Actions menu, so one menu serves every tab instead
 * of each panel drawing its own header:
 *
 * ```vue
 * <CnTabs aria-label="Case details">
 *   <template #nav-end><CnActionsMenu :title="activeTitle" /></template>
 *   <CnTab title="Notes">…</CnTab>
 * </CnTabs>
 * ```
 *
 * The slot renders OUTSIDE the `role="tablist"` element on purpose. See the
 * comment on it in the template.
 *
 * ## Migrating from `bootstrap-vue`
 *
 * `<BTabs>`/`<BTab>` map across directly for the subset apps actually used:
 * `content-class`, `justified` and `card` on the strip; `title`, the `#title`
 * slot, `active` and `@click` on a tab. Anything else (`lazy`, `no-fade`,
 * `pills`, `<b-tab disabled>`'s tooltip behaviour) is not reimplemented.
 *
 * ## How registration works
 *
 * Children register themselves on mount and hand back a *render function* for
 * their title rather than a plain string. That is what lets a child's `#title`
 * slot be rendered inside the parent's nav strip, and it keeps a computed title
 * reactive: the parent invokes it inside its own render effect, so a title
 * change re-renders the nav.
 *
 * Mount order is document order for both static children and `v-for`-generated
 * ones, so the nav strip matches the source. A tab that unmounts (a closable
 * tab) hands the selection to its neighbour.
 *
 * ## Accessibility
 *
 * Implements the WAI-ARIA tabs pattern: `role="tablist"` / `role="tab"` /
 * `role="tabpanel"`, `aria-selected`, `aria-controls` ↔ `aria-labelledby`
 * wiring, a roving `tabindex` (only the selected tab is in the tab order), and
 * Left/Right/Home/End keyboard navigation within the strip. Pass `aria-label`
 * (or `ariaLabel`) so screen-reader users hear what the strip is for.
 *
 * ## Counts and the "More" menu
 *
 * A `CnTab` with `count` shows that number after its title. A `CnTab` with
 * `overflow` is listed under a "More" menu beside the strip instead of in it:
 *
 * ```vue
 * <CnTabs aria-label="Case details">
 *   <CnTab title="Documents" :count="5">…</CnTab>
 *   <CnTab title="Archiving" overflow>…</CnTab>
 * </CnTabs>
 * ```
 *
 * Picking a tab from the menu selects it and shows it in the strip for as long
 * as it is selected. With no overflow tab the menu does not render, and the
 * strip is exactly what it was before these props existed.
 */
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActions } from '@nextcloud/vue'
import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, reactive, ref, watch } from 'vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import ChevronLeft from 'vue-material-design-icons/ChevronLeft.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import { useLook } from '../../composables/useLook.js'
import { CN_TABS_INJECTION_KEY } from './tabsKey.js'

export default defineComponent({
	name: 'CnTabs',

	components: {
		ChevronDown,
		ChevronLeft,
		ChevronRight,
		NcActionButton,
		NcActions,
	},

	props: {
		/** Extra class applied to the panel container (bootstrap-vue's `content-class`). */
		contentClass: {
			type: String,
			default: '',
		},

		/** Stretch the nav items to fill the strip (bootstrap-vue's `justified`). */
		justified: {
			type: Boolean,
			default: false,
		},

		/** Card-style chrome (border + padding) around the panel area. */
		card: {
			type: Boolean,
			default: false,
		},

		/**
		 * How the strip is drawn: `line` (the default: folder tabs joined to
		 * the panel below), `segmented` (a compact pill switch, for a view
		 * switch such as "My work / My team") or `underline` (plain labels on
		 * a rule, the open one underlined; board LpBeheerAlgemeen). An
		 * `underline` strip wraps instead of scrolling. Roles and keyboard
		 * behaviour are the same in all three.
		 *
		 * @type {'line'|'segmented'|'underline'}
		 * @spec openspec/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-draw-an-underline-tab-strip
		 */
		variant: {
			type: String,
			default: 'line',
			validator: (v) => ['line', 'segmented', 'underline'].includes(v),
		},

		/**
		 * Accessible name for the tab strip, applied to the `role="tablist"`
		 * element. Screen readers announce it when focus enters the strip.
		 */
		ariaLabel: {
			type: String,
			default: '',
		},

		/**
		 * The look the strip is drawn in (`nextcloud` or `board`). Empty takes
		 * the look the app provides. In the board look a `line` strip draws the
		 * screens' folder tabs and never moves a tab under "More": the strip
		 * scrolls instead.
		 *
		 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-folder-tabs-take-the-board-strip
		 */
		look: { // eslint-disable-line vue/no-unused-properties -- read through useLook(props) in setup
			type: String,
			default: '',
		},

		/**
		 * Leave the `overflow` tabs to the host's `#nav-end` menu instead of a
		 * "More" menu of the strip's own. The strip then draws only the tabs
		 * that are not `overflow`, and an overflow tab that is selected joins
		 * it just before the last of them (board DqZaakBesluiten: Overview,
		 * Files, Contact, Tasks, Decisions, History). The host lists the
		 * overflow tabs and selects one through its `CnTab`'s `active`.
		 *
		 * @spec openspec/specs/board-tabs-overflow-in-actions/spec.md#requirement-board-tabs-list-their-overflow-in-the-actions-menu
		 */
		overflowInNavEnd: {
			type: Boolean,
			default: false,
		},

		/**
		 * In the board look, keep a `line` strip on one row: the tabs that do
		 * not fit its width are hidden under a last tab, "More", that opens a
		 * menu of them. A section picked there opens and the last tab takes its
		 * name and count; it keeps that name, closed, when another tab opens.
		 * The visible tabs never move. `false` lets the strip wrap as before.
		 *
		 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab
		 */
		fitWidth: {
			type: Boolean,
			default: true,
		},

		/** Name of the menu that lists the `overflow` tabs. */
		moreLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'More'),
		},
	},

	emits: [
		/** The selected tab changed. Payload: the new active tab's index. */
		'update:activeIndex',
	],

	setup(props, { emit }) {
		const { isBoard, lookClass: boardClass } = useLook(props)
		// The board strip: a `line` strip in the board look.
		const boardStrip = computed(() => isBoard.value && props.variant === 'line')
		// Registered children, in mount order.
		const tabs = reactive([])
		const activeUid = ref(null)
		const navButtons = ref([])
		const nav = ref(null)
		// Whether the selection was chosen (a tab declared `active`, or the
		// user picked one) rather than defaulted to the first tab registered.
		let selectionChosen = false

		/**
		 * Register a child tab. The first child to register wins the initial
		 * selection unless a later one declares itself `active`. Disabled tabs
		 * never take the initial selection.
		 *
		 * @param {object} tab Child descriptor.
		 *
		 * @return {void}
		 */
		function register(tab) {
			tabs.push(tab)
			if (tab.disabled) {
				return
			}
			if (tab.active) {
				activeUid.value = tab.uid
				selectionChosen = true
				return
			}
			if (activeUid.value === null) {
				activeUid.value = tab.uid
				return
			}
			// A tab under "More" only held the default selection because it
			// registered first. The first tab that is actually in the strip
			// takes it over, unless somebody chose.
			if (!selectionChosen && !tab.overflow) {
				const current = tabs.find((candidate) => candidate.uid === activeUid.value)
				if (current && current.overflow) {
					activeUid.value = tab.uid
				}
			}
		}

		/**
		 * Drop a child that is unmounting, moving the selection to its nearest
		 * remaining neighbour when it was the active one. Closable tabs rely on
		 * this; without it the strip would render with nothing selected.
		 *
		 * @param {number} uid The child's instance uid.
		 *
		 * @return {void}
		 */
		function unregister(uid) {
			const index = tabs.findIndex((tab) => tab.uid === uid)
			if (index !== -1) {
				tabs.splice(index, 1)
			}
			if (activeUid.value === uid) {
				const neighbour = tabs[index] || tabs[index - 1] || tabs[0] || null
				activeUid.value = neighbour ? neighbour.uid : null
			}
		}

		/**
		 * Make a child the visible one.
		 *
		 * @param {number} uid The child's instance uid.
		 * @param {{force?: boolean}} [options] `force` skips the tab's `beforeSelect`.
		 *
		 * @return {Promise<boolean>} False when the tab's `beforeSelect` refused.
		 */
		function select(uid, options = {}) {
			selectionChosen = true
			if (activeUid.value === uid) {
				return Promise.resolve(true)
			}
			const guard = options.force === true ? null : tabs.find((tab) => tab.uid === uid)?.beforeSelect
			if (typeof guard !== 'function') {
				commitSelection(uid)
				return Promise.resolve(true)
			}
			// The tab asked to be consulted first: the strip stays where it is
			// until the answer is in, and stays there when the answer is no.
			return Promise.resolve(guard()).then((mayOpen) => {
				if (mayOpen === false) {
					return false
				}
				commitSelection(uid)
				return true
			})
		}

		/**
		 * Make a child the visible one and tell the parent.
		 *
		 * @param {number} uid The child's instance uid.
		 *
		 * @return {void}
		 */
		function commitSelection(uid) {
			if (activeUid.value === uid) {
				return
			}
			activeUid.value = uid
			emit('update:activeIndex', tabs.findIndex((tab) => tab.uid === uid))
		}

		/**
		 * Whether a child is the visible one.
		 *
		 * @param {number} uid The child's instance uid.
		 *
		 * @return {boolean} True when this tab's panel should render.
		 */
		function isActive(uid) {
			return activeUid.value === uid
		}

		const activeIndex = computed(() => tabs.findIndex((tab) => tab.uid === activeUid.value))

		/**
		 * The tabs drawn in the strip: every tab that is not `overflow`, plus
		 * an overflow tab for as long as it is the selected one.
		 *
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-tab-counts-and-overflow
		 */
		const visibleTabs = computed(() => {
			if (props.overflowInNavEnd) {
				return navEndStrip()
			}
			return tabs.filter((tab) => boardStrip.value || !tab.overflow || tab.uid === activeUid.value)
		})

		/**
		 * The strip under `overflowInNavEnd`: the tabs that are not
		 * `overflow`, with a selected overflow tab placed before the last.
		 *
		 * @return {object[]} The tabs to draw, in order.
		 * @spec openspec/specs/board-tabs-overflow-in-actions/spec.md#requirement-an-opened-overflow-tab-joins-the-strip-before-the-last-tab
		 */
		function navEndStrip() {
			const pinned = tabs.filter((tab) => !tab.overflow)
			const opened = tabs.find((tab) => tab.overflow && tab.uid === activeUid.value)
			if (!opened) {
				return pinned
			}
			const at = Math.max(0, pinned.length - 1)
			return [...pinned.slice(0, at), opened, ...pinned.slice(at)]
		}

		/**
		 * The tabs listed under "More": overflow tabs that are not selected.
		 *
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-tab-counts-and-overflow
		 */
		const overflowTabs = computed(() => (boardStrip.value || props.overflowInNavEnd ? [] : tabs.filter((tab) => tab.overflow && tab.uid !== activeUid.value)))

		/**
		 * Whether a tab declares a count. `0` is a count; null and '' are not.
		 *
		 * @param {object} tab Child descriptor.
		 *
		 * @return {boolean} True when the count renders.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-tab-counts-and-overflow
		 */
		function hasCount(tab) {
			return tab.count !== null && tab.count !== undefined && tab.count !== ''
		}

		/**
		 * A "More" entry's text: the tab's title, and its count when it has one.
		 *
		 * @param {object} tab Child descriptor.
		 *
		 * @return {string} The menu label.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-tab-counts-and-overflow
		 */
		function overflowLabel(tab) {
			return hasCount(tab) ? `${tab.label} (${tab.count})` : tab.label
		}

		/**
		 * Select a tab picked from "More" and move focus to it in the strip,
		 * so a keyboard user lands on the tab they chose rather than on a menu
		 * button that no longer lists it.
		 *
		 * @param {object} tab Child descriptor.
		 *
		 * @return {void}
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-tab-counts-and-overflow
		 */
		function onOverflowPick(tab) {
			tab.onActivate()
			nextTick(() => {
				const button = nav.value?.querySelector(`#${tab.tabId}`)
				if (button && typeof button.focus === 'function') {
					button.focus()
				}
			})
		}

		const moreAriaLabel = computed(() => t('nextcloud-vue', 'More tabs'))

		// Fit to the width (board look). Tab widths are measured while every
		// tab is drawn and kept per tab, so a resize or a pick only re-lays out.
		const fitting = computed(() => boardStrip.value && props.fitWidth)
		const strip = ref(null)
		const moreTab = ref(null)
		const fitMenu = ref(null)
		const measureAll = ref(false)
		const availWidth = ref(0)
		const widthsVersion = ref(0)
		const moreWidth = ref(80)
		const chevronWidth = ref(24)
		const fitMenuOpen = ref(false)
		const fitMenuStyle = ref({})
		// The hidden section the last tab was given; it keeps it, closed, when
		// another tab is opened, and reads "More" again only on a fresh page.
		const carriedUid = ref(null)
		const tabWidths = new Map()
		const moreTabId = `cn-tabs-more-${Math.random().toString(36).slice(2, 10)}`
		let navGap = 4
		const BOLD_ALLOWANCE = 1.08
		// Space kept free under the More menu, and the least height it gets
		// when the tab sits near the window's bottom edge (about three items).
		const FIT_MENU_EDGE = 8
		const FIT_MENU_MIN_HEIGHT = 120

		/**
		 * Which tabs stay in the strip and which are hidden under the last
		 * tab. The last tab is given room for its widest possible label, so
		 * the visible tabs do not move when a hidden section is picked. Null
		 * while every tab fits or the tabs are being measured.
		 *
		 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab
		 */
		/**
		 * The width every tab needs side by side, or null while unmeasured.
		 */
		const tabsTotal = computed(() => {
			if (!fitting.value || measureAll.value || widthsVersion.value === 0) {
				return null
			}
			const list = visibleTabs.value
			if (list.some((tab) => !tabWidths.has(tab.uid))) {
				return null
			}
			return list.reduce((sum, tab) => sum + tabWidths.get(tab.uid), 0) + navGap * Math.max(0, list.length - 1)
		})

		// The `#nav-end` content at full size, and the bar it shares.
		const bar = ref(null)
		const navEnd = ref(null)
		const barWidth = ref(0)
		const navEndFullWidth = ref(0)
		let barGap = 8

		/**
		 * Whether the `#nav-end` content is asked to draw compact: the tabs
		 * do not all fit beside it at full size. Judged against its full
		 * width, never its current one, so giving up the label cannot undo
		 * the reason it was given up.
		 *
		 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-the-actions-menu-beside-a-full-strip-gives-up-its-label
		 */
		const navEndCompact = computed(() => {
			const total = tabsTotal.value
			if (total === null || barWidth.value <= 0 || navEndFullWidth.value <= 0) {
				return false
			}
			return total > barWidth.value - barGap - navEndFullWidth.value + 0.5
		})

		/**
		 * Read the bar's and the strip's width and, while drawn at full size,
		 * the `#nav-end` content's. The strip is read again here because the
		 * content beside it can change size without the window resizing.
		 *
		 * @return {void}
		 */
		function measureBar() {
			if (!fitting.value || !bar.value) {
				return
			}
			if (strip.value) {
				availWidth.value = strip.value.clientWidth
			}
			barWidth.value = bar.value.clientWidth
			const gap = parseFloat(getComputedStyle(bar.value).columnGap)
			barGap = Number.isFinite(gap) ? gap : 8
			if (navEnd.value && !navEndCompact.value) {
				const width = navEnd.value.getBoundingClientRect().width
				if (width > 0) {
					navEndFullWidth.value = width
				}
			}
		}

		const fitLayout = computed(() => {
			const total = tabsTotal.value
			if (total === null) {
				return null
			}
			const list = visibleTabs.value
			const avail = availWidth.value
			if (avail <= 0) {
				return null
			}
			if (total <= avail + 0.5) {
				return null
			}
			// Widths are measured with most tabs closed; the open tab is bold
			// and wider, so each is budgeted at its bold width.
			const width = (tab) => tabWidths.get(tab.uid) * BOLD_ALLOWANCE
			let used = 0
			const prefix = [0]
			for (const tab of list) {
				used += width(tab) + navGap
				prefix.push(used)
			}
			for (let kept = list.length - 1; kept >= 0; kept--) {
				const hidden = list.slice(kept)
				const reserve = Math.max(moreWidth.value, ...hidden.map((tab) => width(tab) + chevronWidth.value))
				if (prefix[kept] + reserve <= avail + 0.5) {
					return { strip: list.slice(0, kept), hidden }
				}
			}
			return { strip: [], hidden: list }
		})

		/** The tabs drawn in the strip before the last tab. */
		const stripTabs = computed(() => (fitLayout.value ? fitLayout.value.strip : visibleTabs.value))
		/** Whether the last ("More") tab is drawn. */
		const fitMenuShown = computed(() => fitLayout.value !== null)
		/** The hidden section the last tab carries, or null for "More". */
		const moreCarried = computed(() => (fitLayout.value ? fitLayout.value.hidden.find((tab) => tab.uid === carriedUid.value) || null : null))
		/** Whether the last tab is the open one. */
		const moreIsOpen = computed(() => moreCarried.value !== null && moreCarried.value.uid === activeUid.value)
		/** The hidden sections listed in the menu: all but the one the last tab carries. */
		const fitMenuTabs = computed(() => (fitLayout.value ? fitLayout.value.hidden.filter((tab) => tab !== moreCarried.value) : []))

		// A hidden section that is opened (a default, `active`, or picked) is
		// the one the last tab carries.
		watch(
			() => [fitLayout.value ? fitLayout.value.hidden.map((tab) => tab.uid).join(',') : '', activeUid.value],
			() => {
				if (fitLayout.value && fitLayout.value.hidden.some((tab) => tab.uid === activeUid.value)) {
					carriedUid.value = activeUid.value
				}
			},
			{ immediate: true },
		)

		/**
		 * Read the strip's width and, while every tab is drawn, each tab's.
		 *
		 * @return {void}
		 */
		function measureFit() {
			if (!fitting.value || !strip.value || !nav.value) {
				return
			}
			availWidth.value = strip.value.clientWidth
			measureBar()
			const gap = parseFloat(getComputedStyle(nav.value).columnGap)
			navGap = Number.isFinite(gap) ? gap : 4
			if (fitLayout.value === null) {
				const buttons = nav.value.querySelectorAll('[role="tab"]')
				stripTabs.value.forEach((tab, index) => {
					if (buttons[index]) {
						tabWidths.set(tab.uid, buttons[index].getBoundingClientRect().width)
					}
				})
				widthsVersion.value++
			}
			measureMoreTab()
		}

		/**
		 * Read the last tab once drawn: its width as "More", and what its
		 * chevron adds to a carried section's label.
		 *
		 * @return {void}
		 */
		function measureMoreTab() {
			const element = moreTab.value
			if (!element) {
				return
			}
			const chevron = element.querySelector('.cn-tabs__more-chevron')
			if (chevron) {
				const margin = parseFloat(getComputedStyle(chevron).marginInlineStart) || 0
				const extra = chevron.getBoundingClientRect().width + margin
				if (extra > 0 && Math.abs(extra - chevronWidth.value) > 1) {
					chevronWidth.value = extra
				}
			}
			const width = element.getBoundingClientRect().width
			if (moreCarried.value === null && width > 0 && Math.abs(width - moreWidth.value) > 1) {
				moreWidth.value = width
			}
		}

		/**
		 * Draw every tab once and measure them again, after a tab was added or
		 * removed or its title or count changed.
		 *
		 * @return {void}
		 */
		function remeasureFit() {
			if (!fitting.value) {
				return
			}
			fitMenuOpen.value = false
			measureAll.value = true
			nextTick(() => {
				measureFit()
				measureAll.value = false
			})
		}

		watch(
			() => visibleTabs.value.map((tab) => `${tab.uid}:${tab.label}:${tab.count}:${tab.disabled}`).join('|'),
			remeasureFit,
			{ flush: 'post' },
		)
		watch(fitting, remeasureFit, { flush: 'post' })

		/**
		 * Focus the last tab.
		 *
		 * @return {void}
		 */
		function focusMoreTab() {
			if (moreTab.value && typeof moreTab.value.focus === 'function') {
				moreTab.value.focus()
			}
		}

		/**
		 * Open the hidden sections' menu under the last tab, left-aligned with
		 * it, and focus its first item. The menu is fixed, so a page scroll
		 * does not bring its lower items into view: it is held to the room
		 * between the tab and the window's bottom edge and scrolls inside
		 * that, so a long list (a lead hides twelve sections) stays reachable
		 * on a short window.
		 *
		 * @return {void}
		 */
		function openFitMenu() {
			if (!moreTab.value || fitMenuTabs.value.length === 0) {
				return
			}
			const rect = moreTab.value.getBoundingClientRect()
			const top = Math.round(rect.bottom + 4)
			const room = (window.innerHeight || 0) - top - FIT_MENU_EDGE
			fitMenuStyle.value = {
				top: `${top}px`,
				left: `${Math.round(rect.left)}px`,
				maxHeight: `${Math.max(room, FIT_MENU_MIN_HEIGHT)}px`,
			}
			fitMenuOpen.value = true
			nextTick(() => moveFitMenuFocus(0))
		}

		/**
		 * Close the menu, optionally handing focus back to the last tab.
		 *
		 * @param {boolean} refocus Whether to focus the last tab.
		 *
		 * @return {void}
		 */
		function closeFitMenu(refocus) {
			fitMenuOpen.value = false
			if (refocus) {
				focusMoreTab()
			}
		}

		/**
		 * Open or close the menu from the chevron.
		 *
		 * @return {void}
		 */
		function toggleFitMenu() {
			if (fitMenuOpen.value) {
				closeFitMenu(true)
			} else {
				openFitMenu()
			}
		}

		/**
		 * The last tab activated: a carried section that is closed opens, so
		 * it stays one click away; "More", or the open section, opens the menu.
		 *
		 * @return {void}
		 */
		function onMoreClick() {
			if (moreCarried.value && !moreIsOpen.value) {
				moreCarried.value.onActivate()
				return
			}
			toggleFitMenu()
		}

		/**
		 * Pick a hidden section: it opens, and the last tab carries it.
		 *
		 * @param {object} tab Child descriptor.
		 *
		 * @return {void}
		 */
		function onFitPick(tab) {
			if (tab.disabled) {
				return
			}
			carriedUid.value = tab.uid
			tab.onActivate()
			closeFitMenu(true)
		}

		/**
		 * Move focus to a menu item by index, wrapping.
		 *
		 * @param {number} index Target index.
		 *
		 * @return {void}
		 */
		function moveFitMenuFocus(index) {
			const items = fitMenu.value ? [...fitMenu.value.querySelectorAll('[role="menuitem"]:not([disabled])')] : []
			if (items.length === 0) {
				return
			}
			items[((index % items.length) + items.length) % items.length].focus()
		}

		/**
		 * Up/Down/Home/End inside the menu; Escape closes it onto the last tab;
		 * Tab closes it.
		 *
		 * @param {KeyboardEvent} event The keydown event.
		 *
		 * @return {void}
		 */
		function onFitMenuKeydown(event) {
			const items = [...fitMenu.value.querySelectorAll('[role="menuitem"]:not([disabled])')]
			const current = items.indexOf(event.target)
			if (event.key === 'ArrowDown') {
				event.preventDefault()
				moveFitMenuFocus(current + 1)
			} else if (event.key === 'ArrowUp') {
				event.preventDefault()
				moveFitMenuFocus(current - 1)
			} else if (event.key === 'Home') {
				event.preventDefault()
				moveFitMenuFocus(0)
			} else if (event.key === 'End') {
				event.preventDefault()
				moveFitMenuFocus(items.length - 1)
			} else if (event.key === 'Escape') {
				event.preventDefault()
				event.stopPropagation()
				closeFitMenu(true)
			} else if (event.key === 'Tab') {
				closeFitMenu(false)
			}
		}

		/**
		 * Close the menu on a press outside it and the last tab.
		 *
		 * @param {Event} event The pointer event.
		 *
		 * @return {void}
		 */
		function onDocumentPointer(event) {
			if (!fitMenuOpen.value) {
				return
			}
			const target = event.target
			if (fitMenu.value?.contains(target) || moreTab.value?.contains(target)) {
				return
			}
			closeFitMenu(false)
		}

		/**
		 * Move the selection and DOM focus to a tab by index, skipping disabled
		 * ones. Focus has to move with the selection: in the WAI-ARIA tabs
		 * pattern only the selected tab is in the tab order, so leaving focus on
		 * a now-`tabindex="-1"` button strands the keyboard user.
		 *
		 * @param {number} index Target index (clamped to the enabled tabs).
		 *
		 * @return {void}
		 */
		function focusTab(index) {
			// The strip's own tabs only: the arrow keys walk what is drawn, and
			// the "More" menu has its own keyboard handling.
			const enabled = stripTabs.value.filter((tab) => !tab.disabled)
			if (enabled.length === 0) {
				return
			}
			const wrapped = ((index % enabled.length) + enabled.length) % enabled.length
			const target = enabled[wrapped]
			const position = stripTabs.value.indexOf(target)
			select(target.uid)
			const button = navButtons.value?.[position]
			if (button && typeof button.focus === 'function') {
				button.focus()
			}
		}

		/**
		 * Left/Right/Home/End navigation inside the strip.
		 *
		 * @param {KeyboardEvent} event The keydown event.
		 *
		 * @return {void}
		 */
		function onNavKeydown(event) {
			const onMore = moreTab.value !== null && event.target === moreTab.value
			if (onMore && event.key === 'ArrowDown') {
				event.preventDefault()
				openFitMenu()
				return
			}
			const enabled = stripTabs.value.filter((tab) => !tab.disabled)
			// The last ("More") tab is the walk's final stop.
			const count = enabled.length + (fitMenuShown.value ? 1 : 0)
			const current = onMore ? enabled.length : enabled.findIndex((tab) => tab.uid === activeUid.value)
			let next = null

			if (event.key === 'ArrowRight') {
				next = current + 1
			} else if (event.key === 'ArrowLeft') {
				next = current - 1
			} else if (event.key === 'Home') {
				next = 0
			} else if (event.key === 'End') {
				next = count - 1
			}

			if (next === null || count === 0) {
				return
			}
			event.preventDefault()
			const wrapped = ((next % count) + count) % count
			if (fitMenuShown.value && wrapped === enabled.length) {
				if (moreCarried.value) {
					select(moreCarried.value.uid)
				}
				focusMoreTab()
				return
			}
			focusTab(wrapped)
		}

		/**
		 * Scroll the strip so the selected tab is wholly in view.
		 *
		 * @return {void}
		 */
		function revealActiveTab() {
			const strip = nav.value
			const button = strip?.querySelector('[role="tab"][aria-selected="true"]')
			if (!strip || !button) {
				return
			}
			const stripRect = strip.getBoundingClientRect()
			const rect = button.getBoundingClientRect()
			if (rect.left < stripRect.left) {
				strip.scrollLeft -= stripRect.left - rect.left
			} else if (rect.right > stripRect.right) {
				strip.scrollLeft += rect.right - stripRect.right
			}
		}

		watch(activeUid, revealActiveTab, { flush: 'post' })

		// Whether tabs are hidden past the start or end edge of the strip.
		const moreStart = ref(false)
		const moreEnd = ref(false)

		/**
		 * Recompute which edges hide tabs; 1px of tolerance absorbs sub-pixel rounding.
		 *
		 * @return {void}
		 */
		function measureOverflow() {
			const strip = nav.value
			if (!strip) {
				return
			}
			moreStart.value = strip.scrollLeft > 1
			moreEnd.value = strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 1
		}

		let resizeObserver = null
		let fitObserver = null

		onMounted(() => {
			measureOverflow()
			measureFit()
			if (typeof document !== 'undefined') {
				document.addEventListener('mousedown', onDocumentPointer, true)
			}
			if (typeof document !== 'undefined' && document.fonts?.ready) {
				// Widths taken before the web font loaded are too narrow.
				document.fonts.ready.then(remeasureFit).catch(() => {})
			}
			if (typeof ResizeObserver === 'undefined' || !nav.value) {
				return
			}
			resizeObserver = new ResizeObserver(measureOverflow)
			resizeObserver.observe(nav.value)
			if (strip.value) {
				fitObserver = new ResizeObserver(() => {
					if (fitting.value && strip.value) {
						availWidth.value = strip.value.clientWidth
						measureBar()
						fitMenuOpen.value = false
					}
				})
				fitObserver.observe(strip.value)
				if (bar.value) {
					fitObserver.observe(bar.value)
				}
			}
		})

		// A title change or a tab added can tip the strip into overflowing without resizing it.
		onUpdated(() => {
			measureOverflow()
			measureMoreTab()
			measureBar()
		})

		onBeforeUnmount(() => {
			resizeObserver?.disconnect()
			resizeObserver = null
			fitObserver?.disconnect()
			fitObserver = null
			if (typeof document !== 'undefined') {
				document.removeEventListener('mousedown', onDocumentPointer, true)
			}
		})

		/**
		 * Scroll the strip most of a viewport towards one edge.
		 *
		 * @param {number} direction -1 towards the start, 1 towards the end.
		 *
		 * @return {void}
		 */
		function scrollStrip(direction) {
			const strip = nav.value
			if (!strip) {
				return
			}
			strip.scrollLeft += direction * Math.max(1, Math.round(strip.clientWidth * 0.6))
		}

		/**
		 * Turn a vertical wheel into a horizontal scroll while the strip overflows.
		 *
		 * @param {WheelEvent} event The wheel event.
		 *
		 * @return {void}
		 */
		function onNavWheel(event) {
			const strip = event.currentTarget
			if (strip.scrollWidth <= strip.clientWidth || event.deltaX !== 0 || event.deltaY === 0) {
				return
			}
			event.preventDefault()
			strip.scrollLeft += event.deltaY
		}

		provide(CN_TABS_INJECTION_KEY, { register, unregister, select, isActive })

		return {
			boardStrip,
			boardClass,
			bar,
			navEnd,
			navEndCompact,
			tabs,
			visibleTabs,
			overflowTabs,
			fitting,
			strip,
			moreTab,
			fitMenu,
			moreTabId,
			stripTabs,
			fitMenuShown,
			fitMenuTabs,
			fitMenuOpen,
			fitMenuStyle,
			moreCarried,
			moreIsOpen,
			onMoreClick,
			toggleFitMenu,
			onFitPick,
			onFitMenuKeydown,
			hasCount,
			overflowLabel,
			onOverflowPick,
			moreAriaLabel,
			isActive,
			activeIndex,
			nav,
			navButtons,
			moreStart,
			moreEnd,
			measureOverflow,
			scrollStrip,
			onNavKeydown,
			onNavWheel,
		}
	},
})
</script>

<style scoped>
/* The bar owns the rule under the strip so a `#nav-end` surface sits ON the
   line rather than above a line that stops where the last tab does. With no
   nav-end content the nav is the bar's only child and the result is pixel
   identical to the rule living on the nav itself. */
.cn-tabs__bar {
	/* Top-aligned so the `#nav-end` control sits on the tab row, not below it,
	   should the two sides ever differ in height. */
	align-items: flex-start;
	border-bottom: 1px solid var(--color-border);
	display: flex;
	gap: 8px;
}

/* The strip holds the scrolling nav and the edge affordances drawn over it. */
.cn-tabs__strip {
	flex: 1 1 auto;
	min-width: 0;
	position: relative;
}

.cn-tabs__nav {
	display: flex;
	gap: 4px;
	/* One row that scrolls, never a wrap: in a narrow sidebar a nine-tab strip
	   wrapped into a stack taller than the panel under it. The scrollbar is
	   hidden because it would sit between the tabs and the bar's rule and break
	   the open tab's join with its panel; a fade and a chevron on the clipped
	   edge say there is more, and the strip follows the wheel. */
	flex-wrap: nowrap;
	overflow-x: auto;
	overflow-y: hidden;
	scroll-behavior: smooth;
	scrollbar-width: none;
	/* Overhang the bar's 1px rule so the open tab's own bottom edge, drawn in
	   the panel's colour, covers it and the tab joins its panel. */
	margin-bottom: -1px;
}

.cn-tabs__nav::-webkit-scrollbar {
	display: none;
}

@media (prefers-reduced-motion: reduce) {
	.cn-tabs__nav {
		scroll-behavior: auto;
	}
}

/* A fade over the clipped edge, only on the side that hides tabs. Stops a
   pixel above the bar's rule so the rule keeps its full colour.

   z-index 2 so the fades outrank a lifted tab: CnTabsWidget puts the open tab
   at 1, and a tie goes to DOM order, which would draw that tab over the start
   fade (it precedes the tabs) while the end fade still covered it. */
.cn-tabs__strip::before,
.cn-tabs__strip::after {
	content: '';
	display: none;
	inset-block: 0 1px;
	pointer-events: none;
	position: absolute;
	width: 56px;
	z-index: 2;
}

.cn-tabs__strip::before {
	background: linear-gradient(to right, var(--color-main-background) 30%, transparent);
	inset-inline-start: 0;
}

.cn-tabs__strip::after {
	background: linear-gradient(to left, var(--color-main-background) 30%, transparent);
	inset-inline-end: 0;
}

.cn-tabs__strip--more-start::before,
.cn-tabs__strip--more-end::after {
	display: block;
}

/* Doubled selector for the same reason as `.cn-tabs__nav .cn-tabs__nav-item`:
   Nextcloud's own `button` rule would otherwise give this a border, a fill
   and a margin. */
.cn-tabs__strip .cn-tabs__scroll {
	align-items: center;
	background: none;
	border: 0;
	border-radius: 0;
	color: var(--color-main-text);
	cursor: pointer;
	display: flex;
	/* Pushed down a little so the chevron sits level with the tab labels. */
	inset-block: 2px 0;
	justify-content: center;
	margin: 0;
	min-height: 0;
	padding: 0;
	position: absolute;
	width: 28px;
	z-index: 3;
}

/* Nextcloud's `button:hover` rule would otherwise fill the chevron. */
.cn-tabs__strip .cn-tabs__scroll:hover,
.cn-tabs__strip .cn-tabs__scroll:focus {
	background: none;
}

.cn-tabs__scroll--start {
	inset-inline-start: 0;
}

.cn-tabs__scroll--end {
	inset-inline-end: 0;
}

/* The count behind a tab's title. Full-contrast text on the page background,
   so it reads on the idle tab's darker fill and on the open tab alike. */
.cn-tabs__count {
	background-color: var(--color-main-background);
	border: 1px solid var(--color-border-dark);
	border-radius: var(--border-radius-pill, 100px);
	color: var(--color-main-text);
	display: inline-block;
	font-size: 0.85em;
	line-height: 1.4;
	margin-inline-start: 6px;
	min-width: 1.4em;
	padding: 0 6px;
	text-align: center;
}

.cn-tabs__more {
	align-items: center;
	display: flex;
	flex: 0 0 auto;
}

/* Keeps a "More" entry's text on the menu's text column without drawing an icon. */
.cn-tabs__more-spacer {
	display: inline-block;
	width: 20px;
}

.cn-tabs__nav-end {
	align-items: center;
	display: flex;
	flex: 0 0 auto;
	gap: 4px;
	/* No min-height. This used to hard-code 38px to mirror the old nav item's
	   vertical box, but the folder-tab restyle changed that box to 33px, and
	   because the bar is `align-items: flex-start` the taller nav-end then drove
	   the BAR's height. The bar's bottom rule sank 6px below the tab row, so the
	   open tab no longer met the panel it is drawn as joined to. Letting the
	   control size to its own content keeps the rule on the tab row whatever the
	   nav item's box becomes, so the two cannot drift apart again. */
	min-height: 0;
}

/* Folder tabs, not underlined labels. An underline is the weakest possible
   affordance on a strip that already carries icons: with nine tabs on a dossiq
   case the row read as a sentence of links, and only the 2px rule said which
   one was open. Giving the inactive tabs their own darker surface makes the
   strip legible as a control at a glance, and the active tab, sharing the
   panel's background and punching a hole in the bar's rule, reads as the sheet
   in front. */
.cn-tabs__nav-item {
	background-color: var(--color-background-dark);
	/* `--color-border-dark`, not `--color-border`: the latter is the same
	   #ededed as `--color-background-dark` in the stock light theme, so a tab
	   drawn with it has no visible edge against its own fill. */
	border: 1px solid var(--color-border-dark);
	border-bottom: none;
	border-radius: var(--cn-tab-radius, var(--border-radius-large, 8px)) var(--cn-tab-radius, var(--border-radius-large, 8px)) 0 0;
	/* Full-contrast label, not `--color-text-maxcontrast`. On the old
	   transparent strip maxcontrast sat on white at 5.3:1; on this darker
	   surface the same pair measures 4.55:1, which clears WCAG AA by 0.05 and
	   would not survive a themed instance shifting either token. A real tab
	   strip carries its selection in the surface and the weight anyway, so
	   nothing is lost by giving every label the readable colour. */
	color: var(--color-main-text);
	cursor: pointer;
	font-weight: normal;
	padding: 8px 12px;
	white-space: nowrap;
	/* Match the `#nav-end` control's own height. The bar is a flex row, so
	   whichever side is taller sets the bar's height and therefore where its
	   bottom rule lands. When the control was the taller one the rule sat below
	   the tab row and showed as a line under the open tab, breaking the join to
	   the panel. Sizing both sides the same is what keeps the rule ON the tab
	   row; `inline-flex` centres the label inside the taller box. */
	align-items: center;
	box-sizing: border-box;
	display: inline-flex;
	min-height: var(--default-clickable-area, 34px);
}

/* Nextcloud's server stylesheet gives every plain `button` a 3px bottom margin
   with a selector that outscores the scoped rule above, which floated the tabs
   above the bar's rule inside a real page. The parent class wins on
   specificity rather than on `!important` or source order. */
.cn-tabs__nav .cn-tabs__nav-item {
	margin-block-end: 0;
}

.cn-tabs__nav--justified .cn-tabs__nav-item {
	flex: 1 1 0;
}

.cn-tabs__nav-item:hover,
.cn-tabs__nav-item:focus-visible {
	background-color: var(--color-background-hover);
	color: var(--color-main-text);
}

/* Inside the box: the scrolling strip clips anything drawn outside a tab. */
.cn-tabs__nav-item:focus-visible {
	outline-offset: -2px;
}

.cn-tabs__nav-item[disabled] {
	cursor: default;
	opacity: 0.5;
}

.cn-tabs__nav-item[disabled]:hover {
	background-color: var(--color-background-dark);
	color: var(--color-main-text);
}

/* The open tab: the panel's own background, and a bottom border painted in
   that same background so it erases the bar's rule underneath and the tab
   joins the sheet below it. The primary-coloured top bar is what carries the
   selection at a glance. It is a straight bar that stops where the corner
   curve starts, never a border that bends into the radius, and being a border
   it survives forced-colours mode, which drops background colours. */
.cn-tabs__nav-item--active {
	background-color: var(--color-main-background);
	border-bottom: 1px solid var(--color-main-background);
	color: var(--color-main-text);
	font-weight: bold;
	position: relative;
}

.cn-tabs__nav-item--active::before {
	border-top: 2px solid var(--color-primary-element);
	content: '';
	inset-block-start: -1px;
	inset-inline: var(--cn-tab-radius, var(--border-radius-large, 8px));
	pointer-events: none;
	position: absolute;
}

.cn-tabs__content {
	padding-top: 12px;
}

.cn-tabs--card .cn-tabs__content {
	border: 1px solid var(--color-border);
	border-top: none;
	padding: 12px;
}

/* Segmented variant: the strip is a pill switch that stands on its own, so
   the bar's rule and the tab-joins-panel treatment are both dropped. */
.cn-tabs--segmented .cn-tabs__bar {
	border-bottom: none;
}

.cn-tabs--segmented .cn-tabs__strip {
	flex: 0 1 auto;
}

.cn-tabs--segmented .cn-tabs__nav {
	gap: 4px;
	margin-bottom: 0;
	padding: 4px;
	border-radius: var(--cn-tab-radius, var(--border-radius-container, var(--border-radius-large, 10px)));
	background-color: var(--color-background-dark);
}

.cn-tabs--segmented .cn-tabs__nav-item {
	border: 1px solid transparent;
	border-radius: var(--cn-tab-radius, var(--border-radius-element, var(--border-radius-large, 8px)));
	background-color: transparent;
	font-weight: 600;
	padding: 6px 16px;
}

.cn-tabs--segmented .cn-tabs__nav-item:hover {
	background-color: var(--color-background-hover);
}

/* The open segment is the raised one. Its border survives forced-colours
   mode, which drops the background and the shadow. */
.cn-tabs--segmented .cn-tabs__nav-item--active {
	border: 1px solid var(--color-border-dark);
	background-color: var(--color-main-background);
	box-shadow: 0 1px 2px var(--color-box-shadow);
	font-weight: 600;
	padding-top: 6px;
}

/* Underline variant (board LpBeheerAlgemeen): plain labels on the bar's rule,
   the open one carried by a 3px primary underline that sits on that rule. The
   strip wraps onto a second row rather than scrolling. */
.cn-tabs--underline .cn-tabs__nav {
	flex-wrap: wrap;
	overflow: visible;
}

/* `margin: 0`: a tab is a <button>, and Nextcloud's core stylesheet gives
   every plain button a 3px margin, which put the tabs 7px apart and 3px low
   (DqInstellingen: 4px apart, on the strip's top). The nldesign theme sets a
   button's weight, corner and border width with `!important` through its
   button tokens, which drew every tab bold with a 1px underline; the tab
   hands its own values to those tokens. */
.cn-tabs--underline .cn-tabs__nav-item {
	--nldesign-component-button-font-weight: 500;
	--nldesign-component-button-border-radius: 0;
	--nldesign-component-button-border-width: 0 0 3px;
	background-color: transparent;
	border: 0;
	border-bottom: 3px solid transparent;
	border-radius: 0;
	color: var(--cn-board-text-soft, var(--color-main-text));
	font-size: 14px;
	font-weight: 500;
	gap: 8px;
	margin: 0;
	min-height: 44px;
	padding: 0 9px;
}

.cn-tabs--underline .cn-tabs__nav-item:hover,
.cn-tabs--underline .cn-tabs__nav-item:focus-visible {
	background-color: transparent;
	border-bottom-color: var(--color-border-dark);
	color: var(--color-main-text);
}

.cn-tabs--underline .cn-tabs__nav-item[disabled]:hover {
	background-color: transparent;
	border-bottom-color: transparent;
}

.cn-tabs--underline .cn-tabs__nav-item--active,
.cn-tabs--underline .cn-tabs__nav-item--active:hover,
.cn-tabs--underline .cn-tabs__nav-item--active:focus-visible {
	--nldesign-component-button-font-weight: 700;
	border-bottom: 3px solid var(--color-primary-element);
	color: var(--color-main-text);
	font-weight: 700;
	padding-top: 0;
}

.cn-tabs--underline .cn-tabs__count {
	margin-inline-start: 0;
}

.cn-tabs--underline .cn-tabs__content {
	padding-top: 20px;
}
</style>
