/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A second board drop cancels the drop form that is still open, so the first
 * card goes back and only the second drop's form stays.
 *
 * @spec openspec/specs/board-view/spec.md#requirement-a-drop-can-ask-a-form-first
 */
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

describe('CnIndexPage askBoardDropForm', () => {
	it('rejects the open form when a second drop asks for its own', async () => {
		const page = { boardDropForm: null }
		const first = CnIndexPage.methods.askBoardDropForm.call(page, { title: 'First' })
		const firstFailure = first.catch((error) => error.message)

		const second = CnIndexPage.methods.askBoardDropForm.call(page, { title: 'Second' })

		await expect(firstFailure).resolves.toBe('The move was cancelled.')
		expect(page.boardDropForm.dialog.title).toBe('Second')

		CnIndexPage.methods.onBoardDropFormConfirm.call(page, { reason: 'lost' })
		await expect(second).resolves.toEqual({ reason: 'lost' })
		expect(page.boardDropForm).toBeNull()
	})
})
