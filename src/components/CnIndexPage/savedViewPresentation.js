/*!
 * The view mode a saved view was saved with.
 *
 * OpenRegister stores a view's presentation as `{ viewType, kanban?, calendar?,
 * gallery?, tree? }`. CnIndexPage names some of those modes differently, so the
 * stored name is mapped before it is applied.
 *
 * @spec openspec/changes/index-page-saved-view-presentation/specs/index-page/spec.md
 * @license EUPL-1.2
 * @copyright 2026 Conduction B.V.
 */

/** OpenRegister's presentation names that CnIndexPage spells differently. */
const MODE_OF_VIEW_TYPE = { kanban: 'board' }

/**
 * The view mode to open a saved view in, or null to keep the reader's mode.
 *
 * A view without a presentation (a legacy view), or one whose mode this page
 * does not offer, keeps the mode the reader had.
 *
 * @param {object|null} presentation The saved view's `presentation`.
 * @param {Array<string>} offered The view modes the page offers.
 * @return {string|null}
 */
export function viewModeOfPresentation(presentation, offered) {
	const type = presentation && typeof presentation.viewType === 'string' ? presentation.viewType : ''
	if (type === '') {
		return null
	}
	const mode = MODE_OF_VIEW_TYPE[type] ?? type
	return Array.isArray(offered) && offered.includes(mode) ? mode : null
}

/**
 * The settings a saved view's presentation carries for one view, such as its
 * calendar's `dateField`; an empty object when it carries none.
 *
 * @param {object|null} presentation The saved view's `presentation`.
 * @param {string} key The settings block, for example `calendar` or `gallery`.
 * @return {object}
 */
export function settingsOfPresentation(presentation, key) {
	const block = presentation && presentation[key]
	return block && typeof block === 'object' && !Array.isArray(block) ? block : {}
}

/**
 * A saved kanban view's settings in the shape of CnIndexPage's `board` config:
 * OpenRegister's `groupByField` is the board's `statusField`.
 *
 * @param {object|null} presentation The saved view's `presentation`.
 * @return {object}
 */
export function boardOfPresentation(presentation) {
	const kanban = settingsOfPresentation(presentation, 'kanban')
	const board = {}
	if (typeof kanban.groupByField === 'string' && kanban.groupByField !== '') {
		board.statusField = kanban.groupByField
	}
	if (Array.isArray(kanban.cardFields) && kanban.cardFields.length > 0) {
		board.cardFields = kanban.cardFields
	}
	return board
}
