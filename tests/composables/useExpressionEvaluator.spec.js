/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * One evaluator frame per page, created on the first expression, with a
 * one-second budget per batch.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
import { getCurrentUser } from '@nextcloud/auth'
import { createExpressionEvaluator, evaluatorDocumentUrl } from '../../src/composables/useExpressionEvaluator.js'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'admin' })) }))

const frames = () => Array.from(document.querySelectorAll('iframe.cn-expression-evaluator'))

/**
 * Load the evaluator frame and capture what the page posts into it.
 *
 * @return {{frame: HTMLIFrameElement, posted: object[]}} The frame and its inbox.
 */
function loadFrame() {
	const frame = frames()[0]
	const posted = []
	frame.contentWindow.postMessage = (message, target) => posted.push({ message, target })
	frame.dispatchEvent(new Event('load'))
	return { frame, posted }
}

/**
 * Answer from the frame, as the evaluator runtime would.
 *
 * @param {HTMLIFrameElement} frame The frame.
 * @param {object} data The message.
 * @param {string} [origin] The origin.
 */
function answer(frame, data, origin = 'null') {
	window.dispatchEvent(new MessageEvent('message', { data, origin, source: frame.contentWindow }))
}

afterEach(() => {
	frames().forEach((f) => f.remove())
	jest.useRealTimers()
})

describe('createExpressionEvaluator', () => {
	it('creates no frame until the first expression', async () => {
		const ev = createExpressionEvaluator({ url: () => '/apps/buildiq/evaluator' })
		expect(await ev.evaluate([])).toEqual({})
		expect(ev.hasFrame()).toBe(false)
		expect(frames()).toHaveLength(0)
		ev.destroy()
	})

	it('sends one batch after connect and resolves each key from the answer', async () => {
		const ev = createExpressionEvaluator({ url: () => '/apps/buildiq/evaluator' })
		const pending = ev.evaluate([{ key: 'r1', expression: 'row.aantal * row.prijs', scope: { row: { aantal: 3, prijs: 12.5 } } }, { key: 'r2', expression: 'boom()', scope: {} }])
		expect(frames()).toHaveLength(1)
		expect(frames()[0].getAttribute('sandbox')).toBe('allow-scripts')
		const { frame, posted } = loadFrame()
		const [connect, evaluate] = posted.map((p) => p.message)
		expect(connect.type).toBe('connect')
		expect(evaluate).toMatchObject({ type: 'evaluate', channel: connect.channel, items: [{ key: 'r1' }, { key: 'r2' }] })
		expect(posted.every((p) => p.target === '*')).toBe(true)

		answer(frame, { type: 'values', channel: connect.channel, batch: evaluate.batch, values: [{ key: 'r1', value: 37.5 }, { key: 'r2', error: 'thrown' }] })
		expect(await pending).toEqual({ r1: { value: 37.5 }, r2: { error: 'thrown' } })
		ev.destroy()
		expect(frames()).toHaveLength(0)
	})

	it('drops answers on another channel or from another source', async () => {
		jest.useFakeTimers()
		const ev = createExpressionEvaluator({ url: () => '/apps/buildiq/evaluator' })
		const pending = ev.evaluate([{ key: 'k', expression: '1', scope: {} }])
		const { frame, posted } = loadFrame()
		const { batch } = posted[1].message
		answer(frame, { type: 'values', channel: 'f'.repeat(32), batch, values: [{ key: 'k', value: 'forged' }] })
		window.dispatchEvent(new MessageEvent('message', { data: { type: 'values', channel: posted[0].message.channel, batch, values: [{ key: 'k', value: 'forged' }] }, origin: 'null', source: window }))
		jest.advanceTimersByTime(1000)
		expect(await pending).toEqual({ k: { error: 'timeout' } })
	})

	it('removes the frame after one second without an answer, and the next batch gets a fresh one', async () => {
		jest.useFakeTimers()
		const ev = createExpressionEvaluator({ url: () => '/apps/buildiq/evaluator' })
		const pending = ev.evaluate([{ key: 'a', expression: 'while (true) {}', scope: {} }])
		const first = frames()[0]
		loadFrame()
		jest.advanceTimersByTime(999)
		expect(ev.hasFrame()).toBe(true)
		jest.advanceTimersByTime(1)
		expect(await pending).toEqual({ a: { error: 'timeout' } })
		expect(frames()).toHaveLength(0)

		ev.evaluate([{ key: 'b', expression: '1', scope: {} }])
		expect(frames()).toHaveLength(1)
		expect(frames()[0]).not.toBe(first)
		ev.destroy()
	})

	it('removes the frame when an answer comes from an origin that is not opaque', async () => {
		const ev = createExpressionEvaluator({ url: () => '/apps/buildiq/evaluator' })
		const pending = ev.evaluate([{ key: 'k', expression: '1', scope: {} }])
		const { frame, posted } = loadFrame()
		answer(frame, { type: 'values', channel: posted[0].message.channel, batch: posted[1].message.batch, values: [{ key: 'k', value: 1 }] }, window.location.origin)
		expect(await pending).toEqual({ k: { error: 'refused' } })
		expect(frames()).toHaveLength(0)
	})

	it('stops a frame that navigates itself (a second load)', async () => {
		const ev = createExpressionEvaluator({ url: () => '/apps/buildiq/evaluator' })
		const pending = ev.evaluate([{ key: 'k', expression: '1', scope: {} }])
		const { frame } = loadFrame()
		frame.dispatchEvent(new Event('load'))
		expect(await pending).toEqual({ k: { error: 'refused' } })
		expect(frames()).toHaveLength(0)
	})

	it('answers unavailable without a document URL and creates no frame', async () => {
		const ev = createExpressionEvaluator({ url: () => '' })
		expect(await ev.evaluate([{ key: 'k', expression: '1', scope: {} }])).toEqual({ k: { error: 'unavailable' } })
		expect(frames()).toHaveLength(0)
	})
})

describe('evaluatorDocumentUrl', () => {
	it('asks the resolver for the evaluator kind and keeps a same-origin URL', () => {
		const resolver = jest.fn(() => '/apps/buildiq/code/evaluator')
		expect(evaluatorDocumentUrl(resolver, { appId: 'buildiq', pageId: 'p' })).toBe('/apps/buildiq/code/evaluator')
		expect(resolver).toHaveBeenCalledWith({ appId: 'buildiq', pageId: 'p', widgetId: null, kind: 'evaluator' })
	})

	it('refuses another origin, a javascript: URL, no resolver and no signed-in user', () => {
		expect(evaluatorDocumentUrl(() => 'https://evil.example/evaluator', {})).toBe('')
		expect(evaluatorDocumentUrl(() => 'javascript:alert(1)', {})).toBe('')
		expect(evaluatorDocumentUrl(null, {})).toBe('')
		getCurrentUser.mockReturnValueOnce(null)
		expect(evaluatorDocumentUrl(() => '/x', {})).toBe('')
	})
})
