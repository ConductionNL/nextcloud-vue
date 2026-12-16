/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The bridge between a note and the Text app's editor: which factory to mount,
 * and the two spellings of a mention. Text writes a mention as a link,
 * `@[name](mention://user/<id>)`; a note stores it as `@"<id>"`, which is what
 * the notes leaf notifies on.
 */

const TEXT_MENTION = /@\[[^\]]*\]\(mention:\/\/user\/([^)\s]+)\)/g
const NOTE_MENTION = /@"([^"\s]+)"/g

/**
 * Text's editor factory, when the Text app is on the page.
 *
 * @param {object|null} win The window.
 * @return {((options: object) => Promise<object>)|null} `createMarkdownContentEditor`, else `createEditor`, else null.
 */
export function textEditorFactory(win) {
	const text = win && win.OCA && win.OCA.Text
	if (!text) {
		return null
	}
	if (typeof text.createMarkdownContentEditor === 'function') {
		return text.createMarkdownContentEditor
	}
	return typeof text.createEditor === 'function' ? text.createEditor : null
}

/**
 * A note's text with Text's mention links turned into `@"<id>"`.
 *
 * @param {string} markdown The Markdown Text answered.
 * @return {string} The note text.
 */
export function fromTextMentions(markdown) {
	return String(markdown ?? '').replace(TEXT_MENTION, (match, id) => `@"${decodeURIComponent(id)}"`)
}

/**
 * A note's text with its `@"<id>"` mentions as Text's mention links.
 *
 * @param {string} note The note text.
 * @return {string} Markdown for Text.
 */
export function toTextMentions(note) {
	return String(note ?? '').replace(NOTE_MENTION, (match, id) => `@[${id}](mention://user/${encodeURIComponent(id)})`)
}
