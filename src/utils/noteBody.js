/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * What a note's text is made of: plain text, `@mention` chips, and images.
 * Nothing else becomes markup, so a note cannot restyle the page.
 *
 * An image is written `![name](url)`. It renders as an image only when its URL
 * is a file of the SAME record, served by OpenRegister; any other image URL
 * renders as a link, so no request goes to a site the note's author chose.
 *
 * {@link parseNoteBlocks} reads a bounded Markdown subset on top of that:
 * headings (`#` to `###`), bullet and numbered lists, `**strong**`, `*emphasis*`
 * and `[links](url)`. Every block holds the same safe pieces, so raw HTML is
 * text and a link only ever gets a safe href.
 *
 * @module utils/noteBody
 * @spec openspec/specs/notes-mentions-autocomplete/spec.md#requirement-a-pasted-image-becomes-part-of-the-note
 * @spec openspec/changes/notes-leaf-rich-text-lock-export/specs/object-interactions/spec.md
 */
import { parseMentions } from './mentions.js'
import { safeHref } from './safeHref.js'

const IMAGE = /!\[([^\]\n]*)\]\(([^)\s]+)\)/g

/**
 * The path part of a URL, without the webroot's `/index.php`.
 *
 * @param {string} url An absolute or root-relative URL.
 * @return {string} The normalised path, or '' when it is not a URL at all.
 */
function normalisedPath(url) {
	try {
		const parsed = new URL(url, 'http://localhost')
		return parsed.pathname.replace(/^(\/index\.php)(?=\/)/, '')
	} catch {
		return ''
	}
}

/**
 * Whether a URL is a file of this record, served by OpenRegister: same origin
 * (relative, or on this page's own origin) and under
 * `/objects/<register>/<schema>/<id>/files/`.
 *
 * @param {string} url The image URL.
 * @param {{apiBase: string, register: string, schema: string, objectId: string}} record Where the record's files live.
 * @return {boolean} True when the image may be loaded.
 */
export function isRecordFileUrl(url, record) {
	if (!record || !record.register || !record.schema || !record.objectId || typeof url !== 'string') {
		return false
	}
	const sameOrigin = (url.startsWith('/') && !url.startsWith('//'))
		|| (typeof window !== 'undefined' && window.location && url.startsWith(`${window.location.origin}/`))
	if (!sameOrigin) {
		return false
	}
	const base = `${record.apiBase.replace(/\/$/, '')}/objects/${encodeURIComponent(record.register)}/${encodeURIComponent(record.schema)}/${encodeURIComponent(record.objectId)}/files/`
	const path = normalisedPath(url)
	return path.startsWith(normalisedPath(base)) && !path.includes('/../')
}

/**
 * Split a note into renderable pieces.
 *
 * @param {string} message The raw note text.
 * @param {{apiBase: string, register: string, schema: string, objectId: string}|null} record Where the record's files live; null shows every image as a link.
 * @return {Array<{type: 'text', value: string}|{type: 'mention', id: string, raw: string, kind?: 'group', groupId?: string}|{type: 'image', alt: string, src: string}|{type: 'link', text: string, href: string}>} Ordered pieces.
 */
export function parseNoteBody(message, record = null) {
	const text = typeof message === 'string' ? message : ''
	const pieces = []
	let last = 0
	IMAGE.lastIndex = 0
	let match
	const pushText = (chunk) => {
		for (const segment of parseMentions(chunk)) {
			pieces.push(segment)
		}
	}
	while ((match = IMAGE.exec(text)) !== null) {
		if (match.index > last) {
			pushText(text.slice(last, match.index))
		}
		const [, alt, src] = match
		if (isRecordFileUrl(src, record)) {
			pieces.push({ type: 'image', alt: alt || '', src })
		} else {
			const href = safeHref(src)
			pieces.push(href === '#' ? { type: 'text', value: match[0] } : { type: 'link', text: alt || src, href })
		}
		last = match.index + match[0].length
	}
	if (last < text.length) {
		pushText(text.slice(last))
	}
	return pieces
}

/**
 * The markdown for an uploaded image, to insert at the caret.
 *
 * @param {string} name The file name.
 * @param {string} url The file's URL.
 * @return {string} `![name](url)`.
 */
export function imageMarkdown(name, url) {
	return `![${String(name).replace(/[[\]\n]/g, ' ')}](${url})`
}

const INLINE = /\*\*([^*\n]+?)\*\*|(?<![*\w])\*([^*\s][^*\n]*?)\*(?![*\w])|(?<!!)\[([^\]\n]+)\]\(([^)\s]+)\)/g
const HEADING = /^(#{1,3})\s+(.+)$/
const BULLET = /^\s*[-*]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/

/**
 * Split one line of text into pieces, with `**strong**`, `*emphasis*` and
 * `[text](url)` on top of what {@link parseNoteBody} reads.
 *
 * @param {string} text The text.
 * @param {{apiBase: string, register: string, schema: string, objectId: string}|null} record Where the record's files live.
 * @return {Array<object>} Pieces; `strong` and `em` carry their own `pieces`.
 */
export function parseInline(text, record = null) {
	const source = typeof text === 'string' ? text : ''
	const pieces = []
	let last = 0
	INLINE.lastIndex = 0
	let match
	while ((match = INLINE.exec(source)) !== null) {
		if (match.index > last) {
			pieces.push(...parseNoteBody(source.slice(last, match.index), record))
		}
		const [whole, strong, em, linkText, linkUrl] = match
		if (strong !== undefined) {
			pieces.push({ type: 'strong', pieces: parseNoteBody(strong, record) })
		} else if (em !== undefined) {
			pieces.push({ type: 'em', pieces: parseNoteBody(em, record) })
		} else {
			const href = safeHref(linkUrl)
			pieces.push(href === '#' ? { type: 'text', value: whole } : { type: 'link', text: linkText, href })
		}
		last = match.index + whole.length
	}
	if (last < source.length) {
		pieces.push(...parseNoteBody(source.slice(last), record))
	}
	return pieces
}

/**
 * Split a note into blocks of the Markdown subset: headings, lists and
 * paragraphs, each holding inline pieces ({@link parseInline}).
 *
 * A paragraph keeps its line breaks (its pieces hold the newlines). Anything
 * else, raw HTML included, stays text.
 *
 * @param {string} message The raw note text.
 * @param {{apiBase: string, register: string, schema: string, objectId: string}|null} record Where the record's files live.
 * @return {Array<{type: 'heading', level: number, pieces: Array<object>}|{type: 'list', ordered: boolean, items: Array<Array<object>>}|{type: 'paragraph', pieces: Array<object>}>} Ordered blocks.
 */
export function parseNoteBlocks(message, record = null) {
	const lines = (typeof message === 'string' ? message : '').split(/\r?\n/)
	const blocks = []
	let paragraph = []
	const flush = () => {
		while (paragraph.length > 0 && paragraph[paragraph.length - 1].trim() === '') {
			paragraph.pop()
		}
		if (paragraph.length > 0) {
			blocks.push({ type: 'paragraph', pieces: parseInline(paragraph.join('\n'), record) })
		}
		paragraph = []
	}
	for (const line of lines) {
		const heading = HEADING.exec(line)
		const bullet = BULLET.exec(line)
		const numbered = bullet ? null : NUMBERED.exec(line)
		if (heading) {
			flush()
			blocks.push({ type: 'heading', level: heading[1].length, pieces: parseInline(heading[2].trim(), record) })
		} else if (bullet || numbered) {
			flush()
			const ordered = numbered !== null
			const item = parseInline((bullet || numbered)[1], record)
			const previous = blocks[blocks.length - 1]
			if (previous && previous.type === 'list' && previous.ordered === ordered) {
				previous.items.push(item)
			} else {
				blocks.push({ type: 'list', ordered, items: [item] })
			}
		} else if (line.trim() === '' && paragraph.length === 0) {
			continue
		} else {
			paragraph.push(line)
		}
	}
	flush()
	return blocks
}
