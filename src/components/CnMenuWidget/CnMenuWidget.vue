<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-menu-widget"
		:class="rootClasses"
		@keydown.esc.stop="onEscape">
		<!-- The card title a detail page's side column hands a self-titled
		     widget (PqCampagne "In deze campagne"). -->
		<h3
			v-if="heading"
			class="cn-menu-widget__title"
			:class="headingClasses"
			data-testid="cn-menu-widget-title">
			{{ heading }}
		</h3>
		<!-- Empty state -->
		<div
			v-if="isEmpty"
			class="cn-menu-widget__empty"
			:class="{ 'cn-menu-widget__empty--clickable': isInEditMode }"
			:role="isInEditMode ? 'button' : null"
			:tabindex="isInEditMode ? 0 : -1"
			@click="onEmptyStateClick"
			@keyup.enter="onEmptyStateClick"
			@keyup.space="onEmptyStateClick">
			<span class="cn-menu-widget__empty-icon" aria-hidden="true">⚙</span>
			<span>{{ t('nextcloud-vue', 'No menu items yet — click the gear icon to add some.') }}</span>
		</div>

		<!-- Tree style -->
		<ul
			v-else-if="effectiveStyle === 'tree'"
			class="cn-menu-widget__tree"
			role="tree">
			<CnMenuTreeNode
				v-for="(item, idx) in items"
				:key="`tree-${idx}`"
				:item="item"
				:depth="1"
				:showIcons="showIcons"
				:expandedByDefault="expandedByDefault"
				:activePath="activePath"
				:activeLeafKey="activeLeafKey"
				:currentKey="`${idx}`"
				:activeHighlight="activeItemHighlight"
				@navigate="onTreeNavigate" />
		</ul>

		<!-- Megamenu style -->
		<div
			v-else-if="effectiveStyle === 'megamenu'"
			class="cn-menu-widget__megamenu">
			<ul
				class="cn-menu-widget__bar"
				role="menubar">
				<li
					v-for="(item, idx) in items"
					:key="`mega-top-${idx}`"
					role="none"
					class="cn-menu-widget__bar-item">
					<component
						:is="isTopLink(item) ? 'a' : 'button'"
						:ref="(el) => setTopRef(el, idx)"
						v-bind="isTopLink(item) ? linkAttrs(item) : { type: 'button' }"
						role="menuitem"
						class="cn-menu-widget__bar-button"
						:class="topItemClass(`${idx}`)"
						:aria-haspopup="hasChildren(item) ? 'menu' : null"
						:aria-expanded="megaOpenIndex === idx ? 'true' : 'false'"
						@click="isTopLink(item) ? onLinkClick($event, item) : onMegaTopClick(idx, item)"
						@keydown="onMegaTopKey($event, idx, item)">
						<span v-if="showIcons" class="cn-menu-widget__icon" :class="{ 'cn-menu-widget__icon--hidden': !item.icon }">
							<CnMenuItemIcon v-if="item.icon" :icon="item.icon" />
						</span>
						<span class="cn-menu-widget__label">{{ item.label }}</span>
						<OpenInNew v-if="item.openInNewTab === true"
							class="cn-menu-widget__new-tab"
							:size="14"
							:title="t('nextcloud-vue', 'Opens in a new tab')" />
					</component>
				</li>
			</ul>
			<div
				v-if="megaOpenIndex !== null && hasChildren(items[megaOpenIndex])"
				ref="megaPanel"
				class="cn-menu-widget__mega-panel"
				role="menu">
				<div
					v-for="(child, childIdx) in items[megaOpenIndex].children"
					:key="`mega-group-${childIdx}`"
					class="cn-menu-widget__mega-group">
					<component
						:is="isLink(child) ? 'a' : 'button'"
						v-bind="itemAttrs(child)"
						role="menuitem"
						class="cn-menu-widget__mega-group-title"
						:class="topItemClass(`${megaOpenIndex}.${childIdx}`)"
						@click="onLinkClick($event, child)">
						<span v-if="showIcons" class="cn-menu-widget__icon" :class="{ 'cn-menu-widget__icon--hidden': !child.icon }">
							<CnMenuItemIcon v-if="child.icon" :icon="child.icon" />
						</span>
						<span class="cn-menu-widget__label">{{ child.label }}</span>
						<OpenInNew v-if="child.openInNewTab === true"
							class="cn-menu-widget__new-tab"
							:size="14"
							:title="t('nextcloud-vue', 'Opens in a new tab')" />
					</component>
					<ul
						v-if="hasChildren(child)"
						class="cn-menu-widget__mega-leaves">
						<li
							v-for="(leaf, leafIdx) in child.children"
							:key="`mega-leaf-${leafIdx}`"
							role="none">
							<component
								:is="isLink(leaf) ? 'a' : 'button'"
								v-bind="itemAttrs(leaf)"
								role="menuitem"
								class="cn-menu-widget__mega-leaf"
								:class="topItemClass(`${megaOpenIndex}.${childIdx}.${leafIdx}`)"
								@click="onLinkClick($event, leaf)">
								<span v-if="showIcons" class="cn-menu-widget__icon" :class="{ 'cn-menu-widget__icon--hidden': !leaf.icon }">
									<CnMenuItemIcon v-if="leaf.icon" :icon="leaf.icon" />
								</span>
								<span class="cn-menu-widget__label">{{ leaf.label }}</span>
								<OpenInNew v-if="leaf.openInNewTab === true"
									class="cn-menu-widget__new-tab"
									:size="14"
									:title="t('nextcloud-vue', 'Opens in a new tab')" />
							</component>
						</li>
					</ul>
				</div>
			</div>
		</div>

		<!-- Dropdown style (default) -->
		<ul
			v-else
			class="cn-menu-widget__bar"
			:class="{ 'cn-menu-widget__bar--vertical': orientation === 'vertical' }"
			role="menubar">
			<li
				v-for="(item, idx) in items"
				:key="`drop-top-${idx}`"
				:ref="(el) => setBarItemRef(el, idx)"
				role="none"
				class="cn-menu-widget__bar-item">
				<component
					:is="isTopLink(item) ? 'a' : 'button'"
					:ref="(el) => setTopRef(el, idx)"
					v-bind="isTopLink(item) ? linkAttrs(item) : { type: 'button' }"
					role="menuitem"
					class="cn-menu-widget__bar-button"
					:class="topItemClass(`${idx}`)"
					:aria-haspopup="hasChildren(item) ? 'menu' : null"
					:aria-expanded="dropOpenIndex === idx ? 'true' : 'false'"
					@click="isTopLink(item) ? onLinkClick($event, item) : onDropdownTopClick(idx, item)"
					@keydown.tab="onDropdownTab($event, idx)"
					@keydown.enter="onDropdownTopEnter($event, idx, item)"
					@keydown.space.prevent="onDropdownTopClick(idx, item)"
					@keydown.down.prevent="openDropdown(idx, true)">
					<span v-if="showIcons" class="cn-menu-widget__icon" :class="{ 'cn-menu-widget__icon--hidden': !item.icon }">
						<CnMenuItemIcon v-if="item.icon" :icon="item.icon" />
					</span>
					<span class="cn-menu-widget__label">{{ item.label }}</span>
					<OpenInNew v-if="item.openInNewTab === true"
						class="cn-menu-widget__new-tab"
						:size="14"
						:title="t('nextcloud-vue', 'Opens in a new tab')" />
					<ChevronDown v-if="hasChildren(item)" class="cn-menu-widget__caret" :size="16" />
				</component>
				<ul
					v-if="dropOpenIndex === idx && hasChildren(item)"
					class="cn-menu-widget__dropdown"
					role="menu">
					<li
						v-for="(child, childIdx) in item.children"
						:key="`drop-child-${childIdx}`"
						role="none"
						class="cn-menu-widget__dropdown-item-wrap"
						@mouseenter="hasChildren(child) && (flyoutOpenKey = `${idx}.${childIdx}`)">
						<component
							:is="isLink(child) ? 'a' : 'button'"
							v-bind="itemAttrs(child)"
							role="menuitem"
							class="cn-menu-widget__dropdown-item"
							:class="topItemClass(`${idx}.${childIdx}`)"
							@click="onLinkClick($event, child)"
							@keydown.tab="onDropdownTab($event, idx)">
							<span v-if="showIcons" class="cn-menu-widget__icon" :class="{ 'cn-menu-widget__icon--hidden': !child.icon }">
								<CnMenuItemIcon v-if="child.icon" :icon="child.icon" />
							</span>
							<span class="cn-menu-widget__label">{{ child.label }}</span>
							<OpenInNew v-if="child.openInNewTab === true"
								class="cn-menu-widget__new-tab"
								:size="14"
								:title="t('nextcloud-vue', 'Opens in a new tab')" />
							<span v-if="hasChildren(child)" class="cn-menu-widget__caret cn-menu-widget__caret--right" aria-hidden="true">▸</span>
						</component>
						<ul
							v-if="flyoutOpenKey === `${idx}.${childIdx}` && hasChildren(child)"
							class="cn-menu-widget__flyout"
							role="menu">
							<li
								v-for="(leaf, leafIdx) in child.children"
								:key="`drop-leaf-${leafIdx}`"
								role="none">
								<component
									:is="isLink(leaf) ? 'a' : 'button'"
									v-bind="itemAttrs(leaf)"
									role="menuitem"
									class="cn-menu-widget__dropdown-item"
									:class="topItemClass(`${idx}.${childIdx}.${leafIdx}`)"
									@click="onLinkClick($event, leaf)"
									@keydown.tab="onDropdownTab($event, idx)">
									<span v-if="showIcons" class="cn-menu-widget__icon" :class="{ 'cn-menu-widget__icon--hidden': !leaf.icon }">
										<CnMenuItemIcon v-if="leaf.icon" :icon="leaf.icon" />
									</span>
									<span class="cn-menu-widget__label">{{ leaf.label }}</span>
									<OpenInNew v-if="leaf.openInNewTab === true"
										class="cn-menu-widget__new-tab"
										:size="14"
										:title="t('nextcloud-vue', 'Opens in a new tab')" />
								</component>
							</li>
						</ul>
					</li>
				</ul>
			</li>
		</ul>
		<p
			v-if="!isEmpty && showsGroupsLine"
			class="cn-menu-widget__groups-line"
			data-testid="cn-menu-widget-groups-line">
			{{ t('nextcloud-vue', 'You only see the items for your groups') }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import CnMenuItemIcon from './CnMenuItemIcon.vue'
import CnMenuTreeNode from './CnMenuTreeNode.vue'
import { cnFetchJson } from '../../utils/cnFetch.js'
import { normalizeFacets } from '../../utils/facets.js'
import { followLinkClick } from '../../utils/linkNavigation.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { passesContextPredicates } from '../../utils/visibleIfContext.js'
import { computeActivePath, isActiveItem, isRouterPath, menuHasGroupItems, menuItemLinkAttrs, menuLinkAttrs, routerBase, toRoutePath } from './menuActive.js'

const VALID_STYLES = ['dropdown', 'megamenu', 'tree']

/**
 * An item's label with its count in it (`countLabel`): a string, or
 * `{ one, other }` picked by the count, as a header pill's countLabel, with `{count}` filled in after
 * the host translates it ("2 nieuwsbrieven", PqCampagne). '' when the item
 * declares none, so the count shows as the badge at the row's end instead.
 *
 * @param {unknown} declared The item's `countLabel`.
 * @param {number} count The count read through `countFrom`.
 * @param {(key: string) => string} translate The host translate function.
 * @return {string} The label, or ''.
 */
function countLabelOf(declared, count, translate) {
	let text = ''
	if (typeof declared === 'string') {
		text = declared
	} else if (declared && typeof declared === 'object') {
		text = count === 1 ? declared.one : (declared.other || declared.one)
	}
	if (typeof text !== 'string' || text === '') {
		return ''
	}
	return translate(text).replace(/\{count\}/g, String(count))
}
const VALID_ORIENTATIONS = ['horizontal', 'vertical']
const VALID_HIGHLIGHTS = ['background', 'underline', 'left-bar', 'none']

/**
 * A filter map as the list endpoint takes it: an operator as `field[op]`
 * (`{ supersededBy: { isnull: true } }` reads `supersededBy[isnull]=true`).
 *
 * @param {object|undefined} filter The filter map.
 * @return {object} The query pairs.
 */
function listQueryOf(filter) {
	const query = {}
	for (const [key, value] of Object.entries(filter || {})) {
		if (value && typeof value === 'object' && !Array.isArray(value)) {
			for (const [op, operand] of Object.entries(value)) {
				query[`${key}[${op}]`] = operand
			}
		} else {
			query[key] = value
		}
	}
	return query
}

/**
 * CnMenuWidget — renders a hierarchical navigation widget with three visual
 * styles (dropdown, megamenu, tree) and active-item highlighting based on
 * `window.location.pathname`.
 *
 * Active-item detection runs on mount and whenever `items` or the URL change;
 * ancestors of the active leaf are flagged "in-path" so the configured
 * highlight (`underline`, `background`, `left-bar`, `none`) renders
 * consistently. Keyboard navigation follows the WAI-ARIA Menu/Menubar pattern.
 *
 * Open dropdown/megamenu panels close on: re-clicking the toggle, Escape,
 * Tab, navigating a leaf, and clicking ANYWHERE else — including empty space
 * elsewhere in the widget itself, not just outside it entirely (a
 * document-level listener that checks containment against the open toggle
 * button + its own panel specifically, since the panels are plain in-DOM
 * markup, not a teleported popover with its own outside-click handling).
 *
 * @spec openspec/changes/cn-widget-library/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnMenuWidget',

	components: {
		CnMenuTreeNode,
		CnMenuItemIcon,
		ChevronDown,
		OpenInNew,
	},

	inject: {
		/** Host translate function provided by CnAppRoot, for the item labels. */
		cnTranslate: { default: () => (key) => key },
		/** Detail-page object context (`{ objectId, object }`), for `@objectId` in a `countFrom` filter. */
		cnObjectContext: { default: null },
	},

	props: {
		/**
		 * Persisted widget content `{items, style, orientation, showIcons,
		 * expandedByDefault, activeItemHighlight}`.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** Whether the current user is an admin (pairs with `canEdit`). */
		isAdmin: {
			type: Boolean,
			default: false,
		},

		/** Whether the surrounding shell is in edit mode. */
		canEdit: {
			type: Boolean,
			default: false,
		},

		/** Card title, from the detail page host on the board look. */
		title: {
			type: String,
			default: '',
		},

		/** The detail page's record id, for `@objectId` in a `countFrom` filter. */
		objectId: {
			type: [String, Number],
			default: null,
		},

		/** The detail page's record, for an item's `visibleIf` on `object.<field>`. */
		objectData: {
			type: Object,
			default: null,
		},
	},

	emits: [
		/** Fired when the empty-state gear is clicked in edit mode. */
		'edit-request',
	],

	data() {
		return {
			dropOpenIndex: null,
			flyoutOpenKey: null,
			megaOpenIndex: null,
			currentLocation: this.readLocation(),
			topRefs: [],
			barItemRefs: [],
			/** Children read through `childrenFrom`, keyed by the item's dotted path. */
			fetchedChildren: {},
			/** Counts read through `countFrom`, keyed by the item's dotted path. */
			fetchedCounts: {},
		}
	},

	computed: {
		/**
		 * The configured menu items.
		 *
		 * @return {object[]} the items array.
		 */
		items() {
			const arr = this.content?.items
			if (!Array.isArray(arr)) {
				return []
			}
			// Labels are manifest strings: they go through the app's translate,
			// children included, so "Case types" reads "Zaaktypen" (DqCatalogus).
			// An item with `childrenFrom` adds the children read for it after
			// its declared ones; those are data, not manifest strings.
			const translate = typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
			// An item's `visibleIf` reads the detail page's record as `object.<field>`
			// (PqCampagne's article line only while the campaign has page content).
			const record = { object: this.objectContext().object ?? null }
			const translated = (list, prefix) => list.map((item, idx) => {
				if (!item || typeof item !== 'object') {
					return item
				}
				if (item.visibleIf && typeof item.visibleIf === 'object' && !passesContextPredicates(item.visibleIf, record)) {
					return null
				}
				const out = { ...item }
				if (typeof item.label === 'string' && item.label !== '') {
					out.label = translate(item.label)
				}
				const key = prefix === '' ? `${idx}` : `${prefix}.${idx}`
				if (typeof this.fetchedCounts[key] === 'number') {
					const counted = countLabelOf(item.countLabel, this.fetchedCounts[key], translate)
					if (counted !== '') {
						out.label = counted
					} else {
						out.count = this.fetchedCounts[key]
					}
				}
				const declared = Array.isArray(item.children) ? translated(item.children, key) : null
				const fetched = this.fetchedChildren[key]
				if (fetched && fetched.length > 0) {
					out.children = [...(declared || []), ...fetched]
				} else if (declared) {
					out.children = declared
				}
				return out
			}).filter((item) => item !== null)
			return translated(arr, '')
		},

		/**
		 * Whether the menu has no items.
		 *
		 * @return {boolean} true when empty.
		 */
		isEmpty() {
			return this.items.length === 0
		},

		/**
		 * The widget heading: the host's card title, else the content's own
		 * `title` (REQ-MENU-001).
		 *
		 * @return {string} the heading, '' for none.
		 */
		heading() {
			if (this.title) {
				return this.title
			}
			return typeof this.content?.title === 'string' ? this.content.title : ''
		},

		/**
		 * How the heading shows, as LpMenuWidget draws it: the widget's own
		 * title heads a tree as the card title, and a bar or mega menu keeps
		 * it for screen readers only. A title the host hands in keeps the
		 * side-column look.
		 *
		 * @return {object} the heading's modifier classes.
		 */
		headingClasses() {
			const own = !this.title
			return {
				'cn-menu-widget__title--card': own,
				'cn-menu-widget__title--hidden': own && this.effectiveStyle !== 'tree',
			}
		},

		/**
		 * Whether to say under the menu that the reader sees only the items
		 * for their groups: some item of the full tree has groups (REQ-MENU-001).
		 *
		 * @return {boolean} true when the menu is filtered per group.
		 */
		showsGroupsLine() {
			return menuHasGroupItems(this.content)
		},

		/**
		 * The validated visual style (default `dropdown`).
		 *
		 * @return {string} one of dropdown/megamenu/tree.
		 */
		effectiveStyle() {
			const s = this.content?.style
			return VALID_STYLES.includes(s) ? s : 'dropdown'
		},

		/**
		 * The validated orientation (tree is always vertical).
		 *
		 * @return {string} `horizontal` or `vertical`.
		 */
		orientation() {
			const o = this.content?.orientation
			if (this.effectiveStyle === 'tree') {
				return 'vertical'
			}
			return VALID_ORIENTATIONS.includes(o) ? o : 'horizontal'
		},

		/**
		 * Whether item icons render (default true).
		 *
		 * @return {boolean} the showIcons flag.
		 */
		showIcons() {
			return this.content?.showIcons !== false
		},

		/**
		 * Whether tree nodes start expanded.
		 *
		 * @return {boolean} the expandedByDefault flag.
		 */
		expandedByDefault() {
			return this.content?.expandedByDefault === true
		},

		/**
		 * The validated active-item highlight style (default `underline`).
		 *
		 * @return {string} one of background/underline/left-bar/none.
		 */
		activeItemHighlight() {
			const h = this.content?.activeItemHighlight
			return VALID_HIGHLIGHTS.includes(h) ? h : 'underline'
		},

		/**
		 * Whether the widget is in edit mode (empty-state gear clickable).
		 *
		 * @return {boolean} true when admin + canEdit.
		 */
		isInEditMode() {
			return this.isAdmin === true && this.canEdit === true
		},

		/**
		 * The root style/highlight/orientation CSS classes.
		 *
		 * @return {object} the class map.
		 */
		rootClasses() {
			return {
				[`cn-menu-widget--style-${this.effectiveStyle}`]: true,
				[`cn-menu-widget--highlight-${this.activeItemHighlight}`]: true,
				[`cn-menu-widget--orientation-${this.orientation}`]: true,
				'cn-menu-widget--expanded': this.expandedByDefault,
			}
		},

		/**
		 * The dotted-key path map for the current location.
		 *
		 * @return {{path: object, leafKey: string|null}} the active-path map.
		 */
		activePathMap() {
			return computeActivePath({
				items: this.items,
				currentLocation: this.currentLocation,
				base: routerBase(this.$router),
			})
		},

		/**
		 * The dotted-key → state map.
		 *
		 * @return {Record<string, string>} the path map.
		 */
		activePath() {
			return this.activePathMap.path
		},

		/**
		 * The key of the deepest active leaf.
		 *
		 * @return {string|null} the leaf key.
		 */
		activeLeafKey() {
			return this.activePathMap.leafKey
		},

		/**
		 * The detail page's record id, when the menu sits on one.
		 *
		 * @return {string|null} The id.
		 */
		recordId() {
			return this.objectContext().objectId ?? null
		},
	},

	watch: {
		'content.items': {
			handler() {
				this.loadChildrenFrom()
				this.loadCountsFrom()
			},

			immediate: true,
		},

		recordId(next, previous) {
			if (next !== previous) {
				this.loadCountsFrom()
			}
		},
	},

	mounted() {
		this.boundLocationListener = () => {
			this.currentLocation = this.readLocation()
		}
		if (typeof window !== 'undefined') {
			window.addEventListener('popstate', this.boundLocationListener)
			window.addEventListener('hashchange', this.boundLocationListener)
		}
		this.boundOutsideClickListener = this.onOutsideClick
		if (typeof document !== 'undefined') {
			document.addEventListener('click', this.boundOutsideClickListener)
		}
	},

	beforeUnmount() {
		if (typeof window !== 'undefined' && this.boundLocationListener) {
			window.removeEventListener('popstate', this.boundLocationListener)
			window.removeEventListener('hashchange', this.boundLocationListener)
		}
		if (typeof document !== 'undefined' && this.boundOutsideClickListener) {
			document.removeEventListener('click', this.boundOutsideClickListener)
		}
	},

	methods: {
		/**
		 * Read the children of every item that declares `childrenFrom`
		 * (`{ register, schema, field, url }`): one child per value the
		 * field's facet holds, labelled by the facet, linking to `url` with
		 * `{value}` filled in. A failed request leaves the item as declared.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/menu-children-from-facet/specs/menu-widget/spec.md#requirement-a-menu-item-can-take-its-children-from-a-facet
		 */
		async loadChildrenFrom() {
			const sources = []
			const walk = (list, prefix) => (Array.isArray(list) ? list : []).forEach((item, idx) => {
				const key = prefix === '' ? `${idx}` : `${prefix}.${idx}`
				const from = item && item.childrenFrom
				if (from && from.register && from.schema && from.field) {
					sources.push({ key, from })
				}
				walk(item && item.children, key)
			})
			walk(this.content?.items, '')
			const entries = await Promise.all(sources.map(async ({ key, from }) => {
				try {
					const body = await cnFetchJson(
						`/apps/openregister/api/objects/${encodeURIComponent(from.register)}/${encodeURIComponent(from.schema)}`,
						{ query: { _limit: 1, _facets: 'extend' } },
					)
					const values = normalizeFacets(body?.facets)[from.field]?.values || []
					const template = typeof from.url === 'string' ? from.url : ''
					return [key, values
						.filter((value) => value.value !== null && value.value !== undefined && value.value !== '')
						.map((value) => ({
							label: String(value.label ?? value.value),
							url: template.replace('{value}', encodeURIComponent(String(value.value))),
						}))]
				} catch {
					return [key, []]
				}
			}))
			this.fetchedChildren = Object.fromEntries(entries)
		},

		/**
		 * Read the count of every item that declares `countFrom`: the total
		 * of a register schema (`{ register, schema, filter? }`, one row
		 * asked, an operator sent as `field[op]` as the list sends it), or the rows of an endpoint (`{ url, responsePath? }`, its
		 * `total` when it answers one). A failed read draws no count.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/menu-item-counts/specs/menu-widget/spec.md#requirement-a-menu-item-can-show-a-count
		 */
		async loadCountsFrom() {
			const sources = []
			const walk = (list, prefix) => (Array.isArray(list) ? list : []).forEach((item, idx) => {
				const key = prefix === '' ? `${idx}` : `${prefix}.${idx}`
				const from = item && item.countFrom
				if (from && ((from.register && from.schema) || typeof from.url === 'string')) {
					sources.push({ key, from })
				}
				walk(item && item.children, key)
			})
			walk(this.content?.items, '')
			const ctx = this.objectContext()
			const entries = await Promise.all(sources.map(async ({ key, from }) => {
				try {
					if (from.register && from.schema) {
						const filter = resolveFilterTokens(from.filter || {}, ctx)
						if (Object.values(filter).some((value) => typeof value === 'string' && value.startsWith('@'))) {
							return [key, null]
						}
						const body = await cnFetchJson(
							`/apps/openregister/api/objects/${encodeURIComponent(from.register)}/${encodeURIComponent(from.schema)}`,
							{ query: { ...listQueryOf(filter), _limit: 1 } },
						)
						return [key, Number.isFinite(Number(body?.total)) ? Number(body.total) : null]
					}
					const body = await cnFetchJson(from.url)
					if (Number.isFinite(Number(body?.total))) {
						return [key, Number(body.total)]
					}
					const rows = from.responsePath
						? String(from.responsePath).split('.').reduce((value, part) => (value ? value[part] : undefined), body)
						: body
					return [key, Array.isArray(rows) ? rows.length : null]
				} catch {
					return [key, null]
				}
			}))
			this.fetchedCounts = Object.fromEntries(entries.filter(([, count]) => typeof count === 'number'))
		},

		/**
		 * The injected detail-page object context, unwrapped from a ref.
		 *
		 * @return {{objectId?: string, object?: object}} The context, or {}.
		 */
		objectContext() {
			const raw = this.cnObjectContext
			const value = raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw
			const injected = value && typeof value === 'object' ? value : {}
			return {
				...injected,
				objectId: this.objectId ?? injected.objectId ?? this.objectData?.id ?? null,
				object: this.objectData || injected.object || null,
			}
		},

		/**
		 * Read the current browser location into a small bag.
		 *
		 * @return {{pathname: string, host: string}} the location bag.
		 */
		readLocation() {
			if (typeof window === 'undefined' || !window.location) {
				return { pathname: '/', host: '' }
			}
			return {
				pathname: window.location.pathname || '/',
				host: window.location.host || '',
			}
		},

		/**
		 * Stash a top-level button ref by index.
		 *
		 * @param {HTMLElement} el the button element.
		 * @param {number} idx the item index.
		 * @return {void}
		 */
		setTopRef(el, idx) {
			if (el) {
				this.topRefs[idx] = el
			}
		},

		/**
		 * Stash a dropdown-style top-level `<li>` ref by index. This `<li>`
		 * contains both the toggle button and its dropdown/flyout panel, so a
		 * single containment check against it covers the whole open structure.
		 *
		 * @param {HTMLElement} el the `<li>` element.
		 * @param {number} idx the item index.
		 * @return {void}
		 */
		setBarItemRef(el, idx) {
			if (el) {
				this.barItemRefs[idx] = el
			}
		},

		/**
		 * Whether an item has children.
		 *
		 * @param {object} item the menu item.
		 * @return {boolean} true when it has a non-empty children array.
		 */
		hasChildren(item) {
			return item && Array.isArray(item.children) && item.children.length > 0
		},

		/**
		 * The active-state class for a dotted key.
		 *
		 * @param {string} key the dotted item key.
		 * @return {string} the class name (or `''`).
		 */
		topItemClass(key) {
			const state = this.activePath[key]
			if (state === 'active' || key === this.activeLeafKey) {
				return 'cn-menu-widget__item--active'
			}
			if (state === 'in-path') {
				return 'cn-menu-widget__item--in-path'
			}
			return ''
		},

		/**
		 * Top-level dropdown click — navigate a leaf or toggle the dropdown.
		 *
		 * @param {number} idx the item index.
		 * @param {object} item the menu item.
		 * @return {void}
		 */
		onDropdownTopClick(idx, item) {
			if (!this.hasChildren(item)) {
				this.onNavigate(item)
				return
			}
			if (this.dropOpenIndex === idx) {
				this.dropOpenIndex = null
				this.flyoutOpenKey = null
			} else {
				this.dropOpenIndex = idx
				this.flyoutOpenKey = null
			}
		},

		/**
		 * Open the dropdown at an index when it has children.
		 *
		 * @param {number} idx the item index.
		 * @param {boolean} [focusFirst] also move focus to its first item.
		 * @return {void}
		 */
		openDropdown(idx, focusFirst = false) {
			if (!this.hasChildren(this.items[idx])) {
				return
			}
			this.dropOpenIndex = idx
			this.flyoutOpenKey = null
			if (focusFirst) {
				this.focusFirstDropdownItem(idx)
			}
		},

		/**
		 * Focus the first item of the dropdown at an index once it rendered.
		 *
		 * @param {number} idx the item index.
		 * @return {void}
		 */
		focusFirstDropdownItem(idx) {
			this.$nextTick(() => {
				const first = this.barItemRefs[idx]?.querySelector('.cn-menu-widget__dropdown .cn-menu-widget__dropdown-item')
				if (first) {
					first.focus()
				}
			})
		},

		/**
		 * Tab on the button of an open dropdown, or on its last item, closes it
		 * and moves focus to the next top-level item; past the last one, focus
		 * leaves the menu as usual. Tab between earlier items walks the
		 * dropdown; Shift+Tab from the button closes it.
		 *
		 * @param {KeyboardEvent} event the key event.
		 * @param {number} idx the top-level item index.
		 * @return {void}
		 */
		onDropdownTab(event, idx) {
			const fromTop = event.currentTarget === this.topRefs[idx]
			if (event.shiftKey) {
				if (fromTop) {
					this.closeAll()
				}
				return
			}
			if (this.dropOpenIndex !== idx) {
				return
			}
			if (!fromTop) {
				const items = this.barItemRefs[idx]?.querySelectorAll('.cn-menu-widget__dropdown-item') ?? []
				if (items.length > 0 && event.currentTarget !== items[items.length - 1]) {
					return
				}
			}
			this.closeAll()
			const next = this.topRefs[idx + 1]
			if (next) {
				event.preventDefault()
				next.focus()
			} else if (!fromTop && this.topRefs[idx]) {
				this.topRefs[idx].focus()
			}
		},

		/**
		 * Escape closes every open panel and returns focus to the top-level
		 * item that opened it.
		 *
		 * @return {void}
		 */
		onEscape() {
			const idx = this.dropOpenIndex ?? this.megaOpenIndex
			this.closeAll()
			if (idx !== null && this.topRefs[idx]) {
				this.topRefs[idx].focus()
			}
		},

		/**
		 * Top-level megamenu click — navigate a leaf or toggle the panel.
		 *
		 * @param {number} idx the item index.
		 * @param {object} item the menu item.
		 * @return {void}
		 */
		onMegaTopClick(idx, item) {
			if (!this.hasChildren(item)) {
				this.onNavigate(item)
				return
			}
			this.megaOpenIndex = this.megaOpenIndex === idx ? null : idx
		},

		/**
		 * Keyboard handler for megamenu top items.
		 *
		 * @param {KeyboardEvent} event the key event.
		 * @param {number} idx the item index.
		 * @param {object} item the menu item.
		 * @return {void}
		 */
		onMegaTopKey(event, idx, item) {
			// Enter on a link clicks it natively.
			if (event.key === 'Enter' && this.isTopLink(item)) {
				return
			}
			if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
				event.preventDefault()
				this.onMegaTopClick(idx, item)
			} else if (event.key === 'Tab') {
				this.megaOpenIndex = null
			}
		},

		/**
		 * Close every open dropdown/flyout/panel.
		 *
		 * @return {void}
		 */
		closeAll() {
			this.dropOpenIndex = null
			this.flyoutOpenKey = null
			this.megaOpenIndex = null
		},

		/**
		 * Document-level click handler — closes any open dropdown/flyout/panel
		 * when the click lands outside its own toggle button + panel, INCLUDING
		 * empty space elsewhere in the widget (e.g. bar padding, gaps between
		 * items) — not just outside the whole widget. The toggle button's own
		 * `@click` handler manages opening/closing for its own clicks, so a
		 * click still inside the open button/panel is left alone — otherwise
		 * every open-toggle click would immediately re-close itself via this
		 * same listener.
		 *
		 * @param {MouseEvent} event the document click event.
		 * @return {void}
		 */
		onOutsideClick(event) {
			const target = event.target
			if (this.effectiveStyle === 'megamenu') {
				if (this.megaOpenIndex === null) {
					return
				}
				const button = this.topRefs[this.megaOpenIndex]
				const panel = this.$refs.megaPanel
				const insideButton = Boolean(button && button.contains(target))
				const insidePanel = Boolean(panel && panel.contains(target))
				if (!insideButton && !insidePanel) {
					this.closeAll()
				}
				return
			}
			// Dropdown style — the button and its dropdown/flyout panel share
			// the same top-level `<li>`, so one containment check covers both.
			if (this.dropOpenIndex === null) {
				return
			}
			const barItem = this.barItemRefs[this.dropOpenIndex]
			if (barItem && !barItem.contains(target)) {
				this.closeAll()
			}
		},

		/**
		 * Whether an item renders as a link (it has a URL).
		 *
		 * @param {object} item the menu item.
		 * @return {boolean} true when the item carries a non-empty URL.
		 */
		isLink(item) {
			return Boolean(item) && typeof item.url === 'string' && item.url !== ''
		},

		/**
		 * Whether a top-level item renders as a link. One with children
		 * stays a button, because its click toggles the panel.
		 *
		 * @param {object} item the menu item.
		 * @return {boolean} true for a top-level leaf with a URL.
		 */
		isTopLink(item) {
			return this.isLink(item) && !this.hasChildren(item)
		},

		/**
		 * Anchor attributes for an item's URL: external URLs open in a new tab.
		 *
		 * @param {object} item the menu item.
		 * @return {object} the `href` (plus `target` / `rel` for external URLs).
		 */
		linkAttrs(item) {
			return menuItemLinkAttrs(item, this.$router)
		},

		/**
		 * Attributes for a panel item: link attributes, or `type="button"`.
		 *
		 * @param {object} item the menu item.
		 * @return {object} the element attributes.
		 */
		itemAttrs(item) {
			return this.isLink(item) ? this.linkAttrs(item) : { type: 'button' }
		},

		/**
		 * Click on an item link: close the menus, then let the browser open
		 * an external URL or a modified click, and route a plain click on an
		 * internal one. A no-op for an item without a URL.
		 *
		 * @param {MouseEvent} event the click event.
		 * @param {object} item the menu item.
		 * @return {void}
		 */
		onLinkClick(event, item) {
			if (!this.isLink(item)) {
				return
			}
			this.closeAll()
			if (isRouterPath(item.url) && item.openInNewTab !== true) {
				followLinkClick(event, toRoutePath(item.url, this.$router), this.$router)
			}
		},

		/**
		 * Enter on a dropdown top item: a link follows natively (Enter
		 * clicks it); a button toggles or navigates.
		 *
		 * @param {KeyboardEvent} event the key event.
		 * @param {number} idx the item index.
		 * @param {object} item the menu item.
		 * @return {void}
		 */
		onDropdownTopEnter(event, idx, item) {
			if (this.isTopLink(item)) {
				return
			}
			event.preventDefault()
			this.onDropdownTopClick(idx, item)
			if (this.dropOpenIndex === idx) {
				this.focusFirstDropdownItem(idx)
			}
		},

		/**
		 * Navigation request from a tree node: a link click goes through the
		 * link handler, a request without an event navigates directly.
		 *
		 * @param {object} item the menu item.
		 * @param {MouseEvent} [event] the click event, when the node's link was clicked.
		 * @return {void}
		 */
		onTreeNavigate(item, event) {
			if (event) {
				this.onLinkClick(event, item)
				return
			}
			this.onNavigate(item)
		},

		/**
		 * Navigate to an item's URL (router push for internal, new tab for
		 * external), closing any open menus first. Used where no link click
		 * is involved (keyboard activation of a menu item).
		 *
		 * @param {object} item the menu item.
		 * @return {void}
		 */
		onNavigate(item) {
			if (!item || typeof item.url !== 'string' || item.url === '') {
				return
			}
			this.closeAll()
			const url = item.url
			const { href } = menuLinkAttrs(url, this.$router)
			if (this.isExternal(url) || item.openInNewTab === true) {
				if (typeof window !== 'undefined' && typeof window.open === 'function') {
					window.open(href, '_blank', 'noopener,noreferrer')
				}
				return
			}
			if (isRouterPath(url) && this.$router && typeof this.$router.push === 'function') {
				try {
					this.$router.push(toRoutePath(url, this.$router))
					return
				} catch {
					// Fall through to location assignment.
				}
			}
			// href is safeHref-checked, so a javascript: URL never reaches location.
			if (href !== '#' && typeof window !== 'undefined' && window.location) {
				window.location.href = href
			}
		},

		/**
		 * Whether a URL is external (http/https).
		 *
		 * @param {string} url the URL.
		 * @return {boolean} true for absolute http(s) URLs.
		 */
		isExternal(url) {
			return typeof url === 'string' && /^https?:\/\//i.test(url)
		},

		/**
		 * Empty-state click — request edit when in edit mode.
		 *
		 * @return {void}
		 */
		onEmptyStateClick() {
			if (this.isInEditMode) {
				this.$emit('edit-request')
			}
		},

		/**
		 * Test helper — whether a URL is active for the current location.
		 *
		 * @param {string} itemUrl the URL to test.
		 * @return {boolean} true when active.
		 */
		__isActive(itemUrl) {
			return isActiveItem(itemUrl, this.currentLocation, routerBase(this.$router))
		},
	},
}
</script>

<style scoped>
.cn-menu-widget {
	width: 100%;
	height: 100%;
	padding: 4px;
	color: var(--color-main-text);
	font-size: 14px;
}

.cn-menu-widget__new-tab {
	flex: none;
	margin-inline-start: 4px;
	color: var(--color-text-maxcontrast);
}

.cn-menu-widget__groups-line {
	margin: 8px 0 0;
	font-size: var(--font-size-small, 13px);
	color: var(--color-text-maxcontrast);
}

.cn-menu-widget__title {
	margin: 0 0 8px;
	font-size: 15px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cn-menu-widget__title--card {
	margin: 0 0 14px;
	font-size: 16px;
	font-weight: 700;
	color: var(--color-main-text);
}

.cn-menu-widget__title--hidden {
	position: absolute;
	width: 1px;
	height: 1px;
	margin: -1px;
	padding: 0;
	overflow: hidden;
	clip: rect(0 0 0 0);
	white-space: nowrap;
	border: 0;
}

.cn-menu-widget__empty {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 16px;
	color: var(--color-text-maxcontrast);
	font-style: italic;
	border: 1px dashed var(--color-border);
	border-radius: var(--border-radius);
}

.cn-menu-widget__empty--clickable {
	cursor: pointer;
}

.cn-menu-widget__empty-icon {
	font-size: 18px;
}

.cn-menu-widget__bar {
	display: flex;
	flex-direction: row;
	gap: 4px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-menu-widget__bar--vertical {
	flex-direction: column;
}

.cn-menu-widget__bar-item {
	position: relative;
	list-style: none;
}

.cn-menu-widget__bar-button,
.cn-menu-widget__dropdown-item,
.cn-menu-widget__mega-group-title,
.cn-menu-widget__mega-leaf {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 6px 10px;
	background: transparent;
	border: none;
	border-radius: var(--border-radius);
	color: inherit;
	font-size: 14px;
	cursor: pointer;
	text-align: left;
	text-decoration: none;
	box-sizing: border-box;
	width: 100%;
}

.cn-menu-widget__mega-group-title {
	font-weight: 600;
}

.cn-menu-widget__bar-button:hover,
.cn-menu-widget__dropdown-item:hover,
.cn-menu-widget__mega-group-title:hover,
.cn-menu-widget__mega-leaf:hover {
	background: var(--color-background-hover);
}

.cn-menu-widget__bar-button:focus-visible,
.cn-menu-widget__dropdown-item:focus-visible {
	outline: 2px solid var(--color-primary);
	outline-offset: 2px;
}

.cn-menu-widget__icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 20px;
	height: 20px;
}

.cn-menu-widget__icon--hidden {
	visibility: hidden;
}

.cn-menu-widget__caret {
	margin-left: auto;
	font-size: 10px;
}

.cn-menu-widget__bar > .cn-menu-widget__bar-item > .cn-menu-widget__bar-button {
	min-height: 36px;
	margin: 0;
	padding: 0 12px;
	gap: 4px;
	border-radius: 8px;
	font-weight: 600;
}

.cn-menu-widget__dropdown {
	position: absolute;
	top: 100%;
	left: 0;
	z-index: 50;
	margin: 4px 0 0;
	padding: 4px;
	min-width: 180px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
	list-style: none;
}

.cn-menu-widget__dropdown-item-wrap {
	position: relative;
}

.cn-menu-widget__flyout {
	position: absolute;
	top: 0;
	left: 100%;
	margin-left: 2px;
	padding: 4px;
	min-width: 160px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
	list-style: none;
}

.cn-menu-widget__mega-panel {
	margin-top: 4px;
	padding: 12px;
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
	gap: 12px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
}

.cn-menu-widget__mega-leaves {
	margin: 4px 0 0;
	padding: 0;
	list-style: none;
}

.cn-menu-widget__tree {
	margin: 0;
	padding: 0;
	list-style: none;
}

/* Active-item highlight variants. :deep() because the tree style's rows are
   rendered by CnMenuTreeNode, outside this component's scope; without it no
   tree row, active or in the current path, got the configured highlight
   (REQ-MENU-006). */
.cn-menu-widget--highlight-underline :deep(.cn-menu-widget__item--active) {
	border-bottom: 3px solid var(--color-primary);
}

.cn-menu-widget--highlight-underline :deep(.cn-menu-widget__item--in-path) {
	border-bottom: 2px solid var(--color-primary);
	opacity: 0.85;
}

.cn-menu-widget--highlight-background :deep(.cn-menu-widget__item--active),
.cn-menu-widget--highlight-background :deep(.cn-menu-widget__item--in-path) {
	background: var(--color-primary-element-light, rgba(0, 112, 192, 0.1));
	color: var(--color-primary);
}

.cn-menu-widget--highlight-left-bar :deep(.cn-menu-widget__item--active) {
	border-left: 5px solid var(--color-primary);
	padding-left: 6px;
}

.cn-menu-widget--highlight-left-bar :deep(.cn-menu-widget__item--in-path) {
	border-left: 4px solid var(--color-primary);
	padding-left: 7px;
	opacity: 0.85;
}
</style>
