<!-- SPDX-FileCopyrightText: 2026 Conduction B.V. -->
<!-- SPDX-License-Identifier: EUPL-1.2 -->
<template>
	<div class="cn-index-tree" data-testid="cn-index-tree">
		<NcNoteCard v-if="error" type="error">
			<p>{{ error }}</p>
		</NcNoteCard>
		<NcNoteCard v-if="hasHiddenParents" type="info">
			<p>{{ t('nextcloud-vue', 'Some items are shown at the top because you cannot see their parent.') }}</p>
		</NcNoteCard>

		<p v-if="loadingRoots" class="cn-index-tree__loading">
			{{ t('nextcloud-vue', 'Loading…') }}
		</p>
		<CnTreeView
			v-else
			:nodes="nodes"
			:expandedIds="expandedIds"
			:selectedId="selectedId"
			idKey="id"
			labelKey="label"
			childrenKey="children"
			:focusableRows="true"
			:emptyLabel="t('nextcloud-vue', 'No items found')"
			@update:expandedIds="onExpandedIds"
			@select="onSelect">
			<template #label="{ node }">
				<span v-if="node.placeholder" class="cn-index-tree__placeholder">
					{{ t('nextcloud-vue', 'Loading…') }}
				</span>
				<span v-else class="cn-index-tree__node">
					<span class="cn-index-tree__label">{{ node.label }}</span>
					<span v-if="node.childCount > 0" class="cn-index-tree__count">{{ node.childCount }}</span>
					<span v-if="node.parentHidden" class="cn-index-tree__hidden-parent">
						{{ t('nextcloud-vue', 'Parent not visible to you') }}
					</span>
				</span>
			</template>
		</CnTreeView>
		<div v-if="hasMoreRoots && !loadingRoots" class="cn-index-tree__more">
			<NcButton :disabled="loadingMore" @click="loadRoots(rootPage + 1)">
				{{ t('nextcloud-vue', 'Load more') }}
			</NcButton>
		</div>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcNoteCard } from '@nextcloud/vue'
import CnTreeView from '../CnTreeView/CnTreeView.vue'
import {
	branchParams,
	findNode,
	hierarchyParentField,
	LEVEL_LIMIT,
	needsBranch,
	nestedTreeNodes,
	newlyOpened,
	recordId,
	rememberBranches,
	rememberedBranches,
	rootParams,
	treeNodes,
	withChildren,
} from './indexTree.js'

/**
 * CnIndexTree: the `tree` view of CnIndexPage, for a schema that declares a
 * hierarchy (`configuration['x-openregister-hierarchy'].parent`).
 *
 * It loads one level at a time from OpenRegister: the roots first
 * (`_roots=true`, which also returns readable records whose parent the reader
 * cannot see, marked `@self.parentHidden`), and a branch, by the parent
 * property, the first time it is opened. Each request asks for
 * `@self.childCount`, so a node with children can be opened without loading
 * them first. Choosing a record emits `open`; CnIndexPage opens it as a row
 * click. Arrow keys open and close branches (CnTreeView `focusableRows`). The
 * open branches are remembered per register and schema for the page load.
 *
 * Given `rows` that already nest their children (an endpoint index with
 * `sourceConfig.childrenPath`), it draws those instead and fetches nothing.
 *
 * Internal to CnIndexPage; not exported from the barrel.
 *
 * @spec openspec/changes/records-tree-view/specs/saved-search-views/spec.md#requirement-a-saved-view-can-present-hierarchical-records-as-a-tree
 */
export default {
	name: 'CnIndexTree',

	components: { CnTreeView, NcButton, NcNoteCard },

	props: {
		/**
		 * The register slug or id the records are read from.
		 */
		register: {
			type: [String, Number],
			required: true,
		},

		/**
		 * The schema object; its `configuration['x-openregister-hierarchy'].parent`
		 * names the parent property, and its `id` or `slug` addresses the list.
		 */
		schema: {
			type: Object,
			default: null,
		},

		/**
		 * The property shown as each node's label. Empty uses the record's name.
		 */
		labelField: {
			type: String,
			default: '',
		},

		/**
		 * Loads one page of records for the given query parameters; resolves to
		 * an array of records. Defaults to OpenRegister's objects API.
		 */
		fetchLevel: {
			type: Function,
			default: null,
		},

		/**
		 * Rows that already hold the whole tree, each with its children at
		 * `childrenPath` (an endpoint index with `sourceConfig.childrenPath`).
		 * Set, nothing is fetched and every branch opens at once. Null loads
		 * from the schema's hierarchy, one level at a time.
		 */
		rows: {
			type: Array,
			default: null,
		},

		/**
		 * The field each of `rows` holds its children in.
		 */
		childrenPath: {
			type: String,
			default: 'children',
		},

		/**
		 * Where the open branches are remembered for the page load, for a tree
		 * over `rows` (such as the endpoint url). Empty uses the register and schema.
		 */
		treeKey: {
			type: String,
			default: '',
		},
	},

	emits: ['open'],

	data() {
		return {
			nodes: [],
			expandedIds: [],
			selectedId: null,
			loadingRoots: false,
			loadingMore: false,
			rootPage: 1,
			hasMoreRoots: false,
			error: '',
		}
	},

	computed: {
		/** @return {string|null} The parent property. */
		parentField() {
			return hierarchyParentField(this.schema)
		},

		/** @return {string} The schema's id or slug. */
		schemaKey() {
			return String(this.schema?.id ?? this.schema?.slug ?? '')
		},

		/** @return {string} Where the open branches are remembered. */
		memoryKey() {
			return this.treeKey !== '' ? this.treeKey : `${this.register}/${this.schemaKey}`
		},

		/** @return {boolean} Whether the tree comes from `rows` instead of the hierarchy. */
		fromRows() {
			return Array.isArray(this.rows)
		},

		/** @return {boolean} Whether some roots are there because their parent is hidden. */
		hasHiddenParents() {
			return this.nodes.some((node) => node.parentHidden)
		},
	},

	watch: {
		rows() {
			if (this.fromRows) {
				this.nodes = nestedTreeNodes(this.rows, this.childrenPath, this.labelField)
			}
		},
	},

	mounted() {
		this.start()
	},

	methods: {
		t,

		/**
		 * Load the roots and reopen the branches remembered for this tree.
		 *
		 * @return {Promise<void>}
		 */
		async start() {
			if (this.fromRows) {
				this.nodes = nestedTreeNodes(this.rows, this.childrenPath, this.labelField)
				this.expandedIds = rememberedBranches(this.memoryKey).filter((id) => findNode(this.nodes, id))
				return
			}
			if (!this.parentField) {
				return
			}
			await this.loadRoots(1)
			for (const id of rememberedBranches(this.memoryKey)) {
				if (findNode(this.nodes, id)) {
					await this.openBranch(id)
					this.expandedIds = [...this.expandedIds, id]
				}
			}
		},

		/**
		 * Load one page of roots.
		 *
		 * @param {number} page The page.
		 * @return {Promise<void>}
		 */
		async loadRoots(page) {
			const first = page === 1
			this.loadingRoots = first
			this.loadingMore = !first
			this.error = ''
			try {
				const objects = await this.list(rootParams(page))
				const nodes = treeNodes(objects, this.labelField)
				this.nodes = first ? nodes : [...this.nodes, ...nodes]
				this.rootPage = page
				this.hasMoreRoots = objects.length === LEVEL_LIMIT
			} catch {
				this.error = t('nextcloud-vue', 'Part of the tree could not be loaded.')
			} finally {
				this.loadingRoots = false
				this.loadingMore = false
			}
		},

		/**
		 * Load a branch the first time it is opened.
		 *
		 * @param {string} id The opened record.
		 * @return {Promise<void>}
		 */
		async openBranch(id) {
			const node = findNode(this.nodes, id)
			if (!node || !needsBranch(node)) {
				return
			}
			try {
				const objects = await this.list(branchParams(this.parentField, id, 1))
				this.nodes = withChildren(this.nodes, id, treeNodes(objects, this.labelField))
			} catch {
				this.error = t('nextcloud-vue', 'Part of the tree could not be loaded.')
			}
		},

		/**
		 * The open branches changed: remember them and load the newly opened ones.
		 *
		 * @param {Array<string>} ids The open branches.
		 * @return {Promise<void>}
		 */
		async onExpandedIds(ids) {
			const opened = newlyOpened(this.expandedIds, ids)
			this.expandedIds = ids
			rememberBranches(this.memoryKey, ids)
			for (const id of opened) {
				await this.openBranch(id)
			}
		},

		/**
		 * A record was chosen.
		 *
		 * @param {object} node The node.
		 * @return {void}
		 */
		onSelect(node) {
			if (!node || node.placeholder) {
				return
			}
			this.selectedId = node.id
			/**
			 * @event open Emitted when a record is chosen in the tree.
			 * @type {object} The record.
			 */
			this.$emit('open', node.object)
		},

		/**
		 * One page of records.
		 *
		 * @param {object} params The query parameters.
		 * @return {Promise<Array<object>>}
		 */
		async list(params) {
			let results
			if (this.fetchLevel) {
				results = await this.fetchLevel(params)
			} else {
				const { data } = await axios.get(
					generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: this.register, schema: this.schemaKey }),
					{ params },
				)
				results = Array.isArray(data?.results) ? data.results : data
			}
			return (Array.isArray(results) ? results : []).filter((object) => recordId(object) !== '')
		},
	},
}
</script>

<style scoped>
.cn-index-tree {
	padding: 8px 0;
}

.cn-index-tree__loading,
.cn-index-tree__placeholder {
	color: var(--color-text-maxcontrast);
}

.cn-index-tree__node {
	display: inline-flex;
	align-items: baseline;
	gap: 8px;
}

.cn-index-tree__count {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-index-tree__hidden-parent {
	color: var(--color-text-maxcontrast);
	font-style: italic;
	font-size: 0.9em;
}

.cn-index-tree__more {
	padding: 8px 0;
}
</style>
