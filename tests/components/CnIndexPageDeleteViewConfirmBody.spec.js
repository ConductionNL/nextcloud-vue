/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The delete-view confirm's sentence as the board words it (DqFilterVerwijderen):
 * no view name in the board look, where the subtitle carries it, and what stays
 * in the page's own words.
 *
 * @spec openspec/changes/board-delete-view-confirm-body/specs/board-delete-view-confirm-body/spec.md#requirement-the-delete-view-confirm-says-what-stays-in-the-apps-words
 */
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const { deleteViewMessage } = CnIndexPage.computed
const identity = (key) => key

describe('CnIndexPage delete-view confirm sentence', () => {
	it('declares savedViewDeleteStays as an empty string by default', () => {
		expect(CnIndexPage.props.savedViewDeleteStays).toEqual({ type: String, default: '' })
	})

	it('says "The view" without its name in the board look, and what stays in the page\'s words', () => {
		const vm = {
			isBoardLook: true,
			viewPendingDelete: { name: 'Zin' },
			savedViewDeleteStays: 'The cases themselves stay.',
			cnTranslate: identity,
		}
		expect(deleteViewMessage.call(vm)).toBe('The view leaves your list and the menu on the left. The cases themselves stay. This cannot be undone.')
	})

	it('translates the page\'s sentence through the app\'s catalogue', () => {
		const cnTranslate = jest.fn(() => 'De zaken zelf blijven staan.')
		const vm = { isBoardLook: true, viewPendingDelete: { name: 'Zin' }, savedViewDeleteStays: 'The cases themselves stay.', cnTranslate }
		expect(deleteViewMessage.call(vm)).toContain('De zaken zelf blijven staan. This cannot be undone.')
		expect(cnTranslate).toHaveBeenCalledWith('The cases themselves stay.')
	})

	it('keeps the name and the generic sentence in the Nextcloud look without a page sentence', () => {
		const vm = { isBoardLook: false, viewPendingDelete: { name: 'Mine' }, savedViewDeleteStays: '', cnTranslate: identity }
		expect(deleteViewMessage.call(vm)).toBe('The view "Mine" leaves your list and the menu on the left. The items themselves stay. This cannot be undone.')
	})

	it('still names who it was shared with between the two sentences', () => {
		const vm = {
			isBoardLook: true,
			viewPendingDelete: { name: 'Zin', sharedWith: [{ group: 'woo', mode: 'read' }] },
			savedViewDeleteStays: 'The cases themselves stay.',
			cnTranslate: identity,
		}
		expect(deleteViewMessage.call(vm)).toBe('The view leaves your list and the menu on the left. It is shared with woo; it leaves their lists too. The cases themselves stay. This cannot be undone.')
	})

	it('says nothing without a view pending delete', () => {
		expect(deleteViewMessage.call({ viewPendingDelete: null })).toBe('')
	})
})
