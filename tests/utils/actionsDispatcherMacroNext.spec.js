// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * A macro run says where the person goes next (macro-flows-with-next-item):
 * the dispatcher publishes `next` or `list` on its own channel after the run,
 * and a detail page steps to the next record of the list on `next`.
 *
 * @spec openspec/changes/macro-flows-with-next-item/specs/flow-engine/spec.md#requirement-a-manual-trigger-declares-where-the-person-goes-next
 */

import axios from '@nextcloud/axios'
import { emit } from '@nextcloud/event-bus'
import { actionRunNext, dispatchAction, OBJECT_ACTION_NEXT_CHANNEL } from '../../src/utils/actionsDispatcher.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), put: jest.fn(), get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/index.php${p}`, generateOcsUrl: (p) => p, imagePath: (p) => p, generateFilePath: (p) => p }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showError: jest.fn(), showSuccess: jest.fn() }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const MACRO = { id: 'close', label: 'Close and notify', type: 'object-action', action: 'close-and-notify' }
const CONTEXT = { tokenCtx: { register: 'dossiq', schema: 'case', objectId: 'c-7' }, translate: (s) => s }

describe('macro next', () => {
	beforeEach(() => {
		axios.post.mockReset()
		emit.mockReset()
	})

	it('reads only next and list as a move', () => {
		expect(actionRunNext({ next: 'next' })).toBe('next')
		expect(actionRunNext({ next: 'list' })).toBe('list')
		expect(actionRunNext({ next: 'stay' })).toBeNull()
		expect(actionRunNext({ next: 'elsewhere' })).toBeNull()
		expect(actionRunNext(undefined)).toBeNull()
	})

	it('publishes next after the run, beside the page refresh', async () => {
		axios.post.mockResolvedValue({ status: 200, data: { run: 'r-1', outcome: 'completed', next: 'next' } })

		await dispatchAction(MACRO, CONTEXT)

		expect(axios.post).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/dossiq/case/c-7/actions/close-and-notify', { inputs: {} })
		expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
		expect(emit).toHaveBeenCalledWith(OBJECT_ACTION_NEXT_CHANNEL, { next: 'next', action: 'close-and-notify', objectId: 'c-7' })
	})

	it('publishes nothing for stay', async () => {
		axios.post.mockResolvedValue({ status: 200, data: { run: 'r-1', outcome: 'completed', next: 'stay' } })

		await dispatchAction(MACRO, CONTEXT)

		expect(emit).not.toHaveBeenCalledWith(OBJECT_ACTION_NEXT_CHANNEL, expect.anything())
	})
})
