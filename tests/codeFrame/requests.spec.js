/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The frame asks, the page decides: navigate, notice and setField.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-frame-asks-the-page-decides
 */
import { CODE_FRAME_NOTICE_MAX, createCodeFrameRequestHandler } from '../../src/codeFrame/requests.js'

const MANIFEST = { pages: [{ id: 'asset', route: '/assets/:id' }, { id: 'plan', route: '/plan' }] }
const SCHEMA = { properties: { status: { type: 'string' }, floors: { type: 'integer' }, uuid: { type: 'string', readOnly: true } } }
const OBJECT = { id: 7, status: 'open', floors: 2 }

function setup(over = {}) {
	let clock = 10000
	const calls = { navigate: [], notify: [], save: [] }
	const handle = createCodeFrameRequestHandler({
		manifest: () => MANIFEST,
		navigate: (location) => calls.navigate.push(location),
		notify: (text, kind) => calls.notify.push([text, kind]),
		inputs: () => ['object'],
		object: () => OBJECT,
		schema: () => SCHEMA,
		saveObject: async (record) => { calls.save.push(record) },
		refusedText: 'You cannot change this record.',
		now: () => clock,
		...over,
	})
	return {
		handle,
		calls,
		tick: (ms) => {
			clock += ms
		},
	}
}

describe('navigate', () => {
	it('pushes a manifest page with its own string params', async () => {
		const { handle, calls } = setup()
		expect(await handle({ type: 'navigate', page: 'asset', params: { id: '8' } })).toBe('navigated')
		expect(calls.navigate).toEqual([{ name: 'asset', params: { id: '8' } }])
	})

	it('drops a page that is not in the manifest, a foreign param, and a non-string param', async () => {
		const { handle, calls } = setup()
		expect(await handle({ type: 'navigate', page: 'https://example.org' })).toBe('dropped')
		expect(await handle({ type: 'navigate', page: 'plan', params: { id: '8' } })).toBe('dropped')
		expect(await handle({ type: 'navigate', page: 'asset', params: { id: 8 } })).toBe('dropped')
		expect(calls.navigate).toEqual([])
	})
})

describe('notice', () => {
	it('shows plain text cut at 200 characters, at most once every two seconds', async () => {
		const { handle, calls, tick } = setup()
		expect(await handle({ type: 'notice', text: 'x'.repeat(300) })).toBe('noticed')
		expect(calls.notify[0][0]).toHaveLength(CODE_FRAME_NOTICE_MAX)
		expect(await handle({ type: 'notice', text: 'again' })).toBe('dropped')
		tick(2000)
		expect(await handle({ type: 'notice', text: 'again' })).toBe('noticed')
		expect(calls.notify).toHaveLength(2)
	})
})

describe('setField', () => {
	it('writes the page\'s record, never the one the message names', async () => {
		const { handle, calls } = setup()
		expect(await handle({ type: 'setField', field: 'status', value: 'closed', id: 99, objectId: 99 })).toBe('saved')
		expect(calls.save).toEqual([{ id: 7, status: 'closed', floors: 2 }])
	})

	it('drops a read-only or unknown property, a wrong type, and a frame without the object input', async () => {
		const { handle, calls } = setup()
		expect(await handle({ type: 'setField', field: 'uuid', value: 'x' })).toBe('dropped')
		expect(await handle({ type: 'setField', field: 'id', value: 8 })).toBe('dropped')
		expect(await handle({ type: 'setField', field: 'floors', value: '3' })).toBe('dropped')
		const noObject = setup({ inputs: () => ['rows'] })
		expect(await noObject.handle({ type: 'setField', field: 'status', value: 'closed' })).toBe('dropped')
		expect(calls.save).toEqual([])
	})

	it('shows the refusal when the server refuses, and the record stays as it was', async () => {
		const refuse = async () => {
			throw Object.assign(new Error('Forbidden'), { status: 403 })
		}
		const { handle, calls } = setup({ saveObject: refuse })
		expect(await handle({ type: 'setField', field: 'status', value: 'closed' })).toBe('refused')
		expect(calls.notify).toEqual([['You cannot change this record.', 'error']])
		expect(OBJECT.status).toBe('open')
	})

	it('handles one setField at a time', async () => {
		let release
		const { handle } = setup({
			saveObject: () => new Promise((resolve) => {
				release = resolve
			}),
		})
		const first = handle({ type: 'setField', field: 'status', value: 'a' })
		expect(await handle({ type: 'setField', field: 'status', value: 'b' })).toBe('dropped')
		release()
		expect(await first).toBe('saved')
	})
})

it('drops any other type', async () => {
	expect(await setup().handle({ type: 'fetch', url: '/x' })).toBe('dropped')
})
