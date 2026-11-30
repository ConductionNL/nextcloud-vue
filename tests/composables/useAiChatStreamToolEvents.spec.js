/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * useAiChatStream tells the page about tool steps as window events, so a
 * script of the app that owns a tool can act on its answer on the page the
 * companion runs on (an edit the open office editor must make).
 */

jest.mock('@microsoft/fetch-event-source', () => ({
	__esModule: true,
	fetchEventSource: jest.fn(),
}))

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(),
		post: jest.fn(),
	},
}))

const { fetchEventSource } = require('@microsoft/fetch-event-source')
const axios = require('@nextcloud/axios').default
const {
	useAiChatStream,
	AI_TOOL_CALL_EVENT,
	AI_TOOL_RESULT_EVENT,
	announceToolEvent,
} = require('../../src/composables/useAiChatStream.js')

const FINAL = { event: 'final', data: JSON.stringify({ messageId: 'm1', conversationUuid: 'conv-1', fullText: 'Done' }) }

/**
 * Replay SSE frames through the mocked fetchEventSource.
 *
 * @param {Array<object>} events The frames.
 * @return {void}
 */
function replay(events) {
	fetchEventSource.mockImplementation(async (_url, options) => {
		await options.onopen({ ok: true, status: 200 })
		for (const evt of events) {
			options.onmessage(evt)
		}
	})
}

/**
 * Collect the window events of one name while `run` runs.
 *
 * @param {string} name The event name.
 * @param {function(): Promise<void>} run The work.
 * @return {Promise<Array<object>>} The details, in order.
 */
async function collect(name, run) {
	const seen = []
	const listener = (event) => seen.push(event.detail)
	window.addEventListener(name, listener)
	try {
		await run()
	} finally {
		window.removeEventListener(name, listener)
	}
	return seen
}

describe('useAiChatStream tool events', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('names the two events', () => {
		expect(AI_TOOL_CALL_EVENT).toBe('cn-ai:tool-call')
		expect(AI_TOOL_RESULT_EVENT).toBe('cn-ai:tool-result')
	})

	it('announces a tool call and its answer, with the call arguments on the answer', async () => {
		replay([
			{ event: 'tool_call', data: JSON.stringify({ toolId: 'filinq.editDocument', arguments: { fileId: 7 } }) },
			{ event: 'tool_result', data: JSON.stringify({ toolId: 'filinq.editDocument', result: { delivery: 'editor' }, isError: false }) },
			FINAL,
		])
		const stream = useAiChatStream(null)

		const calls = []
		const listener = (event) => calls.push(event.detail)
		window.addEventListener(AI_TOOL_CALL_EVENT, listener)
		const results = await collect(AI_TOOL_RESULT_EVENT, () => stream.send('Change the deadline'))
		window.removeEventListener(AI_TOOL_CALL_EVENT, listener)

		expect(calls).toEqual([{ toolId: 'filinq.editDocument', arguments: { fileId: 7 }, conversationUuid: null }])
		expect(results).toEqual([{
			toolId: 'filinq.editDocument',
			arguments: { fileId: 7 },
			result: { delivery: 'editor' },
			isError: false,
			conversationUuid: null,
		}])
	})

	it('pairs a second answer of the same tool with the second call', async () => {
		replay([
			{ event: 'tool_call', data: JSON.stringify({ toolId: 'search', arguments: { q: 'a' } }) },
			{ event: 'tool_call', data: JSON.stringify({ toolId: 'search', arguments: { q: 'b' } }) },
			{ event: 'tool_result', data: JSON.stringify({ toolId: 'search', result: 'A' }) },
			{ event: 'tool_result', data: JSON.stringify({ toolId: 'search', result: 'B' }) },
			FINAL,
		])
		const stream = useAiChatStream(null)

		const results = await collect(AI_TOOL_RESULT_EVENT, () => stream.send('Search twice'))

		expect(results.map((r) => [r.arguments.q, r.result])).toEqual([['a', 'A'], ['b', 'B']])
		const steps = stream.state.messages.find((m) => m.role === 'assistant').toolCalls
		expect(steps.map((s) => s.result)).toEqual(['A', 'B'])
	})

	it('announces an error answer as an error', async () => {
		replay([
			{ event: 'tool_call', data: JSON.stringify({ toolId: 'x', arguments: {} }) },
			{ event: 'tool_result', data: JSON.stringify({ toolId: 'x', result: 'refused', isError: true }) },
			FINAL,
		])
		const stream = useAiChatStream(null)

		const results = await collect(AI_TOOL_RESULT_EVENT, () => stream.send('Try'))

		expect(results[0].isError).toBe(true)
	})

	it('announces the answered steps of the non-streaming fallback, in order', async () => {
		fetchEventSource.mockImplementation(async (_url, options) => {
			await options.onopen({ ok: false, status: 404 })
		})
		axios.post.mockResolvedValue({
			status: 200,
			data: {
				content: 'Done',
				conversation: 'conv-9',
				toolCalls: [
					{ toolId: 'a', arguments: { n: 1 }, result: 1 },
					{ toolId: 'b', arguments: { n: 2 } },
					{ toolId: 'c', arguments: { n: 3 }, result: 3, isError: true },
				],
			},
		})
		const stream = useAiChatStream(null)

		const results = await collect(AI_TOOL_RESULT_EVENT, () => stream.send('Hi'))

		expect(results).toEqual([
			{ toolId: 'a', arguments: { n: 1 }, result: 1, isError: false, conversationUuid: 'conv-9' },
			{ toolId: 'c', arguments: { n: 3 }, result: 3, isError: true, conversationUuid: 'conv-9' },
		])
	})

	it('a listener that throws does not break the conversation', async () => {
		replay([
			{ event: 'tool_call', data: JSON.stringify({ toolId: 'x', arguments: {} }) },
			{ event: 'tool_result', data: JSON.stringify({ toolId: 'x', result: 1 }) },
			FINAL,
		])
		const stream = useAiChatStream(null)
		const thrower = () => {
			throw new Error('listener bug')
		}
		const spy = jest.spyOn(window, 'dispatchEvent').mockImplementation(() => {
			thrower()
		})

		await stream.send('Hi')

		expect(spy).toHaveBeenCalled()
		expect(stream.state.messages.find((m) => m.role === 'assistant').content).toBe('Done')
		spy.mockRestore()
	})

	it('announceToolEvent is a no-op without a window event target', () => {
		const original = window.dispatchEvent
		window.dispatchEvent = undefined
		expect(() => announceToolEvent(AI_TOOL_RESULT_EVENT, {})).not.toThrow()
		window.dispatchEvent = original
	})
})
