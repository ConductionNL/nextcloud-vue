<!--
  CnWikiPage — Manifest-driven markdown article surface.

  Renders one wiki / docs / knowledge-base article declared in
  `pages[].config` for `type: "wiki"` pages. Closes the gap that
  forces every consumer's docs / help / article-detail route onto
  `type: "custom"`.

  The page reads its content from props rather than fetching itself.
  Following the precedent set by CnFilesPage and CnFormPage, the
  consumer (or a wiki-aware wrapper) populates `article` (object)
  and `tree` (array) — typically from a `useDetailView()` /
  list-call against the manifest-declared register/schema. This
  keeps the lib zero-dep on a particular OpenRegister fetcher
  while still making the manifest config the source of truth for
  field names.

  Markdown rendering is delegated to the `cnRenderMarkdown` composable
  which configures `marked` with `{ gfm: true, breaks: false }` —
  GitHub-flavoured markdown, no auto-`<br>` on newlines.

  Slots:
    - `#header`  — overrides the default header. Scope `{ title, article }`.
    - `#sidebar` — overrides the default tree sidebar. Scope `{ tree, onClick }`.
    - `#body`    — overrides the default markdown body. Scope `{ article, html }`.
    - `#empty`   — replaces the empty-state when `article` is null.

  Events:
    - `@tree-click` — `node` whenever a sidebar tree node is clicked.
    - `@error`      — error object if markdown parsing throws.

  Spec: REQ-MWPT-* (manifest-wiki-page-type).
-->
<template>
	<div class="cn-wiki-page" data-testid="cn-wiki-page" :class="{ 'cn-wiki-page--has-sidebar': hasSidebar, 'cn-wiki-page--book': isBook }">
		<!--
			@slot sidebar
			@description Replaces the default sidebar tree. Scoped props `{ tree, onClick }` —
			`onClick(node)` re-emits `@tree-click` with the node.
		-->
		<slot
			v-if="hasSidebar"
			name="sidebar"
			:tree="effectiveTree"
			:onClick="onTreeClick">
			<nav class="cn-wiki-page__sidebar">
				<ul class="cn-wiki-page__tree">
					<CnWikiTreeNode
						v-for="node in effectiveTree"
						:key="treeKey(node)"
						:node="node"
						:titleField="effectiveSidebarTitleField"
						:treeField="treeField"
						@click="onTreeClick" />
				</ul>
			</nav>
		</slot>

		<div class="cn-wiki-page__main">
			<!--
				@slot header
				@description Replaces the default page header. Scoped props `{ title, article }`.
			-->
			<slot
				name="header"
				:title="resolvedTitle"
				:article="effectiveArticle">
				<header v-if="resolvedTitle && !isBook" class="cn-wiki-page__header">
					<h1 class="cn-wiki-page__title">
						{{ resolvedTitle }}
					</h1>
				</header>
			</slot>

			<div v-if="isBook && bookArticles.length" class="cn-wiki-page__book" data-testid="cn-wiki-book">
				<nav class="cn-wiki-page__toc" :aria-label="tocLabel">
					<h2 class="cn-wiki-page__toc-title">
						{{ tocLabel }}
					</h2>
					<ol>
						<li v-for="entry in bookArticles" :key="entry.key">
							<a :href="'#' + entry.anchor">{{ entry.title }}</a>
						</li>
					</ol>
				</nav>
				<section
					v-for="entry in bookArticles"
					:id="entry.anchor"
					:key="entry.key"
					class="cn-wiki-page__section">
					<h2 class="cn-wiki-page__section-title">
						{{ entry.title }}
					</h2>
					<div class="cn-wiki-page__body" v-html="entry.html" /><!-- eslint-disable-line vue/no-v-html -->
				</section>
			</div>

			<!--
				@slot empty
				@description Replaces the empty-state shown when `article` is null/undefined.
			-->
			<slot v-else-if="!effectiveArticle" name="empty">
				<NcEmptyContent
					:name="emptyText"
					:description="emptyDescription">
					<template #icon>
						<FileDocumentOutline :size="64" />
					</template>
				</NcEmptyContent>
			</slot>

			<!--
				@slot body
				@description Replaces the default markdown body. Scoped props `{ article, html }` —
				`html` is the pre-parsed markdown so a custom renderer can wrap it.
			-->
			<slot
				v-else
				name="body"
				:article="effectiveArticle"
				:html="renderedBody">
				<div
					v-if="renderedBody"
					class="cn-wiki-page__body"
					v-html="renderedBody" /><!-- eslint-disable-line vue/no-v-html -->
				<NcEmptyContent
					v-else
					:name="emptyBodyText"
					:description="emptyBodyDescription">
					<template #icon>
						<FileDocumentOutline :size="64" />
					</template>
				</NcEmptyContent>
			</slot>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcEmptyContent } from '@nextcloud/vue'
import FileDocumentOutline from 'vue-material-design-icons/FileDocumentOutline.vue'
import CnWikiTreeNode from './CnWikiTreeNode.vue'
import { cnRenderMarkdown } from '../../composables/cnRenderMarkdown.js'
import { useObjectStore } from '../../store/index.js'

/**
 * CnWikiPage — Manifest-driven markdown article surface.
 *
 * Reads `article` (object) and `tree` (array) as props rather than
 * fetching itself; consumers populate these from their own data
 * store or a wrapper composable. The manifest config still drives
 * which fields/registers are involved (via `contentField`,
 * `titleField`, `sidebarSchema`, …) so the validator stays
 * meaningful even though the lib does not own the fetch.
 *
 * Basic usage:
 *
 *   <CnWikiPage
 *     :article="article"
 *     :register="'pipelinq'"
 *     :schema="'article'"
 *     :content-field="'body'" />
 *
 * With sidebar tree:
 *
 *   <CnWikiPage
 *     :article="article"
 *     :tree="categoryTree"
 *     :sidebar-schema="'category'"
 *
 *     @tree-click="onCategoryClick" />
 */
export default {
	name: 'CnWikiPage',

	components: {
		NcEmptyContent,
		FileDocumentOutline,
		CnWikiTreeNode,
	},

	props: {
		/**
		 * The article record to render. When null/undefined the
		 * component shows its empty-state. The shape is consumer-defined;
		 * the component reads only `article[contentField]` and
		 * `article[titleField]`.
		 *
		 * @type {object|null}
		 */
		article: {
			type: Object,
			default: null,
		},

		/**
		 * The (optional) sidebar tree. Each node:
		 * `{ id, [titleField], children?: [...] }`. Empty array hides
		 * the sidebar entirely.
		 *
		 * @type {Array<object>}
		 */
		tree: {
			type: Array,
			default: () => [],
		},

		/**
		 * OpenRegister register slug. Informational at this layer
		 * (the consumer does the fetch); declared as a prop so the
		 * manifest-driven prop forwarder in CnPageRenderer surfaces it
		 * for child components / debugging.
		 */
		register: {
			type: String,
			default: '',
		},

		/**
		 * OpenRegister schema slug. Informational at this layer —
		 * see `register` above.
		 */
		schema: {
			type: String,
			default: '',
		},

		/**
		 * Property on `article` holding the markdown body. Defaults
		 * to `'body'`.
		 */
		contentField: {
			type: String,
			default: 'body',
		},

		/**
		 * Property on `article` holding the page title. Defaults
		 * to `'title'`.
		 */
		titleField: {
			type: String,
			default: 'title',
		},

		/**
		 * `$route.params` key holding the article id. Informational at
		 * this layer; declared so the consumer's data store can wire
		 * the same default the validator and renderer both reference.
		 */
		idParam: {
			type: String,
			default: 'id',
		},

		/**
		 * Schema slug for the sidebar tree. When set AND `tree` is
		 * non-empty the sidebar renders. Unset suppresses the sidebar
		 * regardless of `tree` content.
		 */
		sidebarSchema: {
			type: String,
			default: '',
		},

		/**
		 * Register slug for the sidebar tree. Defaults to `register`
		 * when unset (the common case).
		 */
		sidebarRegister: { // eslint-disable-line vue/no-unused-properties -- informational at this layer; CnPageRenderer forwards it from the manifest.
			type: String,
			default: '',
		},

		/**
		 * Property on each sidebar node holding its child array.
		 * Defaults to `'children'`.
		 */
		treeField: {
			type: String,
			default: 'children',
		},

		/**
		 * Property on each sidebar node holding its label. Defaults
		 * to `titleField` (so `'title'` unless overridden).
		 */
		sidebarTitleField: {
			type: String,
			default: '',
		},

		/**
		 * Property on each fetched article holding its parent's id. Setting it
		 * (or `mode: "book"`) makes the page read its tree and article from the
		 * `register` and `schema` itself when `article` is not passed.
		 */
		parentField: {
			type: String,
			default: '',
		},

		/**
		 * `'article'` (default) shows one article; `'book'` shows every
		 * article of `category` in order as one document with a table of contents.
		 */
		mode: {
			type: String,
			default: 'article',
			validator: (value) => ['article', 'book'].includes(value),
		},

		/**
		 * Property on each article that scopes the sidebar tree: only rows sharing
		 * this value with the open article are listed (for example one world).
		 */
		scopeField: {
			type: String,
			default: '',
		},

		/** Book mode: the category whose articles make up the book. */
		category: {
			type: String,
			default: '',
		},

		/** Book mode: property on each article holding its category. */
		categoryField: {
			type: String,
			default: 'category',
		},

		/** Book mode: property on each article that orders the sections. */
		orderField: {
			type: String,
			default: 'order',
		},

		/** Book mode: heading of the table of contents. */
		tocLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Contents'),
		},

		/** Empty-state heading when `article` is null. */
		emptyText: {
			type: String,
			default: () => t('nextcloud-vue', 'Article not found'),
		},

		/** Empty-state description when `article` is null. */
		emptyDescription: {
			type: String,
			default: () => t('nextcloud-vue', 'The requested article could not be found.'),
		},

		/** Empty-body heading when the article has no `contentField`. */
		emptyBodyText: {
			type: String,
			default: () => t('nextcloud-vue', 'No content'),
		},

		/** Empty-body description when the article has no `contentField`. */
		emptyBodyDescription: {
			type: String,
			default: () => t('nextcloud-vue', 'This article has no content yet.'),
		},
	},

	emits: [
		/**
		 * Emitted when a sidebar tree node is clicked. The payload is
		 * the clicked node object (the same shape the consumer placed
		 * in `tree`).
		 */
		'tree-click',
		/**
		 * Emitted when markdown parsing throws. Rare — `marked` and
		 * the helper are defensive — but the contract is explicit so
		 * consumers can log / surface a banner.
		 */
		'error',
	],

	data() {
		return {
			fetchedRows: [],
		}
	},

	computed: {
		/** Whether the page reads its own rows from the register. */
		isSourced() {
			return !this.article
				&& Boolean(this.register && this.schema)
				&& (Boolean(this.parentField) || this.mode === 'book')
		},

		/** Whether the page renders a whole category as one book. */
		isBook() {
			return this.mode === 'book'
		},

		/** The tree passed in, or the one built from the fetched rows. */
		effectiveTree() {
			if (this.tree.length || !this.isSourced || !this.parentField) {
				return this.tree
			}
			return this.buildTree(this.scopedRows)
		},

		/** The fetched rows, limited to the open article's `scopeField` value when it has one. */
		scopedRows() {
			const value = this.scopeField ? this.effectiveArticle?.[this.scopeField] : null
			if (value === undefined || value === null || value === '') {
				return this.fetchedRows
			}
			const key = (v) => String(v !== null && typeof v === 'object' ? v.id ?? v.uuid : v)
			return this.fetchedRows.filter((row) => key(row[this.scopeField]) === key(value))
		},

		/** The article passed in, or the fetched row the route points at. */
		effectiveArticle() {
			if (this.article || !this.isSourced) {
				return this.article
			}
			const id = this.$route?.params?.[this.idParam]
			if (id === undefined || id === null) {
				return null
			}
			return this.fetchedRows.find((row) => String(row.id) === String(id)) || null
		},

		/** Book mode: the category's articles in order, markdown already parsed. */
		bookArticles() {
			if (!this.isBook) {
				return []
			}
			const rows = this.fetchedRows.filter((row) => !this.category || row[this.categoryField] === this.category)
			const order = (row) => (Number.isFinite(Number(row[this.orderField])) ? Number(row[this.orderField]) : Number.MAX_SAFE_INTEGER)
			return [...rows]
				.sort((a, b) => order(a) - order(b))
				.map((row, index) => ({
					key: String(row.id ?? index),
					anchor: 'cn-wiki-section-' + String(row.id ?? index).replace(/[^A-Za-z0-9_-]/g, '-'),
					title: typeof row[this.titleField] === 'string' ? row[this.titleField] : '',
					html: this.parseMarkdown(row[this.contentField]),
				}))
		},

		/**
		 * Effective sidebar-title field — falls back to the article
		 * title field when unset so consumers can leave it off in
		 * the simple case.
		 */
		effectiveSidebarTitleField() {
			return this.sidebarTitleField || this.titleField
		},

		/**
		 * Whether the sidebar should render. Both a non-empty tree
		 * AND an explicit `sidebarSchema` are required — the schema
		 * acts as the manifest-author's "yes, I want a sidebar" signal,
		 * matching the spec's REQ-MWPT-5.
		 */
		hasSidebar() {
			return Boolean(this.sidebarSchema || this.isSourced) && !this.isBook && this.effectiveTree.length > 0
		},

		/** Article title resolved through `titleField`. */
		resolvedTitle() {
			if (!this.effectiveArticle) {
				return ''
			}
			const value = this.effectiveArticle[this.titleField]
			return typeof value === 'string' ? value : ''
		},

		/**
		 * Article body parsed to HTML through `cnRenderMarkdown`.
		 * Empty string when the article is null or has no body.
		 */
		renderedBody() {
			if (!this.effectiveArticle) {
				return ''
			}
			return this.parseMarkdown(this.effectiveArticle[this.contentField])
		},
	},

	mounted() {
		if (this.isSourced) {
			this.loadRows()
		}
	},

	methods: {
		/**
		 * Parse markdown, emitting `@error` and returning '' when it throws.
		 *
		 * @param {string} source Markdown text.
		 * @return {string}
		 */
		parseMarkdown(source) {
			try {
				return cnRenderMarkdown(source)
			} catch (error) {
				this.$emit('error', error)
				return ''
			}
		},

		/** Read the register/schema's articles into `fetchedRows`. */
		async loadRows() {
			try {
				const store = useObjectStore()
				const slug = `wiki:${this.register}:${this.schema}`
				if (!store.objectTypeRegistry?.[slug]) {
					store.registerObjectType(slug, this.schema, this.register)
				}
				const rows = await store.fetchCollectionForOptions(slug, { _limit: 500 })
				this.fetchedRows = Array.isArray(rows) ? rows : []
			} catch (error) {
				this.$emit('error', error)
			}
		},

		/**
		 * Nest flat rows under their `parentField` into `treeField` children.
		 *
		 * @param {Array<object>} rows Flat articles.
		 * @return {Array<object>} Root nodes.
		 */
		buildTree(rows) {
			const nodes = new Map(rows.map((row) => [String(row.id), { ...row, [this.treeField]: [] }]))
			const roots = []
			for (const node of nodes.values()) {
				const parent = nodes.get(String(node[this.parentField]))
				if (parent && parent !== node) {
					parent[this.treeField].push(node)
				} else {
					roots.push(node)
				}
			}
			return roots
		},

		/**
		 * Re-emit `@tree-click` with the clicked node.
		 *
		 * @param {object} node The tree node the user clicked.
		 */
		onTreeClick(node) {
			this.$emit('tree-click', node)
		},

		/**
		 * Stable v-for key for tree nodes — prefer `id`, fall back
		 * to the title field, finally to JSON-stringified shape.
		 *
		 * @param {object} node Tree node.
		 * @return {string}
		 */
		treeKey(node) {
			if (!node) {
				return ''
			}
			if (typeof node.id === 'string' || typeof node.id === 'number') {
				return String(node.id)
			}
			const title = node[this.effectiveSidebarTitleField]
			if (typeof title === 'string') {
				return title
			}
			return JSON.stringify(node)
		},
	},
}
</script>

<style scoped>
.cn-wiki-page {
	display: flex;
	gap: 24px;
	padding: 20px;
	max-width: 1200px;
	margin: 0 auto;
}

.cn-wiki-page__sidebar {
	flex: 0 0 240px;
	border-right: 1px solid var(--color-border);
	padding-right: 16px;
}

.cn-wiki-page__tree {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-wiki-page__main {
	flex: 1 1 auto;
	min-width: 0;
}

.cn-wiki-page__header {
	margin-bottom: 16px;
}

/* Without a sidebar the title starts at the left edge of the content, under
   the Nextcloud navigation toggle button (44px wide). Clear it as CnPageHeader
   does. With a sidebar the tree sits there instead and the title is clear. */
.cn-wiki-page:not(.cn-wiki-page--has-sidebar) .cn-wiki-page__header {
	padding-inline-start: 56px;
}

.cn-wiki-page__title {
	font-size: 1.6em;
	margin: 0;
	color: var(--color-main-text);
}

.cn-wiki-page__body {
	line-height: 1.7;
	color: var(--color-main-text);
}

.cn-wiki-page__body :deep(h1),
.cn-wiki-page__body :deep(h2),
.cn-wiki-page__body :deep(h3) {
	color: var(--color-main-text);
	margin-top: 1.4em;
	margin-bottom: 0.5em;
}

.cn-wiki-page__body :deep(p) {
	margin: 0 0 1em;
}

.cn-wiki-page__body :deep(code) {
	background: var(--color-background-dark);
	padding: 2px 6px;
	border-radius: var(--border-radius);
	font-family: var(--font-face-monospace, monospace);
	font-size: 0.9em;
}

.cn-wiki-page__body :deep(pre) {
	background: var(--color-background-dark);
	padding: 12px;
	border-radius: var(--border-radius);
	overflow-x: auto;
}

.cn-wiki-page__body :deep(pre code) {
	background: transparent;
	padding: 0;
}

.cn-wiki-page__body :deep(blockquote) {
	border-left: 3px solid var(--color-border);
	padding-left: 12px;
	color: var(--color-text-lighter);
	margin: 0 0 1em;
}

.cn-wiki-page__body :deep(table) {
	border-collapse: collapse;
	margin: 0 0 1em;
}

.cn-wiki-page__body :deep(th),
.cn-wiki-page__body :deep(td) {
	border: 1px solid var(--color-border);
	padding: 6px 10px;
}

.cn-wiki-page--has-sidebar .cn-wiki-page__main {
	padding-left: 8px;
}

.cn-wiki-page__section {
	margin-bottom: 32px;
}
</style>

<style>
@media print {
	/* Only while a book is on the page: this sheet is global, so unscoped
	   selectors would hide the chrome when printing any page of the app. */
	body:has(.cn-wiki-page--book) #app-navigation,
	body:has(.cn-wiki-page--book) #app-sidebar,
	body:has(.cn-wiki-page--book) #header,
	body:has(.cn-wiki-page--book) .app-navigation,
	.cn-wiki-page--book .cn-wiki-page__sidebar {
		display: none !important;
	}

	.cn-wiki-page--book .cn-wiki-page__section {
		break-before: page;
	}
}
</style>
