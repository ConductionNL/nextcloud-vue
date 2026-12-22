<!--
  CnFlowStepPickerModal — every step the engine offers, searchable, in a modal.

  WHY THIS IS NOT A SIDEBAR PANEL ANY MORE
  ----------------------------------------
  The palette lived in the Steps tab, a column roughly 300px wide, and a live
  instance serves SIXTY-FIVE step types into it. A one-per-row list that long is
  not a chooser; it is a scroll. The author who knows what they want scrolls
  past it, and the author who does not cannot see enough at once to compare.

  A modal has the whole window. The same entries render as a grid, so a screen
  shows a dozen at a glance instead of three, and the search and the type filter
  sit above them rather than competing with the graph for the sidebar's width.

  It also frees the sidebar. With the palette gone the sidebar is the flow's
  runs, which is what an author looks at once the graph is built.

  WHAT IS CARRIED ACROSS, DELIBERATELY
  ------------------------------------
  DRAGGING. A step can be dragged from here onto the canvas exactly as it could
  from the palette, through the same `store.paletteDragType`. Clicking still
  adds to the graph. Losing either would trade one interaction for another
  rather than moving the surface.

  THE THREE EMPTY STATES, which say three different things: the catalogue is
  still loading, the catalogue is empty (the server could not be read, which is
  a standing condition of the flow and is ALSO on the canvas), and the search
  matched nothing. Collapsing them into one "nothing here" was the version of
  this that made a broken catalogue look like a bad search term.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<!-- DOCKED: the picker sits over the left of the canvas, so the graph stays
	     in view beside it and a card can be dragged out onto a line, a "+" or
	     an empty spot. It is not modal: the dim behind it lets every pointer
	     event through, so a drop lands on the canvas, not on the dim. -->
	<div v-if="docked"
		class="cn-step-dock"
		:class="{ 'cn-step-dock--dragging': store.paletteDragType !== null }"
		data-testid="flow-step-picker"
		@keydown.esc.stop="$emit('close')">
		<section class="cn-step-dock__panel"
			role="dialog"
			aria-modal="false"
			:aria-labelledby="titleId">
			<header class="cn-step-dock__head">
				<div class="cn-step-dock__heading">
					<span v-if="targetText" class="cn-step-dock__context" data-testid="flow-step-picker-context">{{ targetText }}</span>
					<h2 :id="titleId" class="cn-step-dock__title">
						{{ t('nextcloud-vue', 'Add a step') }}
					</h2>
				</div>
				<NcButton variant="tertiary"
					:aria-label="t('nextcloud-vue', 'Close')"
					data-testid="flow-step-picker-close"
					@click="$emit('close')">
					<template #icon>
						<Close :size="20" />
					</template>
				</NcButton>
			</header>
			<div class="cn-step-dock__body">
				<NcTextField ref="search"
					:modelValue="search"
					:label="t('nextcloud-vue', 'Search a step')"
					trailingButtonIcon="close"
					:showTrailingButton="search !== ''"
					data-testid="flow-step-picker-search"
					@trailingButtonClick="search = ''"
					@update:modelValue="search = $event"
					@keydown.enter.prevent="addFirst" />
				<p v-if="store.catalogLoading && !store.nodeCatalog.length" class="cn-step-picker__hint">
					{{ t('nextcloud-vue', 'Loading the available steps…') }}
				</p>
				<p v-else-if="!store.nodeCatalog.length" class="cn-step-picker__hint">
					{{ t('nextcloud-vue', 'No steps are available to add.') }}
				</p>
				<div v-else class="cn-step-dock__columns">
					<nav class="cn-step-dock__kinds" :aria-label="t('nextcloud-vue', 'Kinds of steps')">
						<ul>
							<li v-for="kind in kinds" :key="kind.id">
								<button type="button"
									class="cn-step-dock__kind"
									:class="{ 'cn-step-dock__kind--current': kind.id === category }"
									:aria-pressed="kind.id === category ? 'true' : 'false'"
									:data-testid="`flow-step-picker-kind-${kind.id}`"
									@click="category = kind.id">
									<span>{{ kind.label }}</span>
									<span class="cn-step-dock__count">{{ kind.count }}</span>
								</button>
							</li>
						</ul>
					</nav>
					<div class="cn-step-dock__groups">
						<p v-if="!shownGroups.length" class="cn-step-picker__hint" data-testid="flow-step-picker-nomatch">
							{{ t('nextcloud-vue', 'No step matches this search.') }}
						</p>
						<section v-for="group in shownGroups"
							:key="group.category"
							class="cn-step-dock__group"
							data-testid="flow-step-picker-group"
							:data-category="group.category">
							<h3 class="cn-step-dock__group-title">
								{{ group.label }}
							</h3>
							<ul class="cn-step-dock__cards">
								<li v-for="entry in group.entries" :key="entry.id">
									<button type="button"
										class="cn-step-dock__card"
										:class="{
											'cn-step-dock__card--locked': entry.locked === true,
											'cn-step-dock__card--lifted': store.paletteDragType === entry.id,
										}"
										:draggable="entry.locked === true ? 'false' : 'true'"
										:aria-disabled="entry.locked === true ? 'true' : null"
										:aria-label="cardLabel(entry)"
										data-testid="flow-step-picker-item"
										:data-step="entry.id"
										@dragstart="onDragStart($event, entry)"
										@dragend="store.paletteDragType = null"
										@click="add(entry.id, entry)">
										<CnFlowStepChip :category="entry.category" :role="entry.role" />
										<span class="cn-step-dock__card-text">
											<strong class="cn-step-dock__card-name">{{ entry.displayName || entry.id }}</strong>
											<span v-if="entry.locked === true" class="cn-step-dock__card-note" data-testid="flow-step-picker-locked">{{ lockText(entry) }}</span>
											<span v-else-if="entry.description" class="cn-step-dock__card-note">{{ entry.description }}</span>
										</span>
										<DragVertical v-if="entry.locked !== true" class="cn-step-dock__grip" :size="16" />
									</button>
								</li>
							</ul>
						</section>
						<p class="cn-step-dock__note">
							{{ t('nextcloud-vue', 'An app only offers steps it can run itself; its group appears once the app is installed.') }}
						</p>
					</div>
				</div>
			</div>
			<footer class="cn-step-dock__foot">
				<span class="cn-step-dock__hint">{{ store.paletteDragType !== null
					? t('nextcloud-vue', 'Drop it on a line or a plus to place the step there. Rather not drag? Click the step: it goes to the chosen place.')
					: t('nextcloud-vue', 'Click a step to place it at the chosen spot, or drag it onto the canvas. With the keyboard: Tab to a step, Enter to choose it.') }}</span>
				<span class="cn-step-dock__actions">
					<NcButton data-testid="flow-step-picker-cancel" @click="$emit('close')">
						{{ t('nextcloud-vue', 'Cancel') }}
					</NcButton>
					<NcButton variant="primary"
						:disabled="firstEntry === null"
						data-testid="flow-step-picker-add"
						@click="addFirst">
						<template #icon>
							<Plus :size="20" />
						</template>
						{{ t('nextcloud-vue', 'Add a step') }}
					</NcButton>
				</span>
			</footer>
		</section>
	</div>
	<CnDialog v-else
		defaultWidth="browse"
		:name="t('nextcloud-vue', 'Add a step')"
		size="large"
		data-testid="flow-step-picker"
		@closing="$emit('close')">
		<div class="cn-step-picker">
			<div class="cn-step-picker__controls">
				<NcTextField :modelValue="search"
					:label="t('nextcloud-vue', 'Search steps')"
					trailingButtonIcon="close"
					:showTrailingButton="search !== ''"
					data-testid="flow-step-picker-search"
					@trailingButtonClick="search = ''"
					@update:modelValue="search = $event" />

				<NcSelect :modelValue="roleOption"
					:options="roleOptions"
					:inputLabel="t('nextcloud-vue', 'Type')"
					:clearable="false"
					@update:modelValue="role = $event ? $event.id : null" />
			</div>

			<p v-if="store.catalogLoading && !store.nodeCatalog.length" class="cn-step-picker__hint">
				{{ t('nextcloud-vue', 'Loading the available steps…') }}
			</p>
			<!--
				Why the list is empty, AT the list. One short line, because the
				diagnosis — the catalogue could not be read, and no step can be
				added at all — is a standing condition of the flow and renders on
				the canvas with every other message.
			-->
			<p v-else-if="!store.nodeCatalog.length" class="cn-step-picker__hint">
				{{ t('nextcloud-vue', 'No steps are available to add.') }}
			</p>
			<p v-else-if="!entries.length" class="cn-step-picker__hint" data-testid="flow-step-picker-nomatch">
				{{ t('nextcloud-vue', 'No step matches this search.') }}
			</p>
			<template v-else>
				<section v-for="group in groups"
					:key="group.category"
					class="cn-step-picker__group"
					data-testid="flow-step-picker-group"
					:data-category="group.category">
					<h3 class="cn-step-picker__group-title">
						{{ group.label }}
						<span class="cn-step-picker__group-count">{{ group.entries.length }}</span>
					</h3>
					<ul class="cn-step-picker__grid">
						<!-- A LOCKED step needs a right this author does not hold
						     (`locked` from the catalogue). It stays visible, so the
						     author learns it exists and which right to ask for, but
						     cannot be placed: the save would be refused anyway. -->
						<li v-for="entry in group.entries"
							:key="entry.id"
							class="cn-step-picker__item"
							:class="{ 'cn-step-picker__item--locked': entry.locked === true }"
							:draggable="entry.locked === true ? 'false' : 'true'"
							:aria-disabled="entry.locked === true ? 'true' : null"
							:title="entry.description"
							data-testid="flow-step-picker-item"
							@dragstart="onDragStart($event, entry)"
							@dragend="store.paletteDragType = null"
							@click="add(entry.id, entry)">
							<span class="cn-step-picker__head">
								<span class="cn-step-picker__name">{{ entry.displayName || entry.id }}</span>
								<span class="cn-step-picker__role"
									:class="`cn-step-picker__role--${entry.role}`">
									{{ roleWord(entry.role) }}
								</span>
							</span>
							<span v-if="entry.locked === true"
								class="cn-step-picker__lock"
								data-testid="flow-step-picker-locked">
								{{ lockText(entry) }}
							</span>
							<span v-if="entry.description" class="cn-step-picker__description">{{ entry.description }}</span>
							<span class="cn-step-picker__id">{{ entry.id }}</span>
						</li>
					</ul>
				</section>
			</template>
		</div>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcSelect, NcTextField } from '@nextcloud/vue'
import Close from 'vue-material-design-icons/Close.vue'
import DragVertical from 'vue-material-design-icons/DragVertical.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnFlowStepChip from '../components/CnFlowDetail/CnFlowStepChip.vue'
import { useFlowStore } from '../composables/useFlowStore.js'

/**
 * The palette's groups, in the order it presents them.
 *
 * Mirrors `IFlowNodeTaxonomy::CATEGORIES` in openregister. Kept as a literal
 * rather than derived from the catalogue for the reason in `groups()`: a
 * discovered order is an accident of which apps are installed.
 */
const CATEGORY_ORDER = [
	'triggers',
	'human',
	'objects',
	'logic',
	'messaging',
	'ai',
	'integrations',
	'other',
]

export default {
	name: 'CnFlowStepPickerModal',

	components: { CnDialog, CnFlowStepChip, Close, DragVertical, NcButton, NcSelect, NcTextField, Plus },

	props: {
		/** Add the step at the bottom of the list view, wired in, not loose on the canvas. */
		append: {
			type: Boolean,
			default: false,
		},

		/**
		 * Dock the picker over the left of the canvas instead of opening a
		 * dialog: kinds with counts, cards to click or drag, and the place the
		 * step goes (`store.stepTarget`) honoured on a click.
		 */
		docked: {
			type: Boolean,
			default: false,
		},

		/** Where the step goes, in words ("Between A and B"), above the title. */
		targetText: {
			type: String,
			default: '',
		},
	},

	emits: ['close'],

	setup() {
		return { store: useFlowStore() }
	},

	data() {
		return { search: '', role: null, category: 'all', titleId: `cn-step-dock-${Math.random().toString(36).slice(2, 9)}` }
	},

	computed: {
		/**
		 * The catalogue, filtered and ordered the way an author reads it:
		 * triggers first, then steps, then ends.
		 *
		 * @return {Array<object>} The entries to show.
		 */
		entries() {
			const rank = { trigger: 0, step: 1, end: 2 }
			const needle = this.search.trim().toLowerCase()

			return this.store.nodeCatalog
				.map((entry) => ({ ...entry, role: this.store.roleOfNodeType(entry.id) }))
				.filter((entry) => !this.role || entry.role === this.role)
				.filter((entry) => {
					if (!needle) {
						return true
					}

					return `${entry.id} ${entry.displayName || ''} ${entry.description || ''}`
						.toLowerCase()
						.includes(needle)
				})
				// Stable: equal roles keep the catalogue's own order.
				.map((entry, index) => ({ entry, index }))
				.sort((a, b) => ((rank[a.entry.role] ?? 1) - (rank[b.entry.role] ?? 1)) || (a.index - b.index))
				.map(({ entry }) => entry)
		},

		/**
		 * The entries grouped by category, in a FIXED order.
		 *
		 * 🔴 THE ORDER IS DECLARED, NOT DISCOVERED. Registration order depends
		 * on which apps are installed and in what order their listeners fire,
		 * so a palette ordered by the catalogue's own sequence reorders itself
		 * when an unrelated app is enabled, and an author's muscle memory is
		 * wrong through no change of theirs.
		 *
		 * An empty category is omitted rather than rendered as a heading with
		 * nothing under it. `other` is last because it is the prompt for a node
		 * whose owner has not declared yet, not a home.
		 *
		 * @return {Array<object>} One entry per non-empty category.
		 */
		groups() {
			const byCategory = new Map()
			for (const entry of this.entries) {
				// The server always sends a category; an older instance that
				// does not is read as undeclared rather than dropped.
				const category = entry.category || 'other'
				if (!byCategory.has(category)) {
					byCategory.set(category, [])
				}
				byCategory.get(category).push(entry)
			}

			// Anything the server sends that this build does not know about
			// still gets shown, after the known ones and before `other`.
			const known = CATEGORY_ORDER.filter((c) => c !== 'other')
			const unknown = [...byCategory.keys()].filter((c) => !CATEGORY_ORDER.includes(c)).sort()
			const order = [...known, ...unknown, 'other']

			return order
				.filter((category) => byCategory.has(category))
				.map((category) => ({
					category,
					label: this.categoryLabel(category),
					entries: byCategory.get(category),
				}))
		},

		/**
		 * The kinds nav of the docked picker: everything, then one entry per
		 * group, each with how many steps it holds under the current search.
		 *
		 * @return {Array<{id: string, label: string, count: number}>} The kinds.
		 */
		kinds() {
			return [
				{ id: 'all', label: this.t('nextcloud-vue', 'All'), count: this.entries.length },
				...this.groups.map((group) => ({ id: group.category, label: group.label, count: group.entries.length })),
			]
		},

		/**
		 * @return {Array<object>} The groups the docked picker shows for the chosen kind.
		 */
		shownGroups() {
			return this.category === 'all' ? this.groups : this.groups.filter((group) => group.category === this.category)
		},

		/**
		 * @return {object|null} The first step that can be placed, which Enter in the search and the footer button add.
		 */
		firstEntry() {
			for (const group of this.shownGroups) {
				const entry = group.entries.find((candidate) => candidate.locked !== true)
				if (entry) {
					return entry
				}
			}

			return null
		},

		/**
		 * @return {Array<object>} The type filter's options.
		 */
		roleOptions() {
			return [
				{ id: null, label: this.t('nextcloud-vue', 'All types') },
				{ id: 'trigger', label: this.t('nextcloud-vue', 'Triggers') },
				{ id: 'step', label: this.t('nextcloud-vue', 'Steps') },
				{ id: 'end', label: this.t('nextcloud-vue', 'End') },
			]
		},

		/**
		 * @return {object} The selected option.
		 */
		roleOption() {
			return this.roleOptions.find((o) => o.id === this.role) || this.roleOptions[0]
		},
	},

	mounted() {
		if (this.docked) {
			this.$refs.search?.focus?.()
		}
	},

	methods: {
		/**
		 * What a locked step says: the right it needs, when the catalogue names one.
		 *
		 * @param {object} entry The catalogue entry.
		 * @return {string} The text.
		 */
		lockText(entry) {
			return entry.requiresRight
				? t('nextcloud-vue', 'Locked: needs the right {right}', { right: entry.requiresRight })
				: t('nextcloud-vue', 'Locked: you may not add this step')
		},

		/**
		 * Start dragging a step onto the canvas, unless it is locked.
		 *
		 * @param {DragEvent} event The drag event.
		 * @param {object} entry The catalogue entry.
		 * @return {void}
		 */
		onDragStart(event, entry) {
			if (entry.locked === true) {
				event.preventDefault()
				return
			}
			this.store.paletteDragType = entry.id
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = 'copy'
				event.dataTransfer.setData('text/plain', entry.id)
			}
		},

		/**
		 * A card's accessible name: the step, what it does, and that it is locked.
		 *
		 * @param {object} entry The catalogue entry.
		 * @return {string} The name.
		 */
		cardLabel(entry) {
			const name = entry.displayName || entry.id
			if (entry.locked === true) {
				return `${name}, ${this.lockText(entry)}`
			}

			return entry.description ? `${name}, ${entry.description}` : name
		},

		/**
		 * Add the first step that can be placed (Enter in the search, the footer button).
		 *
		 * @return {void}
		 */
		addFirst() {
			if (this.firstEntry !== null) {
				this.add(this.firstEntry.id, this.firstEntry)
			}
		},

		t,

		/**
		 * A category's heading, in the author's language.
		 *
		 * A category this build does not know is shown by its own id rather
		 * than hidden: a group an author can see and ask about beats a step
		 * that silently is not there.
		 *
		 * @param {string} category The category id.
		 * @return {string} The heading.
		 */
		categoryLabel(category) {
			return {
				triggers: this.t('nextcloud-vue', 'Triggers'),
				human: this.t('nextcloud-vue', 'People'),
				objects: this.t('nextcloud-vue', 'Objects'),
				logic: this.t('nextcloud-vue', 'Logic'),
				messaging: this.t('nextcloud-vue', 'Messaging'),
				ai: this.t('nextcloud-vue', 'AI'),
				integrations: this.t('nextcloud-vue', 'Integrations'),
				other: this.t('nextcloud-vue', 'Other'),
			}[category] || category
		},

		/**
		 * The role, in the author's language.
		 *
		 * @param {string} role The role.
		 * @return {string} The word.
		 */
		roleWord(role) {
			return {
				trigger: this.t('nextcloud-vue', 'Trigger'),
				step: this.t('nextcloud-vue', 'Step'),
				end: this.t('nextcloud-vue', 'End'),
			}[role] || role
		},

		/**
		 * Add the step and get out of the way — whether it worked or not.
		 *
		 * 🔴 IT CLOSES ON A REFUSAL TOO, and that is the correction of a wrong
		 * first answer. I had it stay open when the graph refused the step, on
		 * the reasoning that closing would hide the refusal. It is the other
		 * way round: the refusal renders in the CANVAS message area, and this
		 * modal covers the canvas. Staying open is what hides it.
		 *
		 * So both outcomes end here, and both are visible behind: the step
		 * arriving on the graph, or the message saying why it did not.
		 *
		 * @param {string} id The node type.
		 * @param {object|null} entry The catalogue entry, when known; a locked entry is not added.
		 * @return {void}
		 */
		add(id, entry = null) {
			if (entry && entry.locked === true) {
				return
			}
			if (this.append) {
				this.store.appendStep(id)
			} else if (this.docked) {
				this.store.insertStep(id)
			} else {
				this.store.addNode(id)
			}
			this.$emit('close')
		},
	},
}
</script>

<style scoped>
.cn-step-picker {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 8px 0;
	/* The dialog is tall; the grid scrolls, the controls do not. */
	max-block-size: 70vh;
}

.cn-step-picker__controls {
	display: flex;
	gap: 12px;
	flex-wrap: wrap;
	align-items: end;
}

.cn-step-picker__hint {
	color: var(--color-text-maxcontrast);
}

/* THE WHOLE POINT OF THE MODAL: a grid, so sixty-five entries can be compared
   rather than scrolled past one at a time. `auto-fill` rather than a fixed
   count, so the same markup works in a narrow window. */
.cn-step-picker__group {
	margin-block-start: 16px;
}

.cn-step-picker__group-title {
	margin: 0 0 8px;
	font-size: 1rem;
	font-weight: bold;
	display: flex;
	align-items: baseline;
	gap: 8px;
}

.cn-step-picker__group-count {
	font-weight: normal;
	color: var(--color-text-maxcontrast);
}

.cn-step-picker__grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	gap: 8px;
	list-style: none;
	margin: 0;
	padding: 0;
	overflow-y: auto;
}

.cn-step-picker__item {
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 10px 12px;
	border: 2px solid transparent;
	border-radius: var(--border-radius-large, 12px);
	background: var(--color-background-hover);
	cursor: pointer;
}

.cn-step-picker__item--locked {
	cursor: not-allowed;
	opacity: 0.7;
}

.cn-step-picker__lock {
	font-size: 0.85em;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cn-step-picker__item:hover,
.cn-step-picker__item:focus-visible {
	border-color: var(--color-primary-element);
}

.cn-step-picker__head {
	display: flex;
	align-items: center;
	gap: 8px;
	justify-content: space-between;
}

.cn-step-picker__name {
	font-weight: bold;
}

.cn-step-picker__role {
	font-size: 0.8em;
	text-transform: uppercase;
	color: var(--color-text-maxcontrast);
	letter-spacing: 0.04em;
}

.cn-step-picker__role--trigger { color: var(--color-primary-element); }

.cn-step-picker__role--end { color: var(--color-warning-text, var(--color-warning)); }

.cn-step-picker__description {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-step-picker__id {
	font-family: monospace;
	font-size: 0.8em;
	color: var(--color-text-maxcontrast);
}
/* The docked picker. The dim lets every pointer event through, so a card
   dragged out of the panel can land on the canvas beneath it. */
.cn-step-dock {
	position: absolute;
	inset: 0;
	z-index: 20;
	pointer-events: none;
	background: rgba(27, 28, 29, 0.18);
	transition: background 120ms ease;
}

.cn-step-dock--dragging {
	background: transparent;
}

.cn-step-dock__panel {
	pointer-events: auto;
	position: absolute;
	inset-inline-start: 16px;
	inset-block-start: 16px;
	inline-size: min(640px, calc(100% - 32px));
	max-block-size: calc(100% - 32px);
	display: flex;
	flex-direction: column;
	box-sizing: border-box;
	background: var(--color-main-background);
	border-radius: var(--border-radius-container-large, 12px);
	box-shadow: 0 16px 48px rgba(27, 28, 29, 0.28);
}

.cn-step-dock__head {
	display: flex;
	justify-content: space-between;
	align-items: flex-start;
	gap: 12px;
	padding: 16px 18px 4px;
}

.cn-step-dock__heading {
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-inline-size: 0;
}

.cn-step-dock__context {
	font-size: 12px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cn-step-dock__title {
	margin: 0;
	font-size: 18px;
	font-weight: 700;
}

.cn-step-dock__body {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 10px 18px 14px;
	flex: 1 1 auto;
	min-block-size: 0;
	overflow: auto;
}

.cn-step-dock__columns {
	display: grid;
	grid-template-columns: 150px minmax(0, 1fr);
	gap: 14px;
	align-items: start;
}

.cn-step-dock__kinds ul {
	margin: 0;
	padding: 0;
	list-style: none;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cn-step-dock__kind {
	display: flex;
	justify-content: space-between;
	align-items: center;
	inline-size: 100%;
	min-block-size: 32px;
	padding: 0 10px;
	border: 0;
	border-radius: var(--border-radius-element, 8px);
	background: transparent;
	color: var(--color-main-text);
	font: inherit;
	font-size: 13px;
	text-align: start;
	cursor: pointer;
}

.cn-step-dock__kind:hover,
.cn-step-dock__kind--current {
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}

.cn-step-dock__kind--current {
	font-weight: 600;
}

.cn-step-dock__count {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-inline-size: 20px;
	block-size: 20px;
	padding: 0 6px;
	box-sizing: border-box;
	border-radius: 10px;
	background: var(--color-background-dark);
	color: var(--color-main-text);
	font-size: 11px;
	font-weight: 700;
}

.cn-step-dock__groups {
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-inline-size: 0;
}

.cn-step-dock__group-title {
	margin: 0 0 6px;
	font-size: 12px;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--color-text-maxcontrast);
}

.cn-step-dock__cards {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-step-dock__card {
	display: flex;
	align-items: center;
	gap: 10px;
	inline-size: 100%;
	box-sizing: border-box;
	min-block-size: 56px;
	padding: 8px 10px;
	border: 1px solid var(--color-border);
	border-radius: 10px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font: inherit;
	text-align: start;
	cursor: grab;
}

.cn-step-dock__card:hover,
.cn-step-dock__card:focus-visible {
	border: 2px solid var(--color-primary-element);
	padding: 7px 9px;
	outline: none;
}

.cn-step-dock__card--lifted {
	border: 2px dashed var(--color-border-maxcontrast);
	background: var(--color-background-hover);
	opacity: 0.55;
}

.cn-step-dock__card--locked {
	cursor: not-allowed;
	opacity: 0.7;
}

.cn-step-dock__card-text {
	flex: 1 1 auto;
	min-inline-size: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cn-step-dock__card-name {
	font-size: 13px;
	line-height: 1.2;
}

.cn-step-dock__card-note {
	font-size: 12px;
	line-height: 1.35;
	color: var(--color-text-maxcontrast);
}

.cn-step-dock__grip {
	flex: none;
	align-self: flex-start;
	color: var(--color-text-maxcontrast);
}

.cn-step-dock__note {
	margin: 0;
	font-size: 12px;
	line-height: 1.45;
	color: var(--color-text-maxcontrast);
}

.cn-step-dock__foot {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	padding: 12px 18px;
	border-block-start: 1px solid var(--color-border);
}

.cn-step-dock__hint {
	flex: 1 1 240px;
	font-size: 12px;
	line-height: 1.4;
	color: var(--color-text-maxcontrast);
}

.cn-step-dock__actions {
	display: inline-flex;
	gap: 8px;
}

@media (max-width: 600px) {
	.cn-step-dock__columns {
		grid-template-columns: minmax(0, 1fr);
	}
}
</style>
