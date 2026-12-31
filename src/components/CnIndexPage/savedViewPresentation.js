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
