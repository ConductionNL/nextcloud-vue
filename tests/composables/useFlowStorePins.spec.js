/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An author pins a step's output on the saved flow's draft; a test (dry-run)
 * then uses it instead of running the step.
 *
 * @spec openspec/specs/flow-pins/spec.md
 */

import axios from '@nextcloud/axios'
import { createPinia, setActivePinia } from 'pinia'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(() => Promise.resolve({ data: { results: [] } })),
		put: jest.fn((url, body) => Promise.resolve({ data: { id: 'f-1', pins: body.pins } })),
	},
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u }))

function store() {
	setActivePinia(createPinia())
	const s = useFlowStore()
	s.flow = { id: 'f-1', name: 'A flow', nodes: [{ id: 'check' }, { id: 'tell' }], edges: [], pins: { check: [{ json: { ok: true } }] } }
	s.flows = [{ id: 'f-1', name: 'A flow' }]
	return s
}

describe('useFlowStore pins', () => {
	beforeEach(() => axios.put.mockClear())

	it('pins one step and keeps the other pins', async () => {
		const s = store()
		expect(await s.pinStep('tell', [{ sent: true }])).toBe(true)

		expect(axios.put).toHaveBeenCalledWith('/apps/openregister/api/flows/f-1/pins', {
			pins: { check: [{ json: { ok: true } }], tell: [{ sent: true }] },
		})
		expect(s.flow.pins.tell).toEqual([{ sent: true }])
		expect(s.flows[0].pins.tell).toEqual([{ sent: true }])
		expect(s.pinning).toBe(false)
	})

	it('removes one pin and keeps the rest', async () => {
		const s = store()
		s.flow.pins.tell = [{ sent: true }]
		expect(await s.unpinStep('check')).toBe(true)

		expect(axios.put).toHaveBeenCalledWith('/apps/openregister/api/flows/f-1/pins', { pins: { tell: [{ sent: true }] } })
		expect(s.flow.pins).toEqual({ tell: [{ sent: true }] })
	})

	it('refuses an unsaved flow without a request', async () => {
		const s = store()
		s.flow.id = ''
		expect(await s.pinStep('tell', [])).toBe(false)
		expect(axios.put).not.toHaveBeenCalled()
		expect(s.pinError).not.toBe('')
	})

	it('keeps the server refusal and the stored pins when the write is refused', async () => {
		const s = store()
		axios.put.mockRejectedValueOnce({ response: { data: { error: 'The flow has no step "ghost" to pin.' } } })
		expect(await s.pinStep('ghost', [])).toBe(false)
		expect(s.pinError).toBe('The flow has no step "ghost" to pin.')
		expect(s.flow.pins).toEqual({ check: [{ json: { ok: true } }] })
	})
})
