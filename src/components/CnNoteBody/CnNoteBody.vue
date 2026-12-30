<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div v-if="markdown" class="cn-note-body cn-note-body--markdown" data-testid="cn-note-body">
		<template v-for="(block, index) in blocks" :key="index">
			<component
				:is="'h' + (block.level + 3)"
				v-if="block.type === 'heading'"
				class="cn-note-body__heading"
				data-testid="cn-note-heading">
				<CnNotePieces :pieces="block.pieces" :names="names" />
			</component>
			<component
				:is="block.ordered ? 'ol' : 'ul'"
				v-else-if="block.type === 'list'"
				class="cn-note-body__list">
				<li v-for="(item, itemIndex) in block.items" :key="itemIndex">
					<CnNotePieces :pieces="item" :names="names" />
				</li>
			</component>
			<p v-else class="cn-note-body__paragraph">
				<CnNotePieces :pieces="block.pieces" :names="names" />
			</p>
		</template>
	</div>
	<span v-else class="cn-note-body" data-testid="cn-note-body">
		<template v-for="(piece, index) in pieces" :key="index">
			<span
				v-if="piece.type === 'mention'"
				class="cn-note-body__mention cn-notes-tab__mention"
				:class="{
					'cn-note-body__mention--group': piece.kind === 'group',
					'cn-note-body__mention--unknown cn-notes-tab__mention--unknown': piece.kind !== 'group' && !names[piece.id],
				}"
				:data-testid="piece.kind === 'group' ? 'cn-note-group-chip' : 'cn-note-user-chip'">{{ chipText(piece) }}</span>
			<img
				v-else-if="piece.type === 'image'"
				class="cn-note-body__image"
				:src="piece.src"
				:alt="piece.alt"
				loading="lazy">
			<a
				v-else-if="piece.type === 'link'"
				class="cn-note-body__link"
				:href="piece.href"
				target="_blank"
				rel="noopener noreferrer">{{ piece.text }}</a>
			<template v-else>{{ piece.value }}</template>
		</template>
	</span>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { h } from 'vue'
import { parseNoteBlocks, parseNoteBody } from '../../utils/noteBody.js'

/**
 * Renders a list of note pieces: text, mention chips, images, links, and
 * `strong` / `em` around their own pieces. Text is always a text node, so raw
 * HTML in a note shows as text.
 */
const CnNotePieces = {
	name: 'CnNotePieces',
	props: {
		pieces: { type: Array, default: () => [] },
		names: { type: Object, default: () => ({}) },
	},
	render() {
		const draw = (piece) => {
			if (piece.type === 'strong' || piece.type === 'em') {
				return h(piece.type, piece.pieces.map(draw))
			}
			if (piece.type === 'mention') {
				const group = piece.kind === 'group'
				const known = group || Boolean(this.names[piece.id])
				const text = this.names[piece.id] || (group ? t('nextcloud-vue', 'Group {name}', { name: piece.groupId }) : piece.id)
				return h('span', {
					class: ['cn-note-body__mention', 'cn-notes-tab__mention', { 'cn-note-body__mention--group': group, 'cn-note-body__mention--unknown cn-notes-tab__mention--unknown': !known }],
					'data-testid': group ? 'cn-note-group-chip' : 'cn-note-user-chip',
				}, text)
			}
			if (piece.type === 'image') {
				return h('img', { class: 'cn-note-body__image', src: piece.src, alt: piece.alt, loading: 'lazy' })
			}
			if (piece.type === 'link') {
				return h('a', { class: 'cn-note-body__link', href: piece.href, target: '_blank', rel: 'noopener noreferrer' }, piece.text)
			}
			return piece.value
		}
		return this.pieces.map(draw)
	},
}

/**
 * CnNoteBody — the text of one note: plain text, `@mention` chips (users and
 * groups) and images. Nothing else becomes markup, so a note cannot restyle
 * the page. An image renders only when its URL is a file of the same record
 * served by OpenRegister; any other image URL shows as a link.
 *
 * With `markdown`, the note is read as a bounded Markdown subset: headings
 * (`#` to `###`), bullet and numbered lists, `**strong**`, `*emphasis*` and
 * `[links](url)`. Raw HTML stays text and a link only gets a safe href.
 *
 * Example:
 * ```vue
 * <CnNoteBody :message="note.message" :record="{ apiBase, register, schema, objectId }" :names="names" markdown />
 * ```
 */
export default {
	name: 'CnNoteBody',

	components: { CnNotePieces },

	props: {
		/** The raw note text. */
		message: {
			type: String,
			default: '',
		},

		/**
		 * The record the note belongs to, `{ apiBase, register, schema, objectId }`:
		 * only images that are files of this record are shown as images. Null shows
		 * every image as a link.
		 *
		 * @type {{apiBase: string, register: string, schema: string, objectId: string}|null}
		 */
		record: {
			type: Object,
			default: null,
		},

		/**
		 * Display names of mentioned users by id. An unresolved user shows its id
		 * as a muted chip; a group shows its id (its display name is Nextcloud's
		 * to give, resolved by the host through this map as `group/<gid>`).
		 *
		 * @type {Object<string, string>}
		 */
		names: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Read the note as the Markdown subset (headings, lists, strong,
		 * emphasis, links). Off, the text renders as before: only mentions,
		 * images and image links become markup.
		 */
		markdown: {
			type: Boolean,
			default: false,
		},
	},

	computed: {
		pieces() {
			return parseNoteBody(this.message, this.record)
		},

		blocks() {
			return parseNoteBlocks(this.message, this.record)
		},
	},

	methods: {
		/**
		 * @param {{id: string, kind: string, groupId?: string}} piece A mention.
		 * @return {string} The chip text.
		 */
		chipText(piece) {
			if (piece.kind === 'group') {
				return this.names[piece.id] || t('nextcloud-vue', 'Group {name}', { name: piece.groupId })
			}
			return this.names[piece.id] || piece.id
		},
	},
}
</script>

<style scoped>
.cn-note-body {
	overflow-wrap: anywhere;
	white-space: pre-wrap;
}

.cn-note-body--markdown {
	white-space: normal;
}

.cn-note-body__paragraph {
	margin: 0 0 4px;
	white-space: pre-wrap;
}

.cn-note-body__heading {
	margin: 4px 0;
	font-weight: bold;
}

.cn-note-body__list {
	margin: 0 0 4px;
	padding-inline-start: 20px;
}

.cn-note-body__list li {
	list-style: disc;
}

ol.cn-note-body__list li {
	list-style: decimal;
}

.cn-note-body__mention {
	padding: 0 4px;
	background: var(--color-primary-element-light);
	border-radius: var(--border-radius);
}

.cn-note-body__mention--group {
	font-weight: bold;
}

.cn-note-body__mention--unknown {
	color: var(--color-text-maxcontrast);
}

.cn-note-body__image {
	display: block;
	max-width: 100%;
	max-height: 240px;
	margin: 4px 0;
	border-radius: var(--border-radius);
}
</style>

<style>
/* The markdown mode's inline pieces are drawn by CnNotePieces, outside this file's scope. */
.cn-note-body--markdown .cn-note-body__mention {
	padding: 0 4px;
	background: var(--color-primary-element-light);
	border-radius: var(--border-radius);
}

.cn-note-body--markdown .cn-note-body__mention--group {
	font-weight: bold;
}

.cn-note-body--markdown .cn-note-body__mention--unknown {
	color: var(--color-text-maxcontrast);
}

.cn-note-body--markdown .cn-note-body__image {
	display: block;
	max-width: 100%;
	max-height: 240px;
	margin: 4px 0;
	border-radius: var(--border-radius);
}
</style>
